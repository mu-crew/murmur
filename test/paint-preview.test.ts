import { execFileSync } from "node:child_process";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { warmSocketCommand } from "../src/channel.js";
import { glance, glanceAsync } from "../src/glance.js";
import { createIdentity, loadIdentity } from "../src/identity.js";
import { asPaneId, asSessionId, asWindowId } from "../src/ids.js";
import { tmux } from "../src/mux.js";
import { previewText, previewTextAsync } from "../src/paint.js";
import { status } from "../src/status.js";
import { openStore, type Store } from "../src/store.js";
import type { LocalPane, Location, Snapshot, SnapshotPane, TmuxServer } from "../src/types.js";
import type { PaneView } from "../src/view.js";
import { localPane } from "./helpers/panes.js";

let store: Store;
/** This node's live panes, as the local read would answer them. */
let local: LocalPane[] = [];

/** A local pane at `location(pane)` with a working agent. */
function localAgent(pane: string, agentName: string): void {
  local.push(
    localPane({ ...location(pane), agent: { agent_name: agentName, workstream: "murmur" } }),
  );
}

beforeEach(() => {
  local = [];
  vi.stubEnv("MURMUR_STATE_DIR", mkdtempSync(join(tmpdir(), "murmur-preview-")));
  createIdentity("here");
  store = openStore();
});

afterEach(() => {
  store.close();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  process.exitCode = 0;
});

function location(pane: string): Location {
  return {
    server: { kind: "default" },
    session: asSessionId("$0"),
    window: asWindowId("@1"),
    pane: asPaneId(pane),
    session_name: "dev",
    window_name: "local-window",
  };
}

function remoteSnapshot(panes: SnapshotPane[]): Snapshot {
  return {
    murmur_snapshot: 8,
    host_id: "REMOTE",
    display_name: "container-id",
    murmur_version: "0.2.0",
    generated_at: 1_000,
    panes,
  };
}

function remotePane(pane: string, server: TmuxServer = { kind: "default" }): SnapshotPane {
  return {
    server,
    pane: asPaneId(pane),
    session: asSessionId("$9"),
    window: asWindowId("@9"),
    session_name: "far",
    window_name: "remote-window",
    agent: {
      activity: "running",
      agent_name: "remote-worker",
      workstream: null,
      role: null,
      cli: "pi",
      harness: null,
      driver: "human",
      pending: null,
      pane_title: null,
      title: null,
      message: null,
      progress: null,
      blocked_kind: null,
      resume_command: null,
      resume_cwd: null,
      cwd: null,
      updated_at: 1,
    },
    attention: [],
  };
}

/**
 * The preview text, plus every ssh target the glance actually dialled.
 *
 * The runner is injected rather than spied: `execFileSync` is an ESM namespace
 * export and not configurable, so `vi.spyOn` throws on it. Same seam the jump
 * tests use for the same reason.
 *
 * Resolves the pane the way any caller must: `previewText` takes ONE agent and
 * the already-resolved peers, so the host column is part of the lookup here.
 * Pane ids are unique per node and nothing more, so two machines routinely hold
 * a `%1` and matching on the pane alone renders the wrong agent.
 */
function preview(
  pane: string,
  host?: string,
  glanceOutput = "pane contents",
  // No warm socket by default, so a gated peer READS gated. The probe is
  // injected because the real one consults the developer's own ssh control
  // sockets: without it, whether the gated-peer test passed depended on whether
  // someone had a session open to that host, and it flipped the moment one
  // appeared. A test must assert the code, not the machine.
  warm: (target: string) => boolean = () => false,
): { text: string; dialled: string[]; argv: string[][] } {
  const dialled: string[] = [];
  // The argv too, because the pane id crosses a remote LOGIN SHELL: ssh joins
  // its arguments into one string, so how the id is quoted is the whole defence
  // and asserting only the target would miss it entirely.
  const argv: string[][] = [];
  const identity = loadIdentity();
  if (!identity) throw new Error("no identity");
  const view = status(store, identity, local, Date.now(), warm);
  const agent = view.panes.find(
    (candidate) => candidate.pane === pane && (host === undefined || candidate.host_id === host),
  );
  const text = agent
    ? previewText(store, agent, view.peers, (target, args) => {
        dialled.push(target);
        argv.push(args);
        return glanceOutput;
      })
    : "";
  return { text, dialled, argv };
}

