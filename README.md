# murmur

**A tmux HUD for every coding agent you have running, on every machine.**

murmur is two layers. Underneath is a small state protocol: each machine
reads what its own agents report to its multiplexer (OSC 7501, kept by vtmux or
Rex), and peers pull each other's complete snapshots over ssh. On top are tmux HUDs that read the merged list: a status
bar segment, a dashboard, and a side panel. The fzf picker lives in
muster's agents view (`PREFIX a`), which
reads `murmur status --json` and jumps with `murmur jump`.

![murmur dash — cards on the left, pane glance on the right](docs/dash.png)

One agent is blocked waiting on you. Which machine is it on? murmur answers
that and jumps you there. From the dashboard you can also prompt or stop the
agent over ssh without leaving it.

## Surfaces

| Command | Job |
| --- | --- |
| `murmur status` | Attention-state rollups plus the total crew count for a tmux status bar |
| `murmur jump <target>` | Jump to the agent a `status --json` pane's `jump_target` names; what an external picker calls after selection |
| `murmur prompt <target> [text]` / `murmur stop <target>` | Prompt or interrupt the agent a `jump_target` names; `stop` confirms the pane left working |
| `murmur dash` | Full-screen dashboard: watch, prompt, and stop local or remote agents |
| `murmur sidepanel` | Compact agent list in a full-height pane beside the current tmux window |
| `murmur rex-feed` | The status pill's agents as terminal program status (OSC 7501), for Rex; reports every pane to Rex.app (`--exclude-rex` bridges only tmux-hosted ones), see [setup](docs/setup.md#rex) |

They all read the same list. Local jump is a window switch; remote jump opens
over ssh (or your `--jump-command`). Orchestrated (`crew`) agents stay hidden
from state rollups unless they are `blocked`, `error` or `crashed`, because their
supervisor consumes anything else. `murmur status` also emits their total as a
separate `crew` record, including those urgent agents.

