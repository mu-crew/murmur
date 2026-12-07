# Changelog

Notable changes per release. Written for someone deciding whether to upgrade,
so it says what changed for a user rather than listing every commit.

## Unreleased

## 3.3.0

- **Unified state directory (`~/.local/state/murmur`).** Moved canonical state from `~/.local/state/murmur3` to `~/.local/state/murmur`, matching `~/.config/murmur`. First-run migration copies `identity.json` and peers from `murmur3` automatically.
- **Grok Build replaces cursor-agent.** Grok emits `app=grok` natively over OSC 7501; dropped the `cursor-agent` → `cursor` tag remap and updated docs.
- Hints and messages name `muster`, the picker formerly called tsesh (see the muster 3.0.0 release).
- **Nix flake & CI.** Added `flake.nix` and standardized CI on Node 26.

## 3.2.0

- **Rex jump to a remote host now shows the session.** `session.select` went to the local server, which does not hold a peer's sessions, so the jump focused the block on the peer and then failed with "does not show that machine's Rex server". It is now sent through `rex -S <rex_host>`, pinned with `-C` to this machine's own Rex.app so it never steers another machine's screen.
- **The Rex host is found for you.** A peer without `--rex-host` now uses the `rex hosts` entry named like the peer or its target; `--rex-host` still overrides. `murmur peer list` gains a `REX` column (`bubba`, or `bubba (auto)` when matched), and `--json` a `rex_host_source`.
- **Rex jump with another machine's Rex.app attached.** With other machines' Rex.apps attached to this server over ssh, `rex do session.select` fails as ambiguous. Murmur now shows a session only in the Rex.app running on this machine (its process is `Rex.app`, not sshd), for jumps and for the tab a Rex-pane jump opens. A Rex.app that is not on this machine is never used, and when several run here it says to set `$REX_CLIENT`.
- **Rex jump without Rex.app:** on a machine with no Rex.app connected (Linux, an SSH session), jumping to a Rex pane now stops at once with a clear message, instead of first moving focus in the owning machine's Rex and then failing with "could not show it in Rex.app". With `$REX_CLIENT` set, that app client must be connected.

## 3.1.2

- **Rex: a jump goes to its tab.** Jumping to a tmux agent from a Rex pane opened the agent in a new tab but left Rex.app on the window it was showing (from a floating picker, on the window under it). The new tab is now selected in Rex.app (`session.select`, on `$REX_CLIENT` when set).
- **`murmur dash --popup`:** exits after a successful jump, for a dash in a tmux popup or a Rex floating layer. Inside a tmux popup (`$TMUX` without `$TMUX_PANE`) it is the default.

## 3.1.1

- **Rex pane detection via `$REX_BLOCK`:** `murmur dash` and `murmur jump` now recognise Rex panes from `$REX_BLOCK` as well as `$REX_SESSION` (Rex 0.1.0-preview.25 sets `$REX_BLOCK` without `$REX_SESSION`), and pass it to `rex window new -s`.
- **Mux kind and Rex.app focus:** `dash` cards, compact rows, `sidepanel` facts, and the `/` filter now show whether each agent lives in `tmux` or `rex`. Jumping to a Rex pane from outside Rex on macOS now raises Rex.app to the foreground after `session.select`.

## 3.1.0

- **Glance:** a Rex pane's preview streams only the last 1 MiB of its capture, so a full 64 MiB scrollback previews in well under the 3 s timeout instead of going blank; a remote Rex capture over ssh is trimmed on the far side the same way. The dash previews local Rex panes without blocking.
- **Jump:** a local jump compares tmux servers by their resolved socket path and refuses one across servers with a clear message, instead of moving another terminal's client; a `-S` socket merely named `default` or `<label>` is no longer mistaken for the default or `-L` server, and `/tmp` vs `/private/tmp` spellings of one socket no longer refuse a same-server jump.
- `murmur jump` outside tmux no longer runs `switch-client` to a local ssh attachment; it opens the agent instead.
- Jump in a Rex pane: a pane title starting with `-` is no longer parsed as a `rex window new` flag; the tab never autostarts a Rex server.
- Snapshots: a tmux pane id must be `%N`; a peer can no longer smuggle shell syntax into a `{pane}` jump command.
- `murmur doctor --topology` quotes the inner ssh target, so a display name with spaces or quotes probes correctly.
- Steer: a refused `rex -S host:port` (scheme-less) counts as pre-connect, so the prompt falls back to ssh.
- `murmur jump-command` on a Rex agent says it is a Rex pane and prints the `murmur jump` target, instead of a `{pane}` remediation that fixes nothing.
- `--json`: `jump`, `prompt` and `stop` print one JSON object on an uninitialised node. A tap-gated jump reports `needs_session` or `cancelled` instead of exiting 0 with no output.
- `peer list` shows every peer even when two share a target; the warm-socket check is bounded at 3 s.