test("the preview resolves the host as well as the pane", () => {
  // Pane ids are unique per NODE and nothing more, so two machines routinely
  // hold a `%1`. fzf hands both keys back -- the row is `host_id \t pane` and
  // the preview command is built with `{1}` and `{2}` -- and resolving on the
  // pane alone previewed whichever row the sort happened to put first. A local
  // pane's preview then ran a local capture-pane for a remote agent.
  localAgent("%1", "local-worker");
  store.addPeer("bubba", "bubba.example");
  store.replacePeerSnapshot("bubba", {
    ok: true,
    at: Date.now(),
    snapshot: remoteSnapshot([remotePane("%1")]),
  });

  const remote = preview("%1", "REMOTE").text;
  expect(remote).toContain("remote-worker");
  expect(remote).toContain("bubba");
  expect(remote).not.toContain("local-worker");

  const local = preview("%1", "LOCAL_MISSING_HOST_ID").text;
  // A host we hold nothing for is a miss, not a silent fall-through to another
  // node's pane of the same id.
  expect(local).toBe("");
});

test("a peer whose last fetch failed is not dialled for a glance", () => {
  // The preview runs PER KEYPRESS as the cursor moves, and an ssh to a host that
  // cannot authenticate costs ~1.5s to fail -- measured against a real peer
  // rejecting keyboard-interactive. That turned every pass over one row into a
  // stall, which is what "the picker is slow to render" actually was.
  //
  // The store already knows: `replacePeerSnapshot` clears `last_error` on
  // success, so a non-null value means the MOST RECENT attempt failed. Asking it
  // costs a read we have already done.
  store.addPeer("dev", "dev.example");
  store.replacePeerSnapshot("dev", {
    ok: true,
    at: Date.now(),
    snapshot: remoteSnapshot([remotePane("%7")]),
  });
  // Then a failed attempt, which is the shape a sleeping or auth-broken peer
  // leaves behind: the cached snapshot stands, so the ROW is still listed.
  //
  // A failure murmur cannot explain, deliberately -- a 2FA proxy drop, which
  // the classifier reads as unreachable rather than auth-class. This test owns
  // the skip and the GENERIC message; the gated case below owns the named one,
  // and seeding an auth error here would silently move this test onto that
  // branch and leave "murmur does not know why" untested.
  store.replacePeerSnapshot("dev", {
    ok: false,
    at: Date.now(),
    error: "Connection closed by UNKNOWN port 65535",
  });

  // A DIFFERENT peer is gated at the same time, which is the normal state of a
  // mesh where one host does 2FA. The message must be keyed on the previewed
  // pane's own host: `find` with no host comparison names whichever gated peer
  // sorts first, so this row would have advised `ssh macmini` for a machine
  // that has nothing to do with it.
  store.addPeer("macmini", "macmini.invalid");
  store.replacePeerSnapshot("macmini", {
    ok: false,
    at: Date.now(),
    error: "Permission denied (keyboard-interactive).",
  });

  const { text, dialled } = preview("%7", "REMOTE");

  // The row still previews -- the metadata is cached and worth showing.
  expect(text).toContain("remote-worker");
  // But no ssh was attempted, and the pane section says why.
  expect(dialled).toEqual([]);
  expect(text).toContain("unreachable");
  expect(text).not.toContain("ssh macmini");
});

test("a reachable peer is still dialled for a glance", () => {
  // The other half: the skip must be keyed on a FAILED attempt, not on being
  // remote. A peer whose last fetch succeeded is exactly the case the glance
  // exists for, and gating on `local` would have removed the feature.
  store.addPeer("bubba", "bubba.example");
  store.replacePeerSnapshot("bubba", {
    ok: true,
    at: Date.now(),
    snapshot: remoteSnapshot([remotePane("%8")]),
  });

  const { text, dialled } = preview("%8", "REMOTE");

  expect(dialled).toEqual(["bubba.example"]);
  expect(text).toContain("pane contents");
});

test.each([
  [
    { kind: "default" } as const,
    "'tmux' '-L' 'default' 'capture-pane' '-p' '-e' '-t' '%1' '-S' '-40'",
  ],
  [
    { kind: "label", value: "co'op; touch /tmp/server-pwned" } as const,
    "'tmux' '-L' 'co'\\''op; touch /tmp/server-pwned' 'capture-pane' '-p' '-e' '-t' '%1' '-S' '-40'",
  ],
  [
    { kind: "path", value: "/tmp/co'op; touch /tmp/server-pwned.sock" } as const,
    "'tmux' '-S' '/tmp/co'\\''op; touch /tmp/server-pwned.sock' 'capture-pane' '-p' '-e' '-t' '%1' '-S' '-40'",
  ],
])(
  "the remote glance selects the pane's %s tmux server with one inert command",
  (server, command) => {
    // A missing selector silently asks the default server, where the same pane id
    // may name another process. Quoting the assembled argv one argument at a time
    // keeps both private-server values and pane ids inert in ssh's login shell.
    store.addPeer("bubba", "bubba.example");
    store.replacePeerSnapshot("bubba", {
      ok: true,
      at: Date.now(),
      snapshot: remoteSnapshot([remotePane("%1", server)]),
    });

    expect(preview("%1", "REMOTE").argv).toEqual([[command]]);
  },
);