For scripts and other pickers, `murmur status --json` prints every pane in
urgency order with derived `render_state`, `label`, `visible` and `jump_target`
fields, plus each program's OSC 7577 `resume_command` and `resume_cwd`, and `--cached` reads the store without ever reaching a peer (pair it
with a detached `murmur collect --quiet --floored`). Hand a pane's
`jump_target` to `murmur jump`, `murmur prompt` or `murmur stop`; `murmur stop
--json` reports whether the agent actually stopped (`ok`, `via`, `stopped`,
`state`, `reason`; exit 0 only when it did). The stable fields are listed in
[ARCHITECTURE.md](ARCHITECTURE.md#contract).

murmur can also notify you: an executable `~/.config/murmur/on-attention` runs
once per new `done`, `blocked`, `error` or `crashed`, on any node. See
[notifications](docs/setup.md#notifications).

`murmur dash` wants a [Nerd Font](https://www.nerdfonts.com/) and a Catppuccin
Mocha terminal. Press `?` for its shortcut panel. `/` filters cards by agent,
workstream, session, host, or state; `c` toggles compact one-line rows. Press
`i` to compose a prompt for the selected local or remote agent; opening it
dismisses a crash murmur recorded for the pane. In input mode,
enter sends, `ctrl-e` stops the agent, and escape returns to the dashboard.
`s` **node** sort is local cards first, then remotes A–Z.

`murmur sidepanel` shows the same local and remote agents, with the dashboard's
saved sort and visibility preferences. Press `?` for all keys. Press `a` to
toggle crew agents and `c` to toggle compact one-line rows. Both settings are
shared with the dashboard. Press `j` or `k` to move, `g` or `G` to jump to an
edge, and enter to jump to the selected agent. Click selects, double-click jumps, and
the wheel moves the selection. A successful jump closes the
panel; a failed jump leaves it open and shows the error. Press `q` or `Ctrl-C`
to close it. See [side panel setup](docs/setup.md#side-panel).

## How it compares

murmur now overlaps with [herdr](https://github.com/herdrdev/herdr) and
[workmux](https://github.com/raine/workmux) on the HUD side: all three show
agent state in a sidebar or dashboard. The difference is where the state comes
from and what each tool owns.

| | murmur | herdr | workmux | [mu](https://github.com/mu-crew/mu) |
| --- | --- | --- | --- | --- |
| Primary job | Agent-state HUD over tmux and Rex | Terminal runtime for agents | Git worktree + tmux window workflow | Task DAG control plane for an agent crew |
| Owns the terminals | No; reads your tmux and Rex | Yes; its server owns the panes | No; drives tmux (or zellij, kitty, WezTerm) | No; spawns agents into tmux or Rex panes |
| Across machines | Yes; peers exchange state snapshots over ssh | One host at a time; attach remotely with `herdr --remote` | One host | One orchestrator; remote agents run over ssh commands |
| Git worktrees | No | Yes (`herdr worktree`) | Yes, its core feature | Per-agent VCS workspaces |
| Places work | No | Agents drive panes through its CLI and socket API | Delegates tasks to worktree agents | Yes; typed task DAG with claims |
| Agent HUD | Status segment, dashboard, side panel (picker via muster) | Built-in agent sidebar | Dashboard, sidebar, window-name status | Crew and task dashboard |

They combine. murmur sees any agent that reports OSC 7501 in a vtmux pane or a
Rex block (pi, Claude Code, Codex natively), including the panes workmux
creates and the agents mu spawns; mu marks its agents as crew with `@mu_agent`.

## Install

Needs [vtmux](https://github.com/martintrojer/vtmux) **>= 3.8-rc3** (or Rex)
and Node 22.14+. `fzf` is needed for the picker (muster, below) and for the
confirmation shown before a jump that may need a hardware-token tap.
Multi-machine: ssh access, murmur on each node.

**Vanilla tmux 3.8:** stock tmux drops OSC 7501 and OSC 7577, so murmur 3.x
sees no live state on local panes. It still lists `@mu_agent`-tagged crew panes,
untagged panes mu placed (read from the root process environment) and a
foreground `pi`, `claude` or `codex`, all as `idle` (`crashed` on a retained
nonzero exit). Remote peers
running vtmux or Rex still appear, and jumping works to remote tmux/vtmux panes
(remote Rex panes too, through `rex -S <rex_host>`, auto-resolved from `rex hosts` or set with `murmur peer add|set --rex-host <label>`). If you stay on stock tmux, use murmur 2.x,
which is maintained on the `release/2.x` branch (`npm i -g @mu-crew/murmur@2`).
It is the clean way out.

**Why vtmux.** OSC 7501 (program status) and OSC 7577 (program resume) are open
terminal protocols that vtmux and Rex implement and pi, Claude Code and Codex
speak natively (Cursor is bridged in about 100 lines). Using them deleted
about 20,000 lines of harness hooks, inboxes, process-chain walking, pi
extensions and per-pane, window and session tmux option publishing, and made
window, pane and session decorations instant, with focus clearing done by the
multiplexer.

On every node that runs agents:

```bash
npm install -g @mu-crew/murmur   # or: nix profile add github:mu-crew/murmur (also exposes overlays.default)
murmur init                      # this node's identity
```

and in `.tmux.conf` (vtmux >= 3.8-rc3; `vtmux-program-status` is required,
`vtmux-program-resume` is recommended and fills `resume_command`):

```tmux
set -s vtmux-program-status on
set -s vtmux-program-resume on
```

Nothing is installed into the harnesses: pi, Claude Code and Codex report
their own state over OSC 7501, and vtmux clears `done` and `error` when you
focus the pane. Upgrading from 2.x? See
[docs/setup.md](docs/setup.md#coming-from-murmur-2x).

The `PREFIX a` picker is [muster](https://github.com/mu-crew/muster), a separate
tool (`npm i -g @mu-crew/muster`, plus `run-shell "muster bind"` in
`tmux.conf` to bind the keys). `murmur pick` is gone.

A server plus pane id is the address (a tmux server and pane id, or a Rex block
id); without one there is nothing to jump to. Remote tmux agents need vtmux on
the remote too — the jump uses `ssh -t <host> env LC_CTYPE=C.UTF-8 tmux attach`
unless you override it. Remote Rex agents are reached through `rex -S
<rex_host>`, falling back to ssh. The `rex_host` is found for you in `rex hosts`
(the entry named like the peer or its target); `murmur peer set <name>
--rex-host <label>` overrides it. Jumping to a Rex pane shows its session in the
Rex.app running on this machine, and stops with a message when there is none;
see [setup](docs/setup.md#rex).

Jumps to agents on a named tmux server (`tmux -L` / `-S`) on a peer are addressed
by host, tmux server and pane (the `jump_target`), and a failure prints one
line. Jumps on the default server behave as before. Known limits:

- A hand-started `ssh` / `et` pane to a peer may be reused as the attachment
  even when it shows another pane.
- Wrappers from an older murmur (no route stamp) are not adopted or retired; a
  jump opens the next session name instead.
- A custom jump template that redirects the attach is trusted.
- Activity on another tmux client during the jump can change where it lands.

To avoid these, start peer connections through murmur (`PREFIX a`, which opens
muster's agents view, or `murmur jump`) rather than by hand, and keep the default jump template.

`PREFIX G` toggles the dash from anywhere. It switches to the running dash, or
opens one in a `murmur-dash` session. Pressed in the dash, it takes you back to
where you were. In a murmur-controlled remote session it leaves, so the local
client comes back on its own. See
[docs/setup.md](docs/setup.md#one-key-to-the-dash-and-back).

### Watch more than one machine

```bash
murmur peer add devbox
murmur doctor            # is peering mutual? is vtmux keeping OSC 7501?
# PREFIX a is muster's agents view (muster, formerly tsesh >= 1.0.0); murmur binds no picker
bind -N "toggle murmur dash" G run-shell -b "murmur dash --goto"
bind -N "agent side panel" C-m run-shell "murmur sidepanel"
```

Peering is one-way until both sides add each other. Hard ssh cases (second
factor / `BatchMode`, `MaxSessions 1`, Eternal Terminal): [SSH.md](SSH.md).

## What it is / is not

- **Is:** a state protocol plus tmux HUDs. State is reported from inside the
  agent and pulled peer-to-peer over ssh. No daemon. Current snapshot only; a
  peer answer is replaced whole, and absence means absence. Nothing murmur
  stores or sends is read out of a terminal; the one exception is cosmetic, and
  the dashboard labels it: for an agent that reports no model or context, the
  selected card falls back to summarising that pane's own output.
- **Is not:** a multiplexer or terminal runtime (herdr), a worktree manager
  (workmux), an orchestrator (mu places work), or a remote terminal.

## Docs

| Doc | For |
| --- | --- |
| [docs/setup.md](docs/setup.md) | vtmux options, crew tags, side panel, notifications, peers, doctor, Rex, jump |
| [SSH.md](SSH.md) | Auth, session caps, control masters |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Model, design choices, gaps |
| [docs/VOCABULARY.md](docs/VOCABULARY.md) | Protocol and identity terms |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Planned work not yet in a release |
| [AGENTS.md](AGENTS.md) | Repo gate for agents working on murmur |

[Release notes](CHANGELOG.md) · [Known gaps](ARCHITECTURE.md#known-gaps)

---

Part of [mu-crew](https://github.com/mu-crew). Written mostly by AI coding agents, with a human reviewing what ships, and built for running them.