- **Collection fixes.** A tmux or Rex pane kept after its program exited
  non-zero (`remain-on-exit`, Rex's keep-on-exit) now records a crash when it
  vanished from the list mid-work; it used to read as cleared. The Rex reader
  always reads this machine's Rex (it ignores `$REX_SERVER`), treats a failed
  `process` call as no evidence rather than an empty process, lets the root
  record speak on a state tie (an agent with delegates out reads `running`,
  not `waiting`), and drops progress or times a snapshot would reject. A live
  pane is never also listed as a crash a concurrent collect recorded.
- **SDK: `readStatus`.** `readStatus`, `ReadStatus`, `StatusOptions`,
  `peekLocal`, `LocalPeekRead`, `LocalPeek` and `openStore({ readonly: true })`
  give `status --json` from a read-only store: nothing is synced or written.
  `cached: true` is the default, like `status --json --cached` (no `ssh -O
  check`, `tmux`, `ps` or `ssh -G`); pass `cached: false` for a fresh probe.

- **Untagged mu panes read as crew.** A tmux pane mu placed but failed to tag
  (`@mu_agent` empty, mu before 5.6.1) showed as a person's own. murmur now
  reads mu's identity from the pane's root process environment
  (`MU_MANAGED_AGENT=1`, `MU_AGENT_NAME`, ...), once per pane process, and
  `murmur doctor` warns about each such pane (`mu agent retag`). The tag
  always wins. An idle pi, claude or codex run by `node`/`bun` is listed idle
  too. The store gains a `pane_process` cache table, upgraded in place; 3.0.x
  can still open it.

- **Jump to Rex agents.** `murmur jump`, `prompt` and `stop` rejected every
  Rex agent's `jump_target` as "not a valid jump target": the token parser
  accepted only tmux servers. Rex tokens now resolve like tmux ones.
- **`murmur clear --target <jump_target>`.** Dismiss a crash by the token
  `status --json` publishes, so a consumer such as tsesh needs no socket or
  `--rex` flag of its own. A token for another host clears nothing.
- **Rex jump, steer and glance, local and remote.** A Rex jump now focuses
  the block on the server that owns it and shows its session in this
  machine's Rex.app (`session.select`, on `$REX_CLIENT` when set). Remote Rex
  panes, refused until now, are jumped to, prompted, stopped and previewed
  through `rex -S <rex_host>`, falling back to the peer's warm ssh. Set the
  host with `murmur peer set <name> --rex-host <label>` (`""` clears it).
  The snapshot wire format is unchanged; the store gains a nullable
  `peers.rex_host` column, upgraded in place, and 3.0.x can still open it.

- **Rex collector v2.** One `rex do` Lua walk reads every Rex pane at full
  fidelity (status, process, resume, mu labels) instead of one call per block.
  A malformed list now reads as no Rex rather than a partial one, and a plain
  shell or `_mu` block is no agent. A Rex pane that mu's pi labels with the
  OSC 7501 `mu/role` record (`ROLE_RECORD`, `idle`, `title` `orchestrator`,
  `worker` or `delegate`) is a crew pane: an orchestrator that vanishes
  mid-work crashes, a worker or delegate does not.
- **A crew pane mu closes mid-work is not a crash.** Only a human's pane or a
  crew orchestrator that vanishes while working is recorded as `crashed`.
- **Delegate count.** A running tmux agent shows its delegates out from the
  `@mu_pending` pane option while it is alive and working (the value is
  escaped, so a `|` cannot shift the row). A `working` `mu/delegates`
  record makes a pane `waiting` when it wins the summary (tmux and Rex), and
  on Rex fills `pending` whenever that record is working.
- **Idle harnesses are listed.** A fresh `pi`, `claude` or `codex` pane shows
  as `idle` on tmux and Rex before it reports anything. Harness executables
  match as in 2.x (only `.real` is stripped, so `pi.js` is no harness; Rex
  `argv0` and name are tested too).
- **`murmur rex-feed`** forwards each agent's `blocked_kind` in its OSC 7501
  record, and `--exclude-rex` leaves out Rex panes, so only tmux-hosted agents
  are bridged.
- **`murmur stop` confirms.** A local mu pi agent is aborted over its ctl
  socket, but only after `hello` names the pane's own agent; anything else gets
  Escape. The pane's state is then read back for up to 5 s. `--json` carries
  `via`, `ctl_fallback`, `stopped`, `state` and `reason`, and exits 0 only when
  the pane was seen to leave working. A failure before delivery
  (`delivery_failed`, `invalid_target`, `not_found`) is only `ok`, `reason`
  and `message`.
- **Help text.** `murmur dash` and `sidepanel` `?` now say what the keys do:
  `a` shows all crew (off hides crew that needs no human), `i` dismisses a
  crash, `^e` stops the agent.
- **Docs.** README, ARCHITECTURE (store schema 15, `NEEDS_HUMAN`, the crew
  crash rule, Rex driving) and docs/setup.md match the code.

## 3.0.2

- **Clean pi session labels.** `chosenPaneTitle` strips pi's `π - <name> - <dir>`
  pane-title wrapper so `tsesh` and `murmur dash` show just the session name.
- **Keep focused agents visible after `done` clears.** `parsePaneRow` now also
  admits panes with a live OSC 7577 `pane_resume_command` (as `idle`), so an
  agent whose `done`/`error` record was cleared on focus by vtmux stays in
  `murmur` and `tsesh` until its process exits.
- **Skip dead Unix sockets in `mux.servers()`.** When tmux's socket directory
  accumulates more than four socket files (e.g. from leaked test servers),
  `murmur` now probes which sockets are actually listening in a single fast pass
  instead of spawning a `tmux` subprocess per dead socket file.

## 3.0.1

**Stale 2.x wiring detection in `murmur doctor`.** `murmur doctor` now scans
Claude Code, Codex, Cursor, Muse Code, and Pi configs for leftover murmur 2.x
`murmur hook` / `murmur notify` entries, `npm:@mu-crew/murmur` packages, and
legacy `murmur-pi.ts` symlinks, reporting each as an observation with cleanup
steps.

## 3.0.0

**Needs vtmux or Rex.** murmur now reads every local pane from its multiplexer
in one `list-panes -a` per tmux server: programs report their own state over
OSC 7501 and how to relaunch over OSC 7577, and vtmux (with
`vtmux-program-status on` / `vtmux-program-resume on`) or Rex keeps the
records. Stock tmux drops both, so it shows no local panes; stay on 2.x
(`release/2.x`) there. `murmur doctor` checks every local server.

**Nothing to install into harnesses.** The pi extension, `murmur hook`,
`murmur notify`, `murmur report`, `murmur pane`, `murmur pi migrate`, the inbox
and the process-chain walk are gone, and `murmur init` no longer edits harness
settings. Remove the 2.x hook entries, the pi package and the three focus
hooks: vtmux clears `done` and `error` on focus. See
[docs/setup.md](docs/setup.md#coming-from-murmur-2x).

**Crew from pane options.** mu's `@mu_agent`, `@mu_workstream`, `@mu_role` and
`@mu_host` name a crew agent; a `working` record under `mu/delegates` reads as
`waiting`.

**Crashes without hooks.** A retained pane that died non-zero is `crashed`, and
a pane that vanishes between two collects while working, waiting or blocked
gets murmur's own `crashed` row until dismissed (`murmur clear`, the dash).
`on-attention` still fires once per transition, and not for the pane you are
looking at.

**Rex panes.** Rex blocks with a program status are listed beside tmux panes.

**Wire and state.** Snapshot version 8 (peers must upgrade together); agent
rows carry the program's `title`, `message`, `progress`, `blocked_kind`,
`resume_command`, `resume_cwd` and `cwd`, and drop `agent_id`, `pi_session`,
model, effort, context and usage. State moves to `~/.local/state/murmur3`;
the first run copies identity and peers from `murmur2`. Only `@murmur_count_*`
is still published to tmux; read `#{pane_program_state}`,
`#{window_program_state}` and `#{session_program_state}` for the rest. The SDK
drops `listHarnessStates`/`harnessState`: resolve sessions from
`resume_command`.

## 2.6.0

**Node floor raised to 22.14.** Matches the lockfile (`better-sqlite3`, Ink,
Commander) and avoids a `better-sqlite3` segfault on Node 22.13 and older;
CI now tests both Node 22.14 and Node 26.

**Reliable state, cache, and doctor checks.** Inbox event receipts commit to
SQLite before files are unlinked; `status --cached` runs zero local helpers;
retargeting a peer drops its stale snapshot and fences in-flight collects;
helper-path caching rescans `PATH` if a cached path loses execute permission;
`murmur init` repairs a versionless Cursor hook file.

**Jumps act only on what they can prove is the target.** An attachment through
a ProxyJump or ProxyCommand is no longer credited to the direct peer, nor one
whose tmux flags come before `-L` to the default server. A reused wrapper moves
only its own remote client, never a human who reattached on the same tty, and a
wrapper whose name collides with another server's is left alone. A wrapper the
client could not switch to is closed. `PREFIX G` detach now needs this murmur
on both ends.

## 2.5.1

**Spawned helpers resolve reliably.** murmur now resolves local helper
binaries before starting a child process, and that resolution survives a
deleted working directory and stale cache entries, so the dash, side panel,
inbox, jump and alert paths no longer fail when the cwd is gone or a cached
helper path has moved.

**Works on tmux 3.8.** tmux 3.8 stopped passing tabs through format output, so
murmur's tmux queries misparsed. They now use an escaped-pipe delimiter.

## 2.5.0

**`murmur pick` is gone.** The fzf picker moved to tsesh >= 1.0.0, whose agents
view (`PREFIX a`) reads `murmur status --json --cached` and jumps through
murmur. Replace a `display-popup ... "murmur pick"` binding with tsesh's.
`murmur jump <jump_target>` stays for scripts and other pickers, and the dash
and side panel are unchanged.

## 2.3.0

**Documented the limits of jumping to named-server agents on a peer.** The README and
ARCHITECTURE list what is guaranteed and five known limits (hand-started
attachments, alike-hashing server labels, 2.2.x wrappers, custom templates,
concurrent tmux clients), with the workaround.

**Reusing a healthy remote wrapper works again.** The retarget sent the pane id quoted
twice, so tmux saw `'%1'`; since a failed retarget became an error, jumping to a
second agent on a host with an open wrapper failed. Every `murmur jump` failure
now prints one line (U+2028/2029 and NEL count as line breaks, a corrupt
identity or store included, no stack), and the `peer set --jump-command`
remediation stays valid for a command with a backslash line continuation.

**`murmur jump` failures are always one stderr line.** The unsupported-server remediation
spans four lines and a stale target echoed its pane id verbatim, so a popup
caller relaying stderr lost most of it. Messages are now joined onto one line
(the `update it:` command stays in it) and control characters are replaced.

**A remote jump reuses a wrapper session only for the same tmux server, and fails when the retarget fails.**
A jump to a private-server agent on a host whose default-server wrapper was open
switched to that wrapper and reported success, landing on the wrong server. The
wrapper is now named per host and server (the default keeps its name), and a
failed retarget is an error with the client left where it was.

**An attached-pane hint names the tmux server too.** A local pane attached to a remote
host's private server was credited to the same-numbered pane on its default
server, so a jump focused the wrong attachment and reported success. The hint
now needs the attach argv's `tmux -L/-S` selector to match the pane's server,
and declines when it cannot tell.

**`status --cached` no longer runs `ssh -O check`.** For a peer whose last attempt was
refused on auth it probed for a warm socket, an ssh exec on the path meant to
exec none. `needs_session` is now derived from the cached error alone there.

**`murmur jump <target>` jumps to an agent by the `jump_target` in `status
--json`.** It is the second half of `murmur pick` extracted, so an external
picker gets the same fresh re-read, attached-pane focus and hardware-tap prompt,
and a failure is one stderr line with exit 1. `pick` now calls it. Both match on
host, tmux server and pane: before, a private-server agent could resolve to a
same-numbered pane on the default server.

**`murmur status --json` publishes more stable fields, and derives the ones a
picker needs.** Each pane now carries `render_state` (tmux vocabulary: `working`,
not `running`), `label`, `visible` and `jump_target`, so a consumer such as
tsesh no longer re-implements those rules. The address and state fields
(`host_id`, `server`, `session_name`, `window`, `window_name`, `runs_on`,
`pending`, `attached_pane`) and `peers[].name/needs_session/fetched_at` are now
documented as stable, and `panes[]` order is documented. Nothing was renamed
or removed.

**`murmur status --cached` reads the store and never touches the network.** Plain
`murmur status` fetches from any peer whose 30s floor has lapsed, up to 4s of
ssh, and a caller that kills it early never advances the floor. `--cached` is
the same read `murmur pick` uses at launch; a picker pairs it with a detached
`murmur collect --quiet --floored`.

## 2.2.2

**A pi session already named when it loads shows its name.** 2.2.1 picked up a
name set while pi runs, but not one that existed when the extension loaded: pi
refuses `getSessionName()` during loading, so the claim made then recorded no
name, and `/reload` of a named session or a resumed one still showed the tmux
session name. The extension now re-reads the name at `session_start` and
claims again only when it differs. Nothing changes on disk.

## 2.2.1

**A pi session named after it started shows its name.** pi names most sessions
once the first turn lands (an auto-namer, or `/name`), but the extension read
the name only when it claimed the pane, so those rows kept `pi_session: null`
and the picker, dash and pane label showed the tmux session name instead
(several rows reading `aiv`). The extension now re-reads the name on pi's
`session_info_changed` and repaints. Nothing changes on disk.

## 2.2.0

**A mu remote worker shows the host it runs on.** A worker mu runs on another
machine over a plain ssh session has its only pane here, so its row was local
and every surface said `here`. mu now sets `@mu_host` on that pane, and the
dash, side panel and picker show the host instead (`linuxpc via here`), in its
colour; `status --json` carries it as `runs_on`. The jump still focuses the
local pane. Needs a mu that sets the option; nothing changes on disk.

## 2.1.0

**Snapshot version 7.** The agent record carries the agent's `harness`
(`claude`, `codex`, `cursor-agent`, `muse` or `pi`), also in `status --json`.
Every node must upgrade together; a mixed fleet refuses each other's
snapshots until all peers are upgraded, and a downgraded build reads cached v7
peer snapshots as empty until the next fetch. The local store is unchanged.

**Model, provider and effort from hooks.** The claude, codex, muse and
cursor-agent hooks now record what the payload names, best effort: model
(claude on SessionStart, codex and muse on most events, cursor-agent unless it
says `default`), provider (muse) and effort (claude on Stop). A missing or
invalid field is skipped and never erases an earlier value or drops the event.
An effort outside murmur's levels is kept as free text but not shown in the
summary. pi still reports its own runtime, unchanged. Remote workers carry no
hook runtime.

**`murmur report`.** A script can set `--model`, `--provider`, `--effort`,
`--context-pct`, `--context-tokens` and `--context-window` on an existing pane
of a recognised hook harness (claude, codex, cursor-agent, muse). pi is
refused, and it never creates a row. It changes no activity or attention and
always exits 0. A murmur that predates it drops the event silently, so older
drains lose `runtime_reported`.

**Harness tag.** The dash and the side panel show the harness
(`cursor-agent` as `cursor`) as a dim tag; the preview gains a plain `harness`
line. When space is tight the tag takes priority over other fields, though very
narrow layouts may still truncate or omit it.

## 2.0.2

Docs and test fixtures use plainer ssh and host examples. No behaviour
change.

## 2.0.1

**`murmur hook cursor-agent` replies `{}`.** The Cursor CLI marks a hook
with empty stdout as failed (`empty_stdout`), so sessionStart and the rest
never stuck and panes stayed invisible in `status` / dash / pick. murmur
now replies `{}` for that harness only (like muzzle); other harnesses stay
silent.

**The side panel works with tmux 3.8.** tmux 3.8 prints a window's layout
as JSON (`{"V":2,"L":...}`) instead of the old `csum,WxH,...` string, so
opening or closing the side panel failed with "could not reflow tmux window
for side panel". murmur now reads both forms and writes the reflowed layout
back in the form tmux gave it.

## 2.0.0

**State moves to `~/.local/state/murmur2`: upgrade the CLI and the pi package
together.** The hook-harness inbox needs a new store (schema 11), and murmur
1.5.2 refuses any store from schema 10 up, so sharing 1.x's
`~/.local/state/murmur` would break a 1.x murmur still running beside it (an
older pi extension, say). Everything murmur keeps -- store, identity, inbox,
remote area, compile cache -- now lives in `murmur2` (`$XDG_STATE_HOME/murmur2`
when set; the inbox and remote area always under the home directory, since
Muse's hooks drop `XDG_STATE_HOME`; `MURMUR_STATE_DIR` still moves it all).
The first command copies the node's identity, so peers still know its
`host_id`, and the old store's peers; it never writes to the old directory, so
1.x keeps working there. Agents and attention are not carried: running pi
agents reappear on their next event, or on `/new`, once their extension is the
new one. A 1.x and a 2.x murmur do not see each other's agents. The store is
stamped "compatible since 10", so a later release that only adds columns will
not move again. No snapshot change: nodes still federate across versions.

**The pane inbox.** Hook harnesses (claude, codex, cursor-agent, muse) get
a per-pane inbox of event files that every reader -- `status`, the dash, the
picker, `export` -- drains into the store, publishing the same tmux pane options
pi's extension does. Events are placed by walking the hook's process chain to
its tmux server, so a hook with a cleared environment still lands in the right
pane, and an agent nested inside another agent (a `claude -p` run by pi) writes
nothing. pi keeps its pane: its claim replaces a stray inbox claim unless that
owner is pi's own live parent, and keeps that claim's attention. A pi started
inside a live claude, codex, cursor-agent or muse is refused even before that
harness's events are drained, and a crashed pi's row no longer hides the
harness started in its pane next.

**`murmur hook claude` and `murmur hook codex`.** The hook command those
harnesses run on each event: it maps the payload to one inbox event, so a
Claude Code or Codex pane shows `running`, `idle`, `blocked` and `error`, owns
its pane, and keeps its last turn's text (from the payload, never the
transcript). codex's hidden title-generation session and claude's subagent
stops and detached children are dropped. It prints nothing and always exits 0.
`docs/setup.md` has the hook entries. `murmur hook mu` lets mu write its own
events (`continued`, an unconfirmed `interrupted`, remote state) into a pane's
inbox, for the pane it runs in or one named with `--pane`.

**`murmur hook cursor-agent` and `murmur hook muse`.** The Cursor CLI and
Muse Code report through the inbox too. cursor-agent's turn text, which can
arrive after its `stop`, joins the turn it belongs to, and the `error` stop it
sends after an Escape is dropped rather than reported as a failure; its user
email never reaches murmur. Muse's hooks run with a cleared environment, so
its events are placed by the process chain alone, and its async `Interrupt`
for a turn that already stopped is dropped rather than idling the next turn.
`docs/setup.md` has both
hook configurations; the Cursor CLI's `murmur notify` entry is superseded.

**`murmur init` writes the hook entries; `murmur doctor` checks them.**
`init` adds `murmur hook <harness>` to `~/.claude/settings.json`,
`~/.codex/hooks.json`, `~/.cursor/hooks.json` and the `hooks` key of
`~/.config/muse/settings.json`, for each harness set up on the node
(`--hooks <list>` for others, `--no-hooks` for none). It touches only handlers
whose command starts with `murmur`, so mu's, museum's, muzzle's and your own
stay as they are; Muse's `Interrupt` is declared `async`, and the Cursor CLI's
older `murmur notify` entry gives way. A second run changes nothing. `doctor`
reports drift in those entries as a problem, and a set-up harness with none as
an observation, even with no peers configured. Once codex is hooked, an older
`notify` line in `~/.codex/config.toml` that runs murmur would report each
finished turn twice: `init` warns and `doctor` reports it, and you remove it.

**Remote workers stay off the remote node's dashboard.** A worker mu starts on
a host for a pane elsewhere (its anchor or `MU_REMOTE_KEY` names the origin)
writes its hook events to that host's remote area, never its inbox or store.
`murmur pane --remote <key> --json` reads it there, applying and printing the
waiting events once, and `murmur hook mu --remote <key>` lets mu record its own
event for such a worker.

**pi's store-free mode.** With `MU_PI_CHANNEL=hooks`, murmur's pi extension
writes inbox events like a hook harness instead of opening the store, for a pi
build that cannot load it. Without the variable pi behaves exactly as before.

**`murmur pane <pane> --json`.** One local pane's state after draining the
inbox, with the hook harness's `run_count`, `session_id` and last turn text.
It drains only that pane's inbox, found from one tmux call on the server it
reads against, so it stays fast however many other inboxes wait or sockets sit
in tmux's directory. `murmur doctor` reports a pane inbox that has hit its
10,000-event cap.

**Finding a hook's tmux server without `$TMUX`.** Muse's hooks run with no
`$TMUX`, and the drain used to find their server by asking every socket in
tmux's directory in turn, 3 s for each one that never answered, in every
process. A hook now records the server's socket from the server's own argv,
the drain asks the reader's own server next, and a cache in the state
directory (`tmux-sockets.json`, checked against each server's start time)
remembers every answer across processes, so a scan happens once, not on every
read. A scan asks its sockets all at once, within 1.5 s for the whole drain
(the hints first, in at most half of it), and leaves an inbox it could not
place for the next drain, which asks a socket killed at the budget again, so
even the first `murmur status` past wedged sockets returns in about 2 s.

**An empty or relative `XDG_STATE_HOME` or `XDG_CONFIG_HOME` is ignored**, as
the XDG spec, mu and muzzle ignore it, and so is an empty `MURMUR_STATE_DIR` or
`MURMUR_CONFIG_DIR`: none of them can put murmur's files under the directory it
happened to start in.

**`CLAUDE_CONFIG_DIR` and `CODEX_HOME`.** `murmur init` writes, and
`murmur doctor` checks, Claude Code's and codex's hook files in the directories
those variables name when set, as the harnesses themselves, muzzle and museum
do, instead of always under `~/.claude` and `~/.codex`.

**`last_text_run`: which turn wrote the last text.** `murmur pane --json` and
`murmur pane --remote --json` report `last_text_run`, the `run_count` of the
turn whose text `last_text` holds. A turn that ends without text (an interrupt,
a failure) leaves both alone, so a reader can tell the last turn's own text
from an earlier one's; a cursor-agent text that lands during the next turn
keeps its own turn's run.

**A new prompt clears a failed turn's `error`.** In a hook harness's pane,
`prompt_submitted` now clears `error` as it already cleared `done`, so a
retried or re-prompted pane stops showing the old failure. `murmur clear`
also takes `-L <name>` or `-S <path>`, as `murmur pane` does, to acknowledge a
pane of a tmux server the caller is not running inside; without them the
focus hooks behave as before.

**`murmur hook mu --by harness`.** mu relays the events a remote worker's
harness reported on its node into the origin pane through `murmur hook mu`.
With `--by harness`, a relayed codex, Muse or cursor-agent interrupt is
confirmed (`idle`) on the origin, as it was on the node, instead of reading as
an interrupt mu sent (`idle?`). Without the flag, mu's events are mu's, as
before.

**Anchors are read from the home path first.** mu's anchor files are read from
`~/.local/state/mu-next/anchors` whatever the environment, then from
`$XDG_STATE_HOME/mu-next/anchors` when that is another directory, so mu can
write one place that every hook finds, Muse's included.

**A nested `codex exec` or `muse exec` writes nothing, even with no shell
between.** A one-shot run (`codex exec`, `muse exec`, `claude -p`, `cursor-agent
-p`) started directly under an interactive run of the same harness, as a shell
tool that `exec`s its command leaves it, is a nested agent and is dropped at the
hook (`codex e` and `codex review` count as one-shot; a launcher whose own
options murmur cannot read never splits a run). Before, it read as part of the
outer run and was only refused by the store's owner gate, which an unclaimed
pane did not apply. `murmur hook mu --pane` likewise names the outer run as the
pane's owner.

## 1.5.2

No snapshot or store change; nodes can upgrade one at a time. Upgrade the CLI
first (`npm i -g @mu-crew/murmur@1.5.2`), then `pi update npm:@mu-crew/murmur`.

**Fixed: pi built on Bun crashed on start with murmur installed.** A pi
shipped as a single-file Bun executable loaded the extension's store, and Bun
panicked on better-sqlite3's native addon (`NAPI FATAL ERROR`) before the first
prompt, then hung until killed. Under Bun the store now opens `bun:sqlite`; under
Node nothing changes.

## 1.5.1

No snapshot or store change; nodes can upgrade one at a time. Upgrade the CLI
first (`npm i -g @mu-crew/murmur@1.5.1`), then `pi update npm:@mu-crew/murmur`.

**`murmur rex-feed`, for Rex.** Reports the agents the status pill counts as
OSC 7501 program status records in its own pane, one per agent plus a root
summary, so a Rex tab marks blocked, done and failed agents from every host.
See [Rex](docs/setup.md#rex).

**`murmur pick` and `murmur dash` work in a Rex pane.** A jump opens the agent
in a new Rex tab instead of taking over the terminal, so the dash now starts
outside tmux when it runs in Rex. Glance and prompt input already addressed
panes, not clients.

**Fixed: a local jump from outside tmux moved another terminal.** It ran a
bare `tmux switch-client`, which tmux applied to some other attached client,
and reported success. It now attaches in place, or in a Rex tab.

## 1.5.0

Upgrade every node in this order: `npm i -g @mu-crew/murmur@1.5.0`, then
`pi install npm:@mu-crew/murmur`, then `murmur pi migrate --apply` to retire the
old `link pi` shim, then `/reload` in running pi sessions. No snapshot or store
change; nodes can upgrade one at a time. From now on, upgrade the CLI and the pi
package together, CLI first.

**murmur is a pi package.** Install the extension with
`pi install npm:@mu-crew/murmur`; pi loads it from the package's `pi` manifest,
and `pi update --extensions` upgrades it. `murmur link pi` is removed, along with
the `@mu-crew/murmur/extension-store` export and `MURMUR_STORE_MODULE`: the
extension finds its store as a sibling file. Coming from `link pi`, run
`murmur pi migrate --apply` once after `pi install`, or pi loads the extension
twice. It moves only a shim `link pi` provably generated, and deletes nothing.

**Upgrade the CLI and the extension together.** They are now separate installs:
`npm i -g @mu-crew/murmur@latest` and `pi update npm:@mu-crew/murmur`. Upgrade the
CLI first, since 1.4.0 and earlier cannot refuse a newer store.

**An older murmur refuses a newer store instead of wiping it.** A store whose
schema is newer than the running build was deleted and rebuilt, so an older
extension and a newer CLI would erase each other's agent rows on every open. Now
a CLI verb prints `written by a newer murmur` and exits 4, and an older
extension records nothing until it is upgraded. Older and damaged stores still
rebuild as before.

**The picker stays open when there is nothing to pick.** With no agents,
`murmur pick` printed `No agents` and exited, so the usual `display-popup -E`
binding flashed open and shut. It now opens fzf with the reason in the header
(`No agents`, or `No human agents (+N crew — press ctrl-a)`) until esc, and
ctrl-a still reveals crew agents from there.

## 1.4.0

Upgrade every node with `npm i -g @mu-crew/murmur@1.4.0`, then `/reload` in
running pi sessions to pick up the extension. Snapshot and store change: nodes
on different versions refuse each other until all are upgraded.

**Finished codex, cursor and opencode crew workers no longer count as yours.**
These harnesses report only through `murmur notify`, which never creates an
agent row, so a pane they reached had no driver and fell back to `human`. A
codex or cursor worker that mu placed showed as `done` in your status bar when
it finished and appeared in the default picker. `murmur notify` now records the
driver with each request. It is `orchestrated` when the hook's environment has
`MU_MANAGED_AGENT=1` or `MU_AGENT_NAME`, which is the test the pi extension
already uses. Those panes now count toward `crew`. A pane with a human request
on it stays human, and a crew repeat of the same request cannot turn it into
crew. The `on-attention` hook still fires for these panes, as it does for any
crew `done`, but `MURMUR_EVENT`'s `driver` now says `orchestrated`, so a hook
that filters on it drops them.

**Snapshot version 6.** Each attention entry carries a `driver`. Every node
must upgrade together; a mixed fleet refuses each other's snapshots. The local
store rebuilds on first open (schema 9) and keeps your peers.

## 1.3.2

Upgrade with `npm i -g @mu-crew/murmur@1.3.2`, then `/reload` in running pi
sessions to pick up the extension. No snapshot or store change; nodes can
upgrade one at a time.

**Faster `murmur status`.** The status tick no longer runs `ps` over every
tmux pane to look for ssh attachments. It reads process arguments only for
panes whose foreground command is one a peer's jump command names, which is
usually none. This cuts about 60-90 ms from each status call, and so from the
poller, picker and the dash and side panel redraws.

**Faster `murmur notify` and `murmur clear`.** The hooks that codex, cursor
and opencode run at the end of a turn, and the clear on focusing a pane with
a badge, now read the pane's location and its window's panes in one tmux call
instead of two. About 20-25 ms less per call (measured 120 -> 95 ms notify,
117 -> 95 ms clear). Badges, priorities and exit codes are unchanged.

**The dash no longer freezes on a remote preview.** A remote pane's preview
now runs its `ssh ... capture-pane` off the event loop. While you type into a
remote agent the dash used to block about 60-100 ms every 500 ms, and up to 3 s
when the host was slow. Late replies for a pane you have moved off are dropped,
and a slow host never gets a second capture queued behind the first.

**Less tmux work per pi event.** The pi extension now asks tmux one question
per event instead of two or three: where the pane is, which panes share its
window and session, and whether you are looking at it come back in a single
`list-panes`. Each agent start and end saves one tmux call (about 10-15 ms
of time pi is blocked), and a normal managed settle saves one (two
`display-message` reads become one `list-panes`). If that call fails the
extension falls back to the separate reads it made before.

## 1.3.1

Upgrade with `npm i -g @mu-crew/murmur@1.3.1`. No snapshot or extension
change; nodes can upgrade one at a time.


**No more hangs on a bad temp or state directory.** On Node 24, a
`TMPDIR` or `MURMUR_STATE_DIR` under `/proc` made every `murmur` command,
the status-bar tick included, spin at 100% CPU forever inside Node's
recursive mkdir. The compile cache now lives in `compile-cache` under the
murmur state directory, and murmur creates it one level at a time and skips
the cache if that fails. Commands that need the state directory now exit
with `cannot create directory ...` instead of hanging. `NODE_COMPILE_CACHE`
still picks the cache directory and `NODE_DISABLE_COMPILE_CACHE=1` still
turns the cache off.

## 1.3.0

Upgrade with `npm i -g @mu-crew/murmur@1.3.0`, then `/reload` in running pi
sessions so the extension publishes tmux state the new way, and restart any
open dash or side panel. No snapshot change; nodes can upgrade one at a time.
If you use the focus hooks from `docs/setup.md` rather than the mu-crew
dotfiles, replace them with the gated version there.

**Faster startup for every command.** `murmur status`, `clear`, `export` and
`--version` no longer load the text-width library that only the dash, side
panel and picker need. On a loaded host `murmur status --json` dropped from
about 245ms to 175ms (median of 20 runs), and the status-line poller and tmux
hooks that run it constantly gain the same saving.

**Compiled code is cached between runs.** On Node 22.8 and later, `murmur`
turns on Node's module compile cache, so each command skips recompiling its
code. That saves about 5ms per run, which adds up for the status-line poller and
tmux hooks. The cache lives in `node-compile-cache` under the system temp
directory, or in `NODE_COMPILE_CACHE` if you set it. Set
`NODE_DISABLE_COMPILE_CACHE=1` to turn it off. Older Node versions have no
`module.enableCompileCache`, so nothing changes there.

**Faster picker.** `murmur pick` (prefix+a) now loads the text-width library
only when a row holds something other than plain ASCII, which is rare. The
time until the list appears dropped from about 91ms to 71ms median, and from
96ms to 76ms at p90 (30 interleaved runs, lightly loaded host).

**No more stalls while another murmur process writes.** Opening the store used
to wait for any other process holding a write lock, or for a reader pinning
the write-ahead log, even when there was nothing to upgrade. The picker, the
status line and every hook paid that wait: the picker took about 320ms to
appear behind a held lock. It now takes about 72ms either way.

**Faster state publishing.** Every time an agent changes state, or you focus a
pane, murmur updates the tmux status options. That update now uses one tmux
read and one tmux write, where it used to start about a dozen tmux processes
per window. Pi no longer stalls on it, and focus changes put less load on the
tmux server. The option values are unchanged.

**No lost keys under load.** When the machine is busy, fast `j`, `k`, `g` and
`G` presses in the dash and the side panel used to be dropped: the terminal
library delivered them as one chunk, which matched no binding. They now move
the selection (or scroll the preview) exactly as if pressed one at a time. Text
in the filter, the prompt and the help overlay is unchanged.

**Snappier dash keys with many panes.** The dash now remembers how wide each
row cell is instead of re-measuring every row on every keystroke, and it no
longer re-clips an unchanged preview when the selection moves. Laying out 73
compact rows dropped from about 20ms to under 1ms per render.

**Faster remote-agent hints on Linux.** When the dash or side panel shows
remote agents, murmur checks which local panes are attached to them on every
refresh. On Linux it now reads each pane's command line from `/proc` instead of
running `ps`, which scanned every process on the machine.

## 1.2.1

Upgrade with `npm i -g @mu-crew/murmur@1.2.1`, then `/reload` in running pi
sessions so the extension can re-claim a deleted row. No snapshot change;
nodes can upgrade one at a time.

**Host colors.** Each host gets a stable accent color, hashed from its short
name exactly as the mu-crew dotfiles' `@mu_crew_host_color` does. The dash (cards
and compact rows), the side panel and the picker paint the host in it, the
local one included; it was green or dim for here and blue or cyan for every
peer. The notification hook gets it as
`MURMUR_HOST_COLOR`, along with `MURMUR_GLYPH` and `MURMUR_KIND_COLOR`, the
kind's glyph and color as murmur paints them.

**A live agent survives a misread tmux.** A `murmur status` run with a
foreign `TMUX_TMPDIR` (a test rig's) read the default tmux server as empty and
deleted every agent on the machine. Reconciliation now keeps a missing pane's
row while its owner process is alive, and a pi whose row was deleted anyway
claims it again on its next event instead of staying invisible until
`/reload`.

## 1.2.0

**Notifications.** Put an executable at `~/.config/murmur/on-attention` and
murmur runs it once for each new `done`, `blocked`, `error` or `crashed`, on
any node, with the event in `MURMUR_*` environment variables. Wire it to
`notify-send`, `osascript`, ntfy or anything else. See
[docs/setup.md](docs/setup.md#notifications).

**New attention kind and tmux state `error`.** A pi run whose last turn failed
(provider error, retries exhausted) now raises `error` with pi's error message,
instead of a plain `done`. It sorts between `crashed` and `blocked`, shows for
crew agents as `blocked` does, and fires even while delegates are pending. A
user abort is still not an error. A Cursor stop with `status: error` is `error`
too, no longer `blocked`. `@murmur_pane_state`, `@murmur_window_state`,
`@murmur_session_state` and `@murmur_count_error` can now say `error`; formats
that match states by name show nothing for it until updated. The mu-crew
dotfiles are, and mu 3.6.1 reads `error` as a worker waiting on someone.

**Snapshot version 5.** Every node must upgrade together; a mixed fleet refuses
each other's snapshots. The local store rebuilds on first open.

## 1.1.0

**`done` waits for mu delegates.** A pi agent that fans out `mu_delegate`
calls and ends its turn to wait no longer shows `done` while the delegates
run. It now shows the new `waiting` state (hourglass, sapphire) instead, and
`done` appears once the last answer has come back and the agent has finished
with it. Every card and side-panel row shows the outstanding count
(`3 delegates`) whenever it is not zero, in any state. Crew agents show it too.
Needs mu 3.5.0 or later; with an older mu nothing reports pending work and
`done` behaves as before.

**Snapshot version 4.** The agent record carries a new `pending` field, so
every node must run this version at once: a mixed fleet refuses each other's
snapshots until all peers are upgraded. The local store rebuilds on first open,
as with any schema change.

**New tmux state `waiting`.** `@murmur_pane_state`, `@murmur_window_state`,
`@murmur_session_state` and `@murmur_count_waiting` can now say `waiting`.
Formats that match states by name show nothing for it until updated; the
mu-crew dotfiles are.

## 1.0.3

**The side panel takes the mouse.** Click a row to select it, double-click it
to jump to that agent, and scroll the wheel to move the selection: the same
gestures as the dash. `?` lists them.

**A busy ssh session channel no longer fails the peer.** On a host whose sshd
sets `MaxSessions 1`, another tool sharing the ControlMaster (an rsync backup,
say) made an overlapping collect fail with `Session open refused by peer`, and
the peer read as failed until the next collect. murmur now waits half a second
and retries once. Other errors, such as an auth wall, are still not retried.

## 1.0.2

**`PREFIX G` toggles the dash.** Pressed in the dash, `murmur dash --goto` now
goes back to the pane you pressed it in: the side panel, an agent, or anything
else. If that pane has closed it goes to its window. When no dash is running it
opens one in a dedicated `murmur-dash` session instead of printing
`no murmur dash is running`. The tmux binding does not change.

**A dash started inside another tmux server no longer deletes your agents.**
murmur asked the default tmux server for its panes without naming it, so tmux
answered for whichever server the dash ran in. Inside a nested or private `-L`
server, murmur saw none of the real agents' panes and removed their rows. It now
names the default server explicitly.

**The side panel fits its content.** It opens at 25 percent of the window
(25–40 columns) and then shrinks to its widest line. Compact rows in the dash and
the side panel now line up in columns across agents.

## 1.0.1

**A host whose tmux server has stopped no longer shows its old panes.** When
tmux reported that no server was running, murmur treated that as "could not
tell" and kept the host's last panes and their `done` attention. Peers kept
showing them as fresh. It now treats a missing server as zero panes, and the
next collect clears them. A timeout or permission error still counts as
unknown, so a brief tmux failure cannot remove live agents.

## 1.0.0

**1.0 means the contract is stable.** The tmux options, `murmur status --json`
fields and `MU_*` variables listed in ARCHITECTURE.md § Contract change only
with a major version. mu 2.0 reads them for agent state.

**Pane state includes its start time.** `@murmur_pane_since` is the time in
milliseconds since the epoch when an agent pane entered its current state. It
changes only when the state changes and is unset with the state.

**Idle agents are labelled as soon as they start.** The pi extension now
publishes its pane right after it claims it, and again after a `/reload`.
Before, `@murmur_pane_label` and the window marker waited for the first turn,
so a mu worker not yet sent work showed its pane title instead of its name.

## 0.6.1

**Tmux pane formats can show agent names.** Murmur publishes
`@murmur_pane_label` on each agent pane, falling back from the agent name to its
pi session and CLI. `@murmur_window_has_agent` now remains set when a window's
only agents are idle.

## 0.6.0

**murmur is now `@mu-crew/murmur`.** Install with `npm i -g @mu-crew/murmur`;
`@martintrojer/murmur` stops at 0.5.3. After upgrading, run `murmur link pi`
once so the pi extension points at the new install.

**Side panel: compact rows, a help view, arrow keys, and a bare run-shell bind.**
`c` toggles one-line rows (shared with the dash), `?` opens the key list, and
arrows and Home/End move the selection. `bind C-m run-shell "murmur sidepanel"`
now works: without `$TMUX_PANE`, the command acts on the client's active pane.


**Tmux integration publishes explicit window and pane state.** The old
`@agent_state` and `@pane_agent` window options are replaced by
`@murmur_window_state` and `@murmur_window_has_agent`. Murmur also publishes
`@murmur_pane_state`, so a pane border can show that pane's full state. Every
activity, attention, clear, and crash write recomputes all three from stored
state, so an event cannot erase a stronger existing state.

**Session state and status counts as tmux options.** Murmur publishes
`@murmur_session_state`, the strongest state across a session's panes, so a
session picker or `choose-tree` can show it with one `list-sessions` format. It
also publishes this host's agent counts as global `@murmur_count_<state>`
options (and `@murmur_count_crew`), unset at zero, with the same crew rule as
`murmur status`. A status pill for local agents no longer needs to run `murmur
status` on every redraw.

## 0.5.3

Wire-compatible with 0.5.0 through 0.5.2: the snapshot format remains version
3. One fix to the pi extension.

**Starting a new pi session mid-response no longer raises an extension
error.** Running `/new` while pi was still responding could report `turn_end
could not resolve the persisted assistant entry ID`. Listening for pi's
`turn_end` event, even passively, opts an extension into a boundary check that
pi cannot satisfy for a response it is aborting. murmur no longer listens for
`turn_end`. Model, context and usage figures still update after every turn, not
only when a run finishes. An aborted or failed turn no longer overwrites the
last real usage figures with partial or zero ones.

## 0.5.2

Wire-compatible with 0.5.0 and 0.5.1: the snapshot format remains version 3.
Two dashboard fixes: one for a dash left open for days, one for panes
containing wide characters.

**The dashboard no longer runs out of memory.** A dash left open would abort
after roughly two days with `JavaScript heap out of memory`. React chooses its
development or production build from `NODE_ENV`, which a CLI has unset, so the
dash loaded the development build -- which times every render and leaves each
measurement in Node's performance timeline for the life of the process. A
dashboard that redraws on a timer therefore leaked about 87MB an hour and never
plateaued. It now selects the production build, and retention is flat. This is
a different fault from the growth bounded in 0.4.2, which was native rendering
churn rather than JavaScript memory; that fix is intact and still holding.

**Wide characters no longer corrupt the dashboard.** Panes containing CJK text
or emoji could leave rows from an earlier frame stranded on screen, with the
preview drawn over them. Widths were counted in characters rather than in the
cells a terminal actually paints, so any line with wide characters measured
half its true width, overflowed its box, and wrapped -- which desynchronised
the redraw from what had been drawn. Every surface now measures in cells, and a
character that would straddle the right edge is dropped rather than split.
Compact rows, card summaries and the `pick` table are aligned by the same rule,
so a name or workstream with wide characters no longer shears the columns
beside it.

## 0.5.1

Wire-compatible with 0.5.0: the snapshot format remains version 3.

**The pane preview keeps its colours.** `murmur dash` and the `pick` preview
capture with `capture-pane -e`, locally and over ssh, so a previewed pane looks
the way it does on its own screen -- red failures, green diffs, inverse
selections, and the rest of the cell styling. Only SGR survives: cursor
movement, erases, window titles, clipboard writes, private keyboard modes, and
image payloads are stripped, and each line is reset at its boundary so a
half-drawn progress bar cannot bleed into the dashboard's own chrome. Local and
remote previews now address the pane's recorded tmux server as well. Card
summaries and the `/` filter stay plain text, so search and column widths are
unaffected.

**Dashboard input returns to where it started.** Opening the prompt from the
card rail still moves input to the preview, but Escape now restores card focus.
Opening from the preview returns there instead.

**Compact rows align their fields and survive narrow terminals.** Host, stream,
flags, age, and summary columns stay stable while scrolling; optional columns
drop before the agent name is trimmed. Also fixed a startup crash caused by
deriving compact rows before the selected glance line was initialized. A
first-frame render test now exercises the component with a real pane.

**Jump commands can be rendered without connecting.** `murmur jump-command`
resolves cached hosts and agents, including hidden crew, and prints the exact
private-server-aware attach command for scripts and diagnostics.

## 0.5.0

**Not wire-compatible with 0.4.x. Every node must be upgraded together.** The
snapshot format is now version 3. Every pane carries its tmux server identity,
so panes on private servers such as `tmux -L coop` are not confused with the
same pane id on the default server. Version 2 snapshots are rejected with the
expected and actual protocol versions rather than defaulting the missing server.

Peer jump templates now support `{attach}`, a shell-quoted complete tmux attach
command that includes `-L` or `-S` for private servers. Generated defaults
migrate automatically. Custom `{pane}` templates remain valid for the default
server and refuse private-server jumps with a pasteable migration command.
`murmur jump-command --host H --agent A` renders the exact cached attach command
without connecting, including hidden crew agents; `--json` returns its address.

coop 0.1.2 supplies crew metadata to its job shell by default, so a real pi
launched through coop appears as `coop-<job-id>` on server label `coop` and
survives export liveness. Use `coop run --human` for an ad-hoc agent.

**The dashboard handles larger fleets without becoming a wall of cards.** Press
`/` to filter by agent, workstream, session, host, or rendered state. The filter
is literal, transient, and never saved. Press `c` for persisted compact rows
that fit about five times as many agents, or `?` for the full shortcut panel.
The footer now shows only actions relevant to the current mode, including
`esc clear` for an active filter.

**Routine polling costs less.** Non-dashboard commands no longer load Ink, which
cuts measured `murmur --version` startup from 0.22s to 0.04s. Ambient collection
backs off unreachable peers to a five-minute cap while explicit collects still
retry immediately.

**The dashboard follows a replaced state database.** A schema rebuild can unlink
`state.db` while the dashboard is mounted. It now detects the replacement and
reopens it instead of remaining attached to a deleted inode.

## 0.4.4

Wire-compatible with 0.4.x: the snapshot format is unchanged at version 2.

**The dashboard now shows total crew size.** Its header includes the same
separate crew count as the tmux agent pill, even when healthy crew cards are
hidden. Urgent crew still appear in the crashed and blocked counts.

**Fixed: `PREFIX G` failed after a remote jump through zsh.** The destination
shell treated the indexed tmux hook name as a glob, discarded the marker setup,
and left `murmur dash --goto` unable to identify its client. The hook name is
now quoted across the remote shell boundary. Reusing an existing wrapper no
longer arms a hook that cannot fire and could mark a later unrelated login.

## 0.4.3

Wire-compatible with 0.4.x: the snapshot format is unchanged at version 2.

**The tmux status protocol now reports total crew size.** Attention-needing crew
remain in the crashed and blocked rollups, while a final `crew\t<count>` record
includes every orchestrated agent. The record is absent at zero. Consumers can
therefore show both what needs a human and how much supervised work exists.

**Every murmur surface now uses one state-glyph alphabet.** `status`, `pick`,
and `dash` share the stable `nf-fa-*` state map. The re-auth notice uses the
same blocked glyph, and dash uses the same preferred `nf-md-robot` as the tmux
agent-attention pill.

**Dashboard navigation is safer and easier to leave.** `murmur dash --goto`
returns to a running dashboard from local or remote agents, preserving terminal
state across jumps. Remote probe failures retain their real exit status, and
one dash cannot clear another dash's marker.

**Crew headers now match the visible dashboard.** When crew mode is enabled,
the header counts all visible crew states rather than retaining the default
attention-only totals.

## 0.4.2

Wire-compatible with 0.4.x: the snapshot format is unchanged at version 2.

**Fixed: `murmur dash` grew without bound and had to be restarted.** Reported at
2GB after five and a half hours of being left open, and reproduced at roughly
200MB an hour.

The retention is not murmur's own. It is native rather than JavaScript memory,
and it comes from the terminal UI library allocating a layout node per element
and freeing it on the next render -- work that is not returned to the operating
system. The same signature is reported against several other terminal agents
built on the same library.

What murmur controls is how much it asks of it, which is now considerably less.
The redraw tick is three seconds rather than one, since nothing on screen
needed a faster clock and peer data refreshes every thirty seconds anyway. The
pane glance is drawn as one block instead of one element per line. Glance and
card text is cut to the visible width before it is measured rather than when it
is painted.

The dash now settles at about 250MB and stays there; a ten-minute run moved 4MB
across its last seven minutes. This does not eliminate the underlying growth,
which is upstream, but it bounds it -- the practical difference being whether
you can leave the dashboard open all day.

## 0.4.1

Wire-compatible with 0.4.0: the snapshot format is unchanged at version 2, so no
coordinated upgrade is needed. Worth taking if you are on 0.4.0, because one of
these is a display bug you would eventually hit.

**Fixed: a line that merely mentions a pi status footer is no longer treated as
one.** The dashboard condenses pi's footer into `model · effort · context` for
an agent that does not report those fields itself. It recognised the footer by
searching anywhere in the line, so any output containing a percentage, a slash
and a model-shaped word read as a status footer -- a diff, a log line, or a test
assertion quoting one. The card then showed a plausible model name that no agent
was running. The match is now anchored: a real footer starts with its counters,
or with the percentage before the first turn.

Also fixed in the same area: a footer carrying a second parenthetical dropped
the condensing entirely and fell back to showing the raw token-counter line.

**Corrected documentation.** The README claimed murmur never reads pane output,
which is not true of the one fallback the dashboard still uses for agents that
report nothing. `ARCHITECTURE.md`'s snapshot example gave a version combination
no node can produce. Several code comments still described snapshot version 1
and an earlier, smaller field set.

**Internal.** The seven thinking levels were spelled out in four places -- the
type, the wire validator, the producer and the database constraint -- and now
come from one list, with a test that fails if a fifth spelling appears. Removed
a correlation helper that had had no caller since attachment detection changed.
Added the missing test for negative token and cost values, found by mutating the
validator and noticing nothing failed.

## 0.4.0

**Not wire-compatible with 0.3.x. Every node must be upgraded together.** The
snapshot format is now version 2, and murmur deliberately offers compatibility
in neither direction: a peer on a different version reads as reachable but
broken, naming the mismatch, rather than silently guessing at fields it does not
understand. Upgrade with `npm i -g @martintrojer/murmur` on every node, then
restart each agent so it re-reports.

**Agents report what they are running with, instead of murmur reading it off the
screen.** A pi agent now reports its model, provider, effort level, context
usage, token counts and cost, on the events that move each one — a model change,
an effort change, a completed turn. No polling.

The dashboard card shows `claude-opus-5 · medium · 11.7%`, and shows it for
**remote** agents as well as local ones, because the figures travel in the
snapshot the collector already fetches. No card runs a terminal capture to
display it. Agents without the extension keep the previous behaviour on the
selected card.

Token and cost figures are carried but not yet displayed anywhere. They are in
`murmur export` and `status --json` today, so a later display costs no
coordinated upgrade.

**Fixed: `peer list` would have called every correctly upgraded peer
incompatible.** The snapshot version existed as four separate literals, one of
them private to the peer-list renderer. It is now a single constant.

## 0.3.2

Wire-compatible with 0.3.x and 0.2.x: the snapshot format is unchanged at
version 1, so no coordinated upgrade is needed.

**Dashboard cards say which model is running, not how many tokens it spent.** A
pi status footer is the last line the pane prints, so it was always what the
card's one line showed — spent on token counters, cache-hit rate and spend. The
card now reads `claude-opus-5 · medium · 11.7%`: model, effort, and how full the
context is. Output that is not a pi footer is shown unchanged.

**The dashboard no longer mis-renders on pane output containing tabs.** A tab is
one character and up to eight columns, and the width check scored it as two — so
a line measured as fitting the glance box overflowed, wrapped, and pushed every
row below it down. Common in `git status` and `make` output. Tabs are now
expanded to the terminal's own 8-column stops, which keeps table-shaped output
aligned.

**The dashboard header ticks on a machine with no peers.** The age field was
derived from peer fetches alone, so an unconfigured peer list showed a constant
`local` and the dashboard looked frozen. It now reports how long ago its own
refresh completed.

## 0.3.1

Wire-compatible with 0.3.0 and 0.2.x: the snapshot format is unchanged at
version 1, so no coordinated upgrade is needed.

**Talk to local and remote agents without leaving `murmur dash`.** Press `i` to
open a one-line composer for the selected pane. Enter sends the whole prompt
through tmux locally or over the existing SSH connection remotely, then keeps
input mode open for follow-ups. `ctrl-e` sends Escape to stop the agent, and
escape returns to dashboard controls.

The selected pane stays locked while you type. Input mode uses a colored double
border and banner, reports delivery errors in place, and refreshes the pane
glance after input. Prompt text travels through stdin and a tmux buffer rather
than command arguments. The dashboard window title now reads `murmur` instead
of `node`.

**Dashboard activity is easier to scan.** Running agents now use a play glyph;
the moon remains the idle glyph.

## 0.3.0

Wire-compatible with 0.2.x: the snapshot format is unchanged at version 1, so
no coordinated upgrade is needed.

The theme is a live dashboard you can stay in, not only a popup jump list.

**`murmur dash` — cards + pane glance.** An ink TUI over the same view `status`
and `pick` already share: attention-sorted cards on the left, live
`capture-pane` glance on the right. Floored collect while it stays open; paints
from cache like pick. Needs a Nerd Font and a Catppuccin Mocha terminal.

Keys: `j`/`k` select, enter jump, `s` cycles sort (`priority` / `node` /
`age`), click selects, double-click jumps, wheel scrolls the card rail or the
glance, `q` quits. **node** sort is local cards first, then remotes A–Z.
Presentation prefs (sort, filters) persist across runs.

**`murmur pick` is jump-first again.** The popup is a narrow list: enter jumps,
typing narrows, `ctrl-a` / `--all` toggles crew. Dash owns the richer browse.

**Docs.** README is sell/usage with a dash screenshot; harness hooks, doctor,
and jump detail live in `docs/setup.md`. AGENTS points at the doc map.

## 0.2.6

Wire-compatible with 0.2.x: the snapshot format is unchanged at version 1, so
no coordinated upgrade is needed.

**Ambient collects no longer trigger a hardware-token prompt.** On a host whose
ssh config routes through a site wrapper (`ProxyCommand 2fa-proxy ...`), every
collect that could not ride a warm master spawned that wrapper, which asks for
a Yubikey tap on whatever terminal it can find. `BatchMode=yes` does not
prevent this: it suppresses ssh's *own* prompts, and a ProxyCommand is a
separate program with its own terminal. Since tmux re-runs `murmur status` on
every `status-interval`, per attached client, the prompt recurred rather than
happening once.

`SSH_OPTIONS` now passes `ProxyCommand=none`, which is safe for the same reason
`ControlMaster=no` is: murmur only ever multiplexes over an existing master, so
the socket is already connected and no proxy is needed to reach the host.

One consequence worth knowing: a peer whose hostname resolves *only* through
the proxy is now unreachable when its master is down, and reports a DNS failure
instead of prompting. Open the master yourself — `ssh -MNf -S
~/.ssh/control/%r@%h:%p <host>` — which is where a 2FA tap belongs: once per
`ControlPersist` window, deliberately, with a terminal attached.

## 0.2.5

Wire-compatible with 0.2.x: the snapshot format is unchanged at version 1, so a
0.2.5 node federates with 0.2.0 upward and no coordinated upgrade is needed.

**Your local agent rows are discarded on first run, and murmur now tells you.**
The schema version moved 3 → 4, which rebuilds `state.db` keeping only peers —
documented behaviour, but previously silent, and silence made a routine upgrade
look like data loss. Agents already running claimed into the old file and cannot
re-claim until their extension reloads, so they stay invisible until you press
`/new` in each pane. Nothing else is affected: peers, their targets and their
identities survive, and the next collect refills everything remote.

The theme is the remote worker — seeing one, reaching one, and not being lied to
about either.

**Cursor CLI can notify on turn end.** A `stop` hook that pipes its stdin to
`murmur notify --source cursor` records `done` when `status` is `completed` and
`blocked` for `aborted`/`error` — attention only, same tier as codex.

**Reaching a host that caps ssh sessions.** A peer now carries a jump command
alongside its target: `murmur peer set dev --jump-command 'et dev -c "tmux
attach -t {pane}"'`. murmur substitutes `{pane}` and runs the rest unparsed, so
the value can be a site wrapper with its own flags; the default reproduces
today's `ssh -t <target> tmux attach`. On a host with `MaxSessions 1` this is the
difference between a jump that blocks your own collector and one that costs
nothing.

**"Permission denied (keyboard-interactive)" now names the real cause.** On a
capped host, an interactive attach holds the only session channel, so the collect
that would show you the agent is blocked by the pane you opened to look at it —
and ssh reports it as an auth failure. `collect` and `peer list` now say
`ssh session limit reached -- pane %210 is your own attachment to this peer`,
found by matching a local pane against that peer's own jump command.

**A remote worker shows where it is already attached.** A row whose agent you
have open locally reads `attached here %N`, and enter focuses that pane instead
of opening a second connection — which on a capped host fails outright.

**Peer names no longer collide or wedge.** A name containing `:` produced an
unaddressable wrapper session, so the jump failed *and* left an orphan that every
later jump reused and failed on identically — permanent until killed by hand. The
whole name is now sanitised, and the wrapper is identified by the host it reaches
rather than the label you typed, so two peers whose names differ only in
punctuation no longer share one.

**A reused wrapper goes to the pane you picked.** Jumping to a second agent on a
host you already had open switched to the first one's pane and reported success.

**A peer that answers with nonsense says so.** `peer add` reported "identity
pending" — the right words for a sleeping laptop, a lie for a reachable host
serving a document murmur rejected. The reason is now printed and recorded, so
`peer list` and `doctor` agree without a second probe.

**A cached snapshot is validated, not just parsed.** A stored document that was
valid JSON of the wrong shape reached readers and could crash them mid-render.

Smaller: the window badge is recomputed rather than asserted, so a notification
on one pane can no longer erase a crashed agent's glyph in the same window, and
acknowledging a pane no longer clears a badge when the store cannot be read;
`@pane_agent` is retracted with the badge that set it; a whole-run collect
failure no longer prints `murmur: : ...`; and attachment detection reads process
arguments without the environment, which it had been pulling in wholesale.

## 0.2.4

Wire-compatible with 0.2.x: the snapshot format is unchanged at version 1, so a
0.2.4 node federates with 0.2.0 upward and no coordinated upgrade is needed.

The theme is what the picker tells you to look at first. Two of the three items
below are the same bug from opposite ends — murmur knew which agents wanted a
human and ordered them by the wrong clock, and for codex it had the wrong verb
entirely.

**If you use codex, update your notify hook.** The line this README documented
until now wraps murmur in `sh -lc`, which swallows the event payload, so murmur
cannot see which event fired:

```toml
# ~/.codex/config.toml
notify = ["murmur", "notify", "--source", "codex"]
```

Use an absolute path if `murmur` is not on the PATH your launcher gives the
hook, and drop `--title Codex` if you have it. The old line still records rows;
it just cannot tell a finished turn from a stuck one.

**A finished codex turn is `done`, not `blocked`.** `murmur notify` recorded
`blocked` on every call, and codex's notify hook fires exactly one event —
`agent-turn-complete`, meaning the turn ended and the agent is waiting for you.
So every completed codex turn asked for help: indistinguishable from an agent
genuinely stuck, and pinned to the top of the picker once `blocked` began
sorting oldest-first. The kind now comes from the event type the harness
reports. An event murmur does not recognise is still `blocked`, which is the
direction that cannot lose information.

**The codex payload is no longer discarded.** Codex appends the event JSON as a
trailing argv token with stdin set to null; murmur only read stdin. Two
consequences, both fixed: the event type never arrived, and every row's message
was whatever `--title` said instead of what the agent did. Rows now carry
`last-assistant-message`.

Why the wrapper matters, since it is the part that looks like it should be
harmless: `sh -lc '<script>' <arg>` assigns that argument to `$0`, not `$1`, so
the shell consumed the JSON and murmur was never passed it. The README has both
the direct form and a correct wrapped one if you need a login shell for PATH.

**The longest wait now leads the list.** A request for a human starves: an
agent blocked forty minutes ago has been waiting forty minutes. One age rule
served every state, and it was newest-first, so that agent sat below one blocked
thirty seconds ago and sank further every time a newer request arrived — the
list you open to unblock things put the longest wait at the bottom. `crashed`
and `blocked` now sort oldest first. `done` still sorts newest first, because a
result is news rather than a wait.

**A row is aged by the fact it shows.** Attention requests now carry their own
timestamps, so a pane that crashed an hour ago and printed a `done` a second ago
is ranked as an hour-old crash rather than a one-second-old one.

**Rows nearer to hand rank sooner, within a state.** A pane wanting two kinds of
attention leads one wanting a single kind; the workstream you are sitting in
leads one you are not; a local pane leads an identical remote one. The pane your
cursor is already in drops to the bottom of its state, and a stale host's rows
fall below every fresh row — its fields are last-known and may be hours dead.

Nothing crosses a state boundary and nothing is configurable: a busy pane never
outranks a crashed one, and every signal above is already in the snapshot.

**A busy session channel is no longer mistaken for an auth wall.** Some hosts
cap session channels per connection (`MaxSessions 1`), so a collect that
overlaps another command on the same master is refused with `Session open
refused by peer`. ssh then retries on a fresh connection and dies at the auth
wall, so the error text ends in `Permission denied` — and murmur read that as
"a human must authenticate", parking a healthy peer behind a `re-auth needed`
notice that named a master which was already running. The two cases are now
classified apart and contention simply retries on the next tick.

This also corrects the reasoning published in 0.2.3, which claimed `-M` was the
remedy for `Session open refused by peer` because a plain `ssh` leaves a socket
that forwards but has never authenticated a session. That was wrong: the error
reproduces against a fully authenticated master built by the recommended
command. `ssh -MNf -S <ControlPath> <host>` is still the right thing to run, for
a different reason — OpenSSH defaults to `ControlMaster no` and `ControlPath
none`, so on a machine with no ssh_config of its own a bare `ssh` leaves no
socket where murmur looks.

**The suggested command no longer blocks the peer it unblocks.** It gained `-N`
(and `-f`): the old form opened an interactive shell, and on a host capping
sessions per connection that shell held the only slot, so following the picker's
advice left murmur unable to collect for as long as the terminal stayed open
— with the notice still up, naming the command that was doing the blocking.

**Eternal Terminal is now documented as the companion, not the exception.** On a
session-capped host, ET is the right place for your own work: it holds no ssh
session, so the capped slot stays free for murmur. The previous text framed ET
purely as something that cannot serve murmur, which is true and buries the
useful half.

## 0.2.3

Wire-compatible with 0.2.x: the snapshot format is unchanged at version 1, so a
0.2.3 node federates with 0.2.0 upward and no coordinated upgrade is needed.

The theme is peers that cannot be reached unattended, and a store that survives
being damaged. Both came out of running murmur against a devserver that demands
a second factor per connection — a case the design had named as out of scope and
never handled.

**A peer that needs an interactive login is skipped, not dialled and failed.**
Some hosts refuse an unattended connection — a second factor, a token, a
password — and murmur never prompts, so it cannot reach them alone. Such a peer
used to cost the full auth exchange to fail on every status tick and every
picker launch: measured at 1.5s per collect against a real one, now 0.23s for
the whole fleet. Its cached rows still list with their real age, so the agents
stay visible while the peer waits.

**The picker names it, so a lapsed session is not silent.** A header line, only
when it applies, in bold amber above the key legend: `dev: re-auth needed (last
seen 2h) — ssh -M -S ~/.ssh/control/%r@%h:%p dev`. The `-M` is the whole
remedy — a plain `ssh` leaves a socket that can forward but has never
authenticated a session, which `ssh -O check` reports as a healthy master right
up until a command over it fails. With a real master, collects cost ~10ms. `doctor` carries the
full list where the header trims to three. Note an Eternal Terminal session does
not work here — it bootstraps over ssh and exposes no socket to attach to.

**`doctor` separates three states it used to blur.** A peer contacted and never
once successful ("never answered") is usually a wrong target or a missing remote
install, and neither resolves by waiting — previously visible only as a blank
LAST SEEN column, indistinguishable from a switched-off box. A peer refused on
auth now gets one diagnosis naming the cause and the fix, instead of appearing
in three sections of the same report. Both are observations rather than
problems: they are correctly configured, not broken.

**A corrupt `state.db` no longer takes every command down with it.** A database
damaged past its header — a full disk, a killed write — made every murmur
invocation exit with a SQLite stack trace, including the status bar on every
tick and every tmux focus hook, and the only way out was deleting the file by
hand. The version-reset path already existed for a file murmur cannot use; it
just never ran for this case, because the check that decides answered "fine" for
any file it could not read. Nothing in the store is history, so it is rebuilt.

**Opening the store is safe when several processes do it at once.** A schema
bump used to race: after an upgrade the status-bar tick, every focus hook and
every pi extension reopen together, all saw a stale version, all tried to create
the schema, and the losers failed with `table agents already exists`. Worse, the
rebuild could delete the database another process was mid-way through writing,
which lost peer names and targets — the only rows in murmur that no collect can
re-derive, because a person typed them. Measured at 6 of 12 concurrent upgrades
losing a peer before the fix, 0 of 30 after.

**Enter in the picker lands on the agent's pane, not its window.** Selecting an
agent that shares a window with a shell put the cursor on whichever pane was
last active, which was often the shell. The same change fixes a jump to an agent
whose pane has moved between windows since it was recorded: that used to report
`could not attach` for a perfectly healthy agent.

**A remote jump lands on the agent's pane, and is no longer killed after ten
seconds.** Two separate faults on the same path. Jumping to a peer addressed the
recorded *window*, so you arrived at whichever pane that window last had active
— often a shell sitting beside the agent — and a pane that had moved windows
since the peer's last export failed outright while being perfectly alive. And
the outside-tmux ssh attach shared a timeout with murmur's bounded probes, so a
working remote session was terminated mid-use and reported as a failed attach.

**`murmur init --name ''` is refused instead of producing a node no peer will
accept.** An empty display name satisfied the writer and failed the snapshot
validator, so the node read as healthy locally while every peer that collected
it classed it reachable-but-broken — over a field the operator could not see was
wrong.

**The picker paints from cache and fetches behind it.** The popup no longer
waits on an ssh fan-out before showing anything — measured at 1.5s on a fleet
with one unreachable peer, against 0.06s now. The consequence is that the first
frame can be one refresh stale; `^r` forces a fetch, and rows carry `stale host`
and a `said` age so the staleness is visible rather than implied. A peer whose
last fetch failed is also no longer dialled for the preview, which cost ~1.5s
every time the cursor crossed that row.

**A peer the collect deadline never reached is reported as unknown, not
failed.** `peer list` and `status --json` used to show an error and a fresh
attempt timestamp for a host murmur had not contacted at all, which also
deferred the next attempt and suppressed that peer's preview.

## 0.2.2

**The picker's name column shows `murmur`, not `hacking/murmur`.** 0.2.1 fixed
*which* source a name comes from; this fixes how the session name is rendered
once it gets there. Session names are conventionally paths — that is how `tms`
and similar tools name them — and the last segment is the part that identifies
the work, so that is what the name column shows now.

That fallback is hit more often than it looks: an agent has no name from a richer
source unless mu set one or you ran pi's `/name`, because pi's own auto-namer runs
when a session closes. So a live hand-started pi — exactly the agent you are
looking at — fell through to the session name. The full path is not lost; it is
still in the stream column beside the name, so the row is strictly more
informative than before at the same width. Names you or mu chose are never
shortened.

**`murmur status` no longer reaches your peers on every status-bar repaint.**
Collection was driven by the tmux status bar — `status` collects, and tmux re-runs
it every `status-interval` — so fetch rate was tied to redraw rate. On a
four-peer node `murmur status` took 1.08s; it now takes 0.05s. If your status bar
felt sluggish, or you saw a lot of ssh processes on a machine doing nothing in
particular, that is this.

An ambient collect now skips a peer attempted in the last 30s (±10s of jitter, so
a fleet does not converge on hitting one machine at the same instant). Commands
you run yourself are unaffected: `murmur collect` fetches every peer, and so does
the picker, including its `^r` refresh. The visible trade is that a peer's data
can be up to ~40s old in the status bar rather than one tick old; the staleness
threshold is well above that, so a reachable peer still reads as fresh.

**New: `murmur doctor` reports what only a fleet-wide view can see.** Membership
is per node, so peering a machine does not mean it peers you — and if it does
not, its picker cannot see your agents. No local surface could tell you that,
because from your node everything reads healthy. `doctor` surveys each peer over
ssh and names it, along with duplicate hosts configured twice, snapshot-version
skew, one machine known under different names, and peers it could not survey at
all.

```
$ murmur doctor
Surveyed 4 peers, 4 answered.
5 observations, nothing broken.

One-way peering
  These do not peer this node, so their pickers cannot see its agents.
  bubba     does not peer macbook-pro
  gardenpc  does not peer macbook-pro

Do this
  ssh bubba murmur peer add macbook-pro
  ssh gardenpc murmur peer add macbook-pro
```

It is read-only — nothing is written to the store and there is no `--fix`, since
every repair runs on another machine. Repairs are printed for you to run. Exit
status is 0 for observations and 1 only for a real problem, so it is safe in a
script, and asymmetry is an observation: reachability is *meant* to be
one-directional in places, and a check that failed on the normal case would be a
check you learn to ignore. `--json` gives the finding list with machine-readable
severity.

Worth knowing before you act on its advice: the suggested commands name your node
by the name it calls itself, and that name may not resolve from the peer's side.
On the author's fleet none of them could resolve it, so each suggestion needed an
address the far host can reach.

**New: `murmur doctor --topology` computes which fleet shapes are actually
possible.** Opt-in, because it costs one ssh dial per ordered pair (4 peers is
20) where the survey costs one per peer.

```
$ murmur doctor --topology
Reachability  20 ordered pairs probed across 5 nodes
               REACHES                 CANNOT REACH
  macbook-pro  all 4                   -
  bubba        -                       macbook-pro gardenpc linuxpc macmini
  linuxpc      gardenpc macmini        macbook-pro bubba
  macmini      bubba gardenpc linuxpc  macbook-pro

Hub  linuxpc  serves {linuxpc, macmini}, leaves out macbook-pro, bubba, gardenpc
```

When no node can hub the fleet it recommends nothing and reports the partition,
which is the useful half — a hub half the fleet cannot reach is worse than no
hub. When one exists it prints the commands to build it, and states what a star
costs: spokes see the hub and the hub sees everyone, but spokes do not see each
other. A pair whose target was not demonstrably up is `unknown` rather than
unreachable, so a sleeping laptop is never reported as a firewall.

**The doctor report is tables, not prose.** Findings are grouped by kind with the
shared consequence stated once per group instead of once per row, and every
suggested command is collected under one deduplicated `Do this` block rather than
scattered through the text. The widest line went 129 columns to 78.

No upgrade coordination needed for any of this: the snapshot format is unchanged,
and `doctor` works against peers running 0.2.1. A peer too old for `peer list
--json` is reported as needing an upgrade rather than as broken.

## 0.2.1

**Agents are named by their tmux session, not by whatever process tmux found
running in the window.** The picker's `agent` column showed `Python`, `node` and
`zsh` for real agents — pi's own interpreter, labelled "agent".

tmux's `automatic-rename` is on by default, which makes a window name simply the
foreground command, and murmur preferred that name over the session name. So any
agent without a mu agent name or a pi `/name` was listed under a process name,
and `hacking/murmur` — the string you actually search for — was hidden. A window
name is now recorded only when someone chose it, which means a window you renamed
yourself still wins, as does mu's own naming.

A row also no longer prints one string twice: the name and the stream column both
fell back to the session name, so an unnamed agent read `hacking/murmur
hacking/murmur` and spent thirteen columns saying nothing new.

Upgrading does not retroactively fix agents that are already running. The name is
recorded by the pane's own owner, so each agent's row is corrected when its pi
process next starts. A pi `/reload` is not enough — it re-runs the extension
inside the same process, which has the old code cached.

## 0.2.0

**murmur now stores current state instead of an event log, and every node
publishes one complete snapshot of it.** This is a rewrite of the model, and it
is not compatible with 0.1.4 or anything before it. Upgrade every node together.

The old design appended events and folded them into a state per agent at read
time. It was the right shape for a tool that needed history, and murmur never
did: nothing replays events, the picker's preview is a live `capture-pane`, and
the only question anyone asks is "what is happening right now". The fold paid
for that flexibility in bugs, and they were not small ones.

What replaces it is three independent facts, each with exactly one writer:

- **activity** -- is a process working in this pane. Written only by that
  process.
- **attention** -- does someone need to look at this pane: `done`, `blocked` or
  `crashed`. Written by the owner, by an external notifier, or by local
  reconciliation, and addressed by pane rather than by agent.
- **freshness** -- how recently we reached the node that reported. Known only by
  the reader.

They are never collapsed into one value, and that is the fix for the worst bug
this project has had. `murmur notify` followed by a tmux focus hook used to
replace a running agent's state with `blocked` and then null its name, workstream
and driver -- on three live panes, with all three processes running. It happened
because everything was one enum in one table, so an attention writer could
overwrite an agent's state simply by writing the row it was allowed to write.
Attention now lives in its own table with no column an agent field could go in.
It is not that murmur checks; it is that there is nothing to check.

**A second agent in one pane is refused by the database, not by an environment
variable.** A pane holds at most one instrumented agent, enforced by a `UNIQUE`
constraint plus one liveness probe. A nested pi -- a subagent, or `pi` typed by
hand inside an agent's pane -- registers no handlers, writes nothing and paints
no badge. The previous mechanism passed a marker through the environment, which a
process launched in an unusual way could drop.

**Focus can no longer damage an agent.** `murmur clear` is one delete against the
attention table. The whitelist of clearable states, the "is this agent still
working" lookup and the metadata copy-forward are all gone, along with the
possibility of getting any of them wrong.

**A peer's whole state is replaced in one write, or not at all.** `murmur export`
takes no options and prints one JSON document describing every pane on that node.
A collect is one ssh round trip per peer, and the answer either replaces that
peer's cache entirely or leaves it untouched. Watermarks, epochs, `--since`, the
refetch-from-zero path and the wipe-detection machinery are all deleted -- none
of them are needed once a document is complete, because absence from it means
absence. A wiped node is no longer invisible to its peers for the same reason,
with nothing added to detect the wipe.

**A snapshot that does not validate is rejected before it is stored**, and the
peer is reported as reachable-but-broken with the reason on it, rather than
silently stale. That includes a version mismatch: fields are no longer carried
through unrecognised, because a reader that guesses about state a human acts on
is worse than one that says it cannot read the answer. `murmur peer list` shows
each peer's version so a bad pairing is visible before you debug it.

**A jump that fails changes nothing.** Pressing enter on a pane that has gone
away reports it and leaves every row alone. Only the node that owns a pane
retires it, on its next reconciliation. The picker's delete key is gone with the
per-agent replica rows it evicted, and its history preview is gone with the
history.

Breaking changes, in the order you will hit them:

- **`state.db` replaces `events.db`.** The old file is not migrated and is
  deleted on first open. Peer names and targets survive; nothing else does.
- **`murmur export --since N` is gone.** The command takes no options.
- **`murmur status --json` has a new shape:** `{counts, orchestrated_counts,
  panes, peers}`, where `counts` is keyed by the word a surface paints
  (`crashed`, `blocked`, `done`, `running`, `idle`) and `panes` is a list of
  panes rather than agents. `murmur status` without `--json` is unchanged.
- **Old and new nodes cannot federate.** An older peer serves the event format,
  which this version rejects as an invalid document. It shows up as broken, with
  a message saying so.
- **The SDK surface changed with the model.** The store's log methods, the fold
  module and the wire envelope types are gone; `Store`, `Snapshot`, `PaneView`
  and the pure `parseSnapshot` / `paneViews` / `renderState` replace them.

What this costs, stated so it is design rather than surprise: there is no history
of any kind, no incremental sync (each collect transfers a whole snapshot, which
is bounded by live pane count), no nested agents, and no inference about whether
a remote process is alive -- a remote pane's activity is whatever its own node
last said, and a stale node keeps its last-known values beside a warning.
ARCHITECTURE.md lists all eight accepted limitations.

Tests went 134 to 239 across 28 files, and they changed character with the model:
the ones that matter now assert what is *impossible* -- a notifier cannot touch
an agent row, a focus hook cannot change activity, no read path carries a pid --
several of them structurally, over the whole returned object graph rather than by
reading a type. Every new test was verified by breaking the code it covers. Test
processes are also now guaranteed not to touch the developer's own state, which
is not hypothetical: writing the contract for this rewrite corrupted the author's
live state three separate times, through the very bug being fixed.

## 0.1.4

A review pass over the peer-collection code, and the bugs it found.

Collection is driven by tmux re-running `murmur status` on a tick, and the peer
loop was serial: every peer paid the ssh timeout of every peer ahead of it, so
three sleeping laptops froze the status bar for thirty seconds. Peers are now
fetched concurrently, with a bound on the whole collect rather than only on each
peer.

Fixed, each with a symptom you could have hit:

- **A large peer could never sync.** The ssh export ran into Node's default
  1 MiB output limit, about 2,600 events. Past that the collect failed, and it
  failed permanently: the watermark only advances on success, so every retry
  re-requested the same oversized range. A reachable peer sat stale forever.
- **Jumping to an agent claimed success even when it failed.** A failed
  new-window, ssh attach, or select-window all reported success, so the picker
  closed and nothing moved, with no message. Jump now reports the failure.
- **A recovered host could stay marked "no tmux".** The recovery check counted
  database inserts, which read zero on a retry after a partial write, so the
  host stayed marked dead until it happened to author a new event.
- **The pi extension leaked a database handle per failed write**, inside a
  process that can run for days.
- **ssh timeouts are sized to the status-bar tick** and deliberately
  aggressive. A slow node is now rejected rather than allowed to hold up the
  HUD; it shows stale until the next tick.
- **Retention ran only when peers were configured.** A single-machine node
  never pruned, so its event log grew without bound.

Internal, no behaviour change: one shared ssh option list instead of three
hand-rolled copies, `clear`'s queries moved behind `Store`, and `STALENESS_MS`
states its value instead of deriving it from a collect interval nothing
enforced.

Tests went 83 to 103. Four existing tests could not fail and were rewritten;
every new test was verified by breaking the code it covers.

## 0.1.3

Both fixes are about the peer columns being unreadable.

- `peer list` printed tab-separated fields with no header. Now a header and
  aligned columns.
- `murmur pick` showed the node's self-reported hostname, which can be a
  container id -- a string that appears nowhere else and cannot be typed at
  `peer remove`. It now shows the peer name you configured.

## 0.1.2

- **The picker had a doubled border inside a tmux popup.** `display-popup` draws
  its own, so fzf's sat one character inside it. The popup is the normal way to
  run the picker, so this was the common case.
- **Documented the focus-clear hooks**, which have to be wired by hand per node.
  Without them a finished agent stays marked `done` forever and the picker fills
  with rows that need nothing.

## 0.1.1

- A stale badge is now reconciled, and a shell pane no longer clears the badge
  of the agent pane next to it.
- Agents are searchable by tmux session, and typing matches substrings rather
  than scattered characters.
- The delete key drops a stuck row from the picker.
- `--version` reads the manifest instead of a hardcoded string.
- Only `$TMUX_PANE` decides whether we are inside tmux.

## 0.1.0

First release. Agent state across every machine you work on, in one view.