test("a hostile server label is inert in the remote command", () => {
  // A pane id can no longer carry one (the snapshot reader admits only `%N`),
  // so the hostile word rides in the server label, which is free text.
  const hostile = "x';touch /tmp/murmur-pwned;'";
  store.addPeer("bubba", "bubba.example");
  store.replacePeerSnapshot("bubba", {
    ok: true,
    at: Date.now(),
    snapshot: remoteSnapshot([remotePane("%1", { kind: "label", value: hostile })]),
  });

  expect(preview("%1", "REMOTE").argv).toEqual([
    [
      "'tmux' '-L' 'x'\\'';touch /tmp/murmur-pwned;'\\''' 'capture-pane' '-p' '-e' '-t' '%1' '-S' '-40'",
    ],
  ]);
});

test("the async glance runs the same quoted ssh and matches the sync preview", async () => {
  const hostile = "%1";
  store.addPeer("bubba", "bubba.example");
  store.replacePeerSnapshot("bubba", {
    ok: true,
    at: Date.now(),
    snapshot: remoteSnapshot([
      remotePane(hostile, { kind: "label", value: "x';touch /tmp/murmur-pwned;'" }),
    ]),
  });
  const identity = loadIdentity();
  if (!identity) throw new Error("no identity");
  const agent = status(store, identity, local).panes.find(
    (candidate) => candidate.pane === hostile,
  );
  if (!agent) throw new Error("no remote pane");

  const calls: string[][] = [];
  const syncArgv: string[][] = [];
  const sync = previewText(store, agent, [], (_target, argv) => {
    syncArgv.push(argv);
    return "\u001b[31mREMOTE\u001b[0m\u001b[2J";
  });
  const asynchronous = await previewTextAsync(store, agent, [], async (_target, argv) => {
    calls.push(argv);
    return "\u001b[31mREMOTE\u001b[0m\u001b[2J";
  });
  expect(calls).toEqual(syncArgv);
  expect(asynchronous).toBe(sync);
  expect(asynchronous).not.toContain("\u001b[2J");
});

test("the real async ssh runner ignores stderr like the sync one", async () => {
  // A fake `ssh` on PATH: noisy stderr beyond execFile's 1 MiB default buffer,
  // valid stdout. Neither runner may let the stderr sink a good capture.
  const bin = mkdtempSync(join(tmpdir(), "murmur-fake-ssh-"));
  const fake = join(bin, "ssh");
  writeFileSync(fake, "#!/bin/sh\nhead -c 1200000 /dev/zero | tr '\\0' x >&2\nprintf CAPTURE_OK\n");
  chmodSync(fake, 0o755);
  vi.stubEnv("PATH", `${bin}:${process.env.PATH ?? ""}`);
  try {
    store.addPeer("bubba", "bubba.example");
    store.replacePeerSnapshot("bubba", {
      ok: true,
      at: Date.now(),
      snapshot: remoteSnapshot([remotePane("%1")]),
    });
    const identity = loadIdentity();
    if (!identity) throw new Error("no identity");
    const agent = status(store, identity, local).panes.find((candidate) => candidate.pane === "%1");
    if (!agent) throw new Error("no remote pane");
    expect(glance(store, agent, 40)).toContain("CAPTURE_OK");
    expect(await glanceAsync(store, agent, 40)).toContain("CAPTURE_OK");
  } finally {
    rmSync(bin, { recursive: true, force: true });
  }
});

test("the real async ssh runner still fails a capture whose stdout exceeds 1 MiB", async () => {
  const bin = mkdtempSync(join(tmpdir(), "murmur-fake-ssh-"));
  const fake = join(bin, "ssh");
  writeFileSync(fake, "#!/bin/sh\nhead -c 1200000 /dev/zero | tr '\\0' x\n");
  chmodSync(fake, 0o755);
  vi.stubEnv("PATH", `${bin}:${process.env.PATH ?? ""}`);
  try {
    store.addPeer("bubba", "bubba.example");
    store.replacePeerSnapshot("bubba", {
      ok: true,
      at: Date.now(),
      snapshot: remoteSnapshot([remotePane("%1")]),
    });
    const identity = loadIdentity();
    if (!identity) throw new Error("no identity");
    const agent = status(store, identity, local).panes.find((candidate) => candidate.pane === "%1");
    if (!agent) throw new Error("no remote pane");
    expect(glance(store, agent, 40)).toBeNull();
    expect(await glanceAsync(store, agent, 40)).toBeNull();
  } finally {
    rmSync(bin, { recursive: true, force: true });
  }
});

test("the real async ssh runner fails a timed-out capture even if ssh exits 0 on SIGTERM", async () => {
  // Same as the sync runner: execFileSync's 3 s timeout fails the capture even
  // when the child traps SIGTERM and exits cleanly.
  const bin = mkdtempSync(join(tmpdir(), "murmur-fake-ssh-"));
  const fake = join(bin, "ssh");
  writeFileSync(fake, "#!/bin/sh\ntrap 'printf CAPTURE_OK; exit 0' TERM\nsleep 10 & wait\n");
  chmodSync(fake, 0o755);
  vi.stubEnv("PATH", `${bin}:${process.env.PATH ?? ""}`);
  try {
    store.addPeer("bubba", "bubba.example");
    store.replacePeerSnapshot("bubba", {
      ok: true,
      at: Date.now(),
      snapshot: remoteSnapshot([remotePane("%1")]),
    });
    const identity = loadIdentity();
    if (!identity) throw new Error("no identity");
    const agent = status(store, identity, local).panes.find((candidate) => candidate.pane === "%1");
    if (!agent) throw new Error("no remote pane");
    expect(glance(store, agent, 40)).toBeNull();
    expect(await glanceAsync(store, agent, 40)).toBeNull();
  } finally {
    rmSync(bin, { recursive: true, force: true });
  }
}, 15000);

test("an async glance failure or skipped peer yields no preview", async () => {
  store.addPeer("bubba", "bubba.example");
  store.replacePeerSnapshot("bubba", {
    ok: true,
    at: Date.now(),
    snapshot: remoteSnapshot([remotePane("%1")]),
  });
  const identity = loadIdentity();
  if (!identity) throw new Error("no identity");
  const agent = status(store, identity, local).panes.find((candidate) => candidate.pane === "%1");
  if (!agent) throw new Error("no remote pane");

  await expect(
    glanceAsync(store, agent, 40, async () => {
      throw new Error("capture failed");
    }),
  ).resolves.toBeNull();
  store.replacePeerSnapshot("bubba", { ok: false, at: Date.now(), error: "denied" });
  let dialled = false;
  await expect(
    glanceAsync(store, agent, 40, async () => {
      dialled = true;
      return "x";
    }),
  ).resolves.toBeNull();
  expect(dialled).toBe(false);
});

test("a glance failure returns no preview without deleting cached state", () => {
  store.addPeer("bubba", "bubba.example");
  store.replacePeerSnapshot("bubba", {
    ok: true,
    at: Date.now(),
    snapshot: remoteSnapshot([
      remotePane("%8", { kind: "path", value: "/tmp/missing-murmur.sock" }),
    ]),
  });
  const identity = loadIdentity();
  if (!identity) throw new Error("no identity");
  const agent = status(store, identity, local).panes.find((candidate) => candidate.pane === "%8");
  if (!agent) throw new Error("no remote pane");

  expect(
    glance(store, agent, 40, () => {
      throw new Error("capture failed");
    }),
  ).toBeNull();
  expect(status(store, identity, local).panes.some((candidate) => candidate.pane === "%8")).toBe(
    true,
  );
});

test("a remote glance captures a real private tmux pane", () => {
  const label = `murmur-glance-${process.pid}`;
  let socket: string | null = null;
  try {
    execFileSync(
      "tmux",
      [
        "-L",
        label,
        "-f",
        "/dev/null",
        "new-session",
        "-d",
        "-s",
        "glance",
        "printf 'PRIVATE_GLANCE_VISIBLE\\n'; exec sleep 30",
      ],
      { stdio: "ignore" },
    );
    socket = execFileSync("tmux", ["-L", label, "display-message", "-p", "#{socket_path}"], {
      encoding: "utf8",
    }).trim();
    const pane = execFileSync("tmux", ["-L", label, "list-panes", "-F", "#{pane_id}"], {
      encoding: "utf8",
    }).trim();
    // the pane paints its line a moment after new-session returns (on CI, after the capture)
    for (let i = 0; i < 100; i++) {
      const shown = execFileSync("tmux", ["-L", label, "capture-pane", "-p", "-t", pane], {
        encoding: "utf8",
      });
      if (shown.includes("PRIVATE_GLANCE_VISIBLE")) break;
      execFileSync("sleep", ["0.05"]);
    }

    store.addPeer("private", "unused.example");
    store.replacePeerSnapshot("private", {
      ok: true,
      at: Date.now(),
      snapshot: remoteSnapshot([remotePane(pane, { kind: "label", value: label })]),
    });
    const identity = loadIdentity();
    if (!identity) throw new Error("no identity");
    const agent = status(store, identity, local).panes.find((candidate) => candidate.pane === pane);
    if (!agent) throw new Error("no private pane");

    expect(glance(store, { ...agent, local: true })).toContain("PRIVATE_GLANCE_VISIBLE");
    const captured = glance(store, agent, 40, (_target, [command = ""]) =>
      execFileSync("sh", ["-c", command], { encoding: "utf8" }),
    );
    expect(captured).toContain("PRIVATE_GLANCE_VISIBLE");
  } finally {
    if (socket) {
      try {
        execFileSync("tmux", ["-S", socket, "kill-server"], { stdio: "ignore" });
      } catch {}
      rmSync(socket, { force: true });
    }
  }
});

test("a gated peer's preview says why, and names the command", () => {
  // The skip is right; the MESSAGE was a guess. `unavailable (host unreachable,
  // or pane gone)` is what murmur says when it does not know, and here it knows
  // exactly: a human must authenticate. The cached metadata above still renders,
  // which is the part the blanket suppression was costing.
  store.addPeer("dev", "dev");
  store.replacePeerSnapshot("dev", {
    ok: true,
    at: Date.now(),
    snapshot: remoteSnapshot([remotePane("%7")]),
  });
  store.replacePeerSnapshot("dev", {
    ok: false,
    at: Date.now(),
    error: "Permission denied (keyboard-interactive).",
  });

  const { text, dialled } = preview("%7", "REMOTE");

  expect(text).toContain("remote-worker");
  expect(dialled).toEqual([]);
  expect(text).toContain("needs an interactive session");
  // The working command, from the shared helper, so the preview and the header
  // cannot suggest different things.
  expect(text).toContain(warmSocketCommand("dev"));
  expect(text).not.toContain("pane gone");
});

test("a tab in captured pane text is expanded, not passed through", () => {
  // A tab is one byte and eight columns. `string-width` scores it 2, so ink's
  // `truncate-end` measured a line as fitting, handed it whole to the terminal,
  // and the terminal advanced to the next tab stop -- overflowing the box,
  // wrapping, and shifting every row below it. Tabs are ordinary in pane output
  // (`git status`, `make`, `cat -t`-less logs), so the dash mis-rendered on
  // normal content.
  //
  // Expanded to the 8-column stops the terminal would have used, so table-ish
  // output keeps its columns, and measurable width now equals painted width.
  store.addPeer("bubba", "bubba.example");
  store.replacePeerSnapshot("bubba", {
    ok: true,
    at: Date.now(),
    snapshot: remoteSnapshot([remotePane("%9")]),
  });

  const { text } = preview("%9", "REMOTE", "ab\tcd\tefghi\tj");

  expect(text).not.toContain("\t");
  expect(text).toContain("ab      cd      efghi   j");
});

test("a remote glance is captured with escape sequences too", () => {
  // The local and remote halves must show the same thing. `-e` was added to the
  // local `capture-pane` first, so a remote row previewed grey next to a
  // coloured local one -- which reads as "that agent is idle".
  store.addPeer("bubba", "bubba.example");
  store.replacePeerSnapshot("bubba", {
    ok: true,
    at: Date.now(),
    snapshot: remoteSnapshot([remotePane("%11")]),
  });

  const { argv } = preview("%11", "REMOTE");

  expect(argv[0]?.[0]).toContain("'-e'");
});

test("the previewed pane keeps its colours and emphasis", () => {
  // The whole feature: a pane's own styling is the fastest signal a reader has
  // about what happened in it, and a preview that flattens it throws that away.
  store.addPeer("bubba", "bubba.example");
  store.replacePeerSnapshot("bubba", {
    ok: true,
    at: Date.now(),
    snapshot: remoteSnapshot([remotePane("%12")]),
  });

  const { text } = preview("%12", "REMOTE", `\u001b[1;31mFAIL\u001b[0m ok`);

  expect(text).toContain("\u001b[1;31mFAIL");
});

test("non-SGR control sequences in pane output are stripped", () => {
  // A preview is a fixed box inside the dash, not a terminal. Cursor movement
  // and erases paint OUTSIDE the box and corrupt the chrome around it; an OSC 52
  // would write the reader's clipboard once per redraw.
  store.addPeer("bubba", "bubba.example");
  store.replacePeerSnapshot("bubba", {
    ok: true,
    at: Date.now(),
    snapshot: remoteSnapshot([remotePane("%13")]),
  });

  const { text } = preview(
    "%13",
    "REMOTE",
    `\u001b[2J\u001b[1;1Hclean\u001b]52;c;cGF5bG9hZA==\u0007 end`,
  );

  expect(text).toContain("clean end");
  expect(text).not.toContain("[2J");
  expect(text).not.toContain("52;c;");
});

test("a pane line left mid-attribute is reset at the line boundary", () => {
  // tmux captures half-drawn output all the time -- a progress bar, a `less`
  // status line -- so an unterminated background is normal rather than
  // pathological. Without a reset per line the pane's colour bled into the
  // dash's border and the facts below it.
  store.addPeer("bubba", "bubba.example");
  store.replacePeerSnapshot("bubba", {
    ok: true,
    at: Date.now(),
    snapshot: remoteSnapshot([remotePane("%14")]),
  });

  const { text } = preview("%14", "REMOTE", "\u001b[41mhot");

  expect(text).toContain("\u001b[41mhot\u001b[0m");
});

test("a tab after a colour code still lands on its column stop", () => {
  // Tab expansion counts COLUMNS, so it has to ignore the escape bytes: with
  // `-e` on, the same `git status` output that used to expand correctly gained a
  // colour prefix, and counting those bytes shifted every stop left.
  store.addPeer("bubba", "bubba.example");
  store.replacePeerSnapshot("bubba", {
    ok: true,
    at: Date.now(),
    snapshot: remoteSnapshot([remotePane("%15")]),
  });

  const { text } = preview("%15", "REMOTE", "\u001b[32mab\tcd");

  expect(text).toContain("\u001b[32mab      cd");
});

test("a LOCAL capture is sanitised on the same terms as a remote one", () => {
  // Every other sanitation assertion here goes through the remote branch, so
  // dropping `previewSafe` from the local one left the whole suite green: the
  // pane a reader previews most often -- one on their own machine -- was the
  // untested path. Local and remote are two call sites of one rule, and they
  // drift by exactly this kind of omission.
  //
  // `tmux.capture` is stubbed rather than the child process, because that
  // object IS the seam on the local branch, and a real pane cannot be made to
  // emit a clipboard write and a mid-attribute line on demand.
  localAgent("%20", "local-worker");
  const identity = loadIdentity();
  if (!identity) throw new Error("no identity");
  const agent = status(store, identity, local).panes.find((candidate) => candidate.pane === "%20");
  if (!agent) throw new Error("no local pane");
  vi.spyOn(tmux, "capture").mockReturnValue(
    "\u001b[2J\u001b[1;1H\u001b[31mred\u001b]52;c;cGF5bG9hZA==\u0007\thot\n\u001b[41mbled",
  );

  const captured = glance(store, agent);

  if (captured === null) throw new Error("no local glance");
  // Colours kept; cursor move, erase and the clipboard write gone; the tab
  // expanded from its VISIBLE column; the unterminated background closed at the
  // line boundary instead of bleeding into the dash chrome.
  expect(captured).toContain("\u001b[31mred");
  expect(captured).not.toContain("[2J");
  expect(captured).not.toContain("52;c;");
  expect(captured).toContain("red     hot");
  expect(captured.split("\n")[1]).toBe("\u001b[41mbled\u001b[0m");
});

test("the preview names the harness and keeps the cli line", () => {
  const base = {
    host_id: "R",
    host: "bubba",
    local: false,
    server: { kind: "default" },
    pane: asPaneId("%1"),
    session: asSessionId("$1"),
    window: asWindowId("@1"),
    session_name: "s",
    window_name: null,
    activity: "running",
    attention: [],
    freshness: "fresh",
    agent_name: "w",
    workstream: null,
    role: null,
    cli: "pi",
    harness: null,
    driver: "human",
    pending: null,
    updated_at: 1,
    snapshot_at: null,
    fetched_at: null,
    attached_pane: null,
    pane_title: null,
    title: null,
    message: null,
    progress: null,
    blocked_kind: null,
    resume_command: null,
    resume_cwd: null,
    cwd: null,
    focused: false,
    runs_on: null,
  } as const satisfies PaneView;
  const text = (over: Partial<PaneView>) =>
    previewText(store, { ...base, ...over }, [], () => "pane contents");

  const plain = text({});
  expect(plain).toContain("cli      pi");
  expect(plain).not.toContain("harness");
  const pi = text({ harness: "pi" });
  expect(pi).toContain("harness  pi");
  expect(pi).toContain("cli      pi");
  expect(pi.split("\n").filter((line) => !line.startsWith("harness"))).toEqual(plain.split("\n"));
  const claude = text({ harness: "claude", cli: "claude" });
  expect(claude).toContain("harness  claude");
  expect(claude).toContain("cli      claude");
});

/** A remote Rex pane as this node sees it, its peer `bubba` with `rexHost` set here. */
function remoteRexAgent(rexHost: string | null): PaneView {
  store.addPeer("bubba", "bubba.example");
  if (rexHost !== null) store.setPeerRexHost("bubba", rexHost);
  store.replacePeerSnapshot("bubba", {
    ok: true,
    at: Date.now(),
    // The wire is unchanged: a Rex pane is a bare `{ kind: "rex" }`.
    snapshot: remoteSnapshot([remotePane("block:b1", { kind: "rex" })]),
  });
  const identity = loadIdentity();
  if (!identity) throw new Error("no identity");
  const agent = status(store, identity, local).panes.find((p) => p.pane === "block:b1");
  if (!agent) throw new Error("no remote Rex pane");
  return agent;
}

const REX_CAPTURE = ["capture", "-s", "$9", "-b", "block:b1", "--format", "vt"];

test("a remote Rex glance captures through rex -S <rex_host>, and never dials ssh", async () => {
  const agent = remoteRexAgent("me@bubba");
  const rexCalls: string[][] = [];
  let dialled = false;
  const ssh = () => {
    dialled = true;
    return "SSH";
  };
  const rex = (args: string[]) => {
    rexCalls.push(args);
    return "one\ntwo\nREX_OK";
  };
  expect(glance(store, agent, 2, ssh, rex)).toContain("two");
  expect(glance(store, agent, 2, ssh, rex)).not.toContain("one");
  expect(
    await glanceAsync(
      store,
      agent,
      40,
      async () => ssh(),
      async (args) => rex(args),
    ),
  ).toContain("REX_OK");
  expect(dialled).toBe(false);
  expect(rexCalls[0]).toEqual(["-S", "me@bubba", "--autostart=false", ...REX_CAPTURE]);
});

test("a remote Rex glance falls back to the peer's own rex over ssh", async () => {
  const agent = remoteRexAgent("me@bubba");
  const argvs: string[][] = [];
  const failing = () => {
    throw new Error("rex -S unreachable");
  };
  const out = glance(
    store,
    agent,
    40,
    (target, argv) => {
      argvs.push([target, ...argv]);
      return "VIA_SSH";
    },
    failing,
  );
  expect(out).toContain("VIA_SSH");
  // The far side's rex, trimmed there to its tail (see the local runner test).
  const [target, command] = argvs[0] ?? [];
  expect(target).toBe("bubba.example");
  expect(command).toMatch(/^'sh' '-c' '.*\| tail -c [0-9]+ .*' 'sh' 'rex' /);
  expect(command).toContain(
    ["rex", "--autostart=false", ...REX_CAPTURE].map((word) => `'${word}'`).join(" "),
  );
  expect(
    await glanceAsync(
      store,
      agent,
      40,
      async () => "VIA_SSH",
      async () => failing(),
    ),
  ).toContain("VIA_SSH");
});

test("a remote Rex glance with no Rex host goes over ssh; a failed peer skips only the ssh", () => {
  const agent = remoteRexAgent(null);
  let rexCaptureRan = false;
  const rex = (args: string[]) => {
    if (args.includes("hosts")) return '{"hosts":[]}';
    rexCaptureRan = true;
    return "REX";
  };
  expect(glance(store, agent, 40, () => "VIA_SSH", rex)).toContain("VIA_SSH");
  expect(rexCaptureRan).toBe(false);

  store.replacePeerSnapshot("bubba", { ok: false, at: Date.now(), error: "denied" });
  let dialled = false;
  const ssh = () => {
    dialled = true;
    return "x";
  };
  expect(glance(store, agent, 40, ssh, rex)).toBeNull();
  expect(dialled).toBe(false);
  // `rex -S` is its own transport: a failed collect over ssh does not gate it.
  store.setPeerRexHost("bubba", "me@bubba");
  expect(glance(store, agent, 40, ssh, rex)).toContain("REX");
  expect(dialled).toBe(false);
});

test("a remote Rex glance auto-resolves rex_host from rex hosts --json (sync and async)", async () => {
  const agent = remoteRexAgent(null);
  const syncCalls: string[][] = [];
  const rexSync = (args: string[]) => {
    syncCalls.push(args);
    return args.includes("hosts")
      ? JSON.stringify({ hosts: [{ host: { label: "bubba" } }] })
      : "AUTO_SYNC_OK";
  };
  expect(glance(store, agent, 5, () => "SSH", rexSync)).toContain("AUTO_SYNC_OK");
  expect(syncCalls).toEqual([
    ["--autostart=false", "hosts", "--json"],
    ["-S", "bubba", "--autostart=false", ...REX_CAPTURE],
  ]);

  const asyncCalls: string[][] = [];
  expect(
    await glanceAsync(
      store,
      agent,
      5,
      async () => "SSH",
      async (args) => {
        asyncCalls.push(args);
        return args.includes("hosts")
          ? JSON.stringify({ hosts: [{ host: { label: "bubba" } }] })
          : "AUTO_ASYNC_OK";
      },
    ),
  ).toContain("AUTO_ASYNC_OK");
  expect(asyncCalls).toEqual([
    ["--autostart=false", "hosts", "--json"],
    ["-S", "bubba", "--autostart=false", ...REX_CAPTURE],
  ]);
});

test("a real local Rex glance keeps the tail of a capture far over 1 MiB", async () => {
  // `rex capture` returns the whole scrollback (up to ~64 MiB) and has no line
  // limit; every runner caps stdout at 1 MiB, so a long-lived pane's glance was
  // null for good. A fake `rex` on PATH printing 2 MB of scrollback first.
  const bin = mkdtempSync(join(tmpdir(), "murmur-fake-rex-"));
  const fake = join(bin, "rex");
  writeFileSync(
    fake,
    "#!/bin/sh\nhead -c 2000000 /dev/zero | tr '\\0' x | fold -w 100\nprintf 'TAIL_OK\\n'\n",
  );
  chmodSync(fake, 0o755);
  vi.stubEnv("PATH", `${bin}:${process.env.PATH ?? ""}`);
  try {
    const agent = { ...remoteRexAgent(null), local: true };
    expect(glance(store, agent, 5)).toContain("TAIL_OK");
    expect(await glanceAsync(store, agent, 5)).toContain("TAIL_OK");
    // A failed rex is still a failed glance, not an empty one.
    writeFileSync(fake, "#!/bin/sh\nexit 3\n");
    expect(glance(store, agent, 5)).toBeNull();
    expect(await glanceAsync(store, agent, 5)).toBeNull();
  } finally {
    rmSync(bin, { recursive: true, force: true });
  }
});

test("a 64 MiB Rex capture comes back as its last 1 MiB, quickly, local and over ssh", async () => {
  // `rex capture`'s ceiling. Held in a shell variable first, this took the
  // whole 3 s timeout and the glance came back null.
  const bin = mkdtempSync(join(tmpdir(), "murmur-fake-rex-"));
  const scrollback = join(bin, "scrollback");
  const line = `${"x".repeat(99)}\n`;
  const body = Buffer.from(line.repeat(Math.ceil((64 * 1024 * 1024) / line.length)));
  writeFileSync(
    scrollback,
    Buffer.concat([Buffer.from("HEAD_GONE\n"), body, Buffer.from("TAIL_OK\n")]),
  );
  const fake = join(bin, "rex");
  writeFileSync(fake, `#!/bin/sh\nexec cat '${scrollback}'\n`);
  chmodSync(fake, 0o755);
  vi.stubEnv("PATH", `${bin}:${process.env.PATH ?? ""}`);
  try {
    const agent = { ...remoteRexAgent(null), local: true };
    let started = Date.now();
    const out = await glanceAsync(store, agent, 5);
    expect(Date.now() - started).toBeLessThan(1500);
    expect(out).toContain("TAIL_OK");
    // The sync runner streams through `tail -c`: null here means it timed out.
    expect(glance(store, agent, 5)).toContain("TAIL_OK");
    // The remote command, run here as the far side's login shell would: its
    // output is the tail only, and rex's failure is still the command's.
    let command = "";
    glance(store, { ...remoteRexAgent(null) }, 5, (_target, argv) => {
      command = argv.join(" ");
      return "";
    });
    started = Date.now();
    const remote = execFileSync("sh", ["-c", command], {
      encoding: "utf8",
      maxBuffer: 128 * 1024 * 1024,
    });
    expect(Date.now() - started).toBeLessThan(3000);
    expect(remote.length).toBeLessThanOrEqual(1024 * 1024);
    expect(remote.endsWith("TAIL_OK\n")).toBe(true);
    expect(remote).not.toContain("HEAD_GONE");
  } finally {
    rmSync(bin, { recursive: true, force: true });
  }
});

test("a local Rex glance captures from the local server, with no -S", async () => {
  const agent = { ...remoteRexAgent(null), local: true };
  const calls: string[][] = [];
  const rex = (args: string[]) => {
    calls.push(args);
    return "LOCAL_REX";
  };
  expect(glance(store, agent, 40, undefined, rex)).toContain("LOCAL_REX");
  expect(await glanceAsync(store, agent, 40, undefined, async (args) => rex(args))).toContain(
    "LOCAL_REX",
  );
  expect(calls).toEqual([
    ["--autostart=false", ...REX_CAPTURE],
    ["--autostart=false", ...REX_CAPTURE],
  ]);
});
