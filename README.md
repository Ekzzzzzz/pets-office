# 🐾 Pets Office

**English** · [Español](README.es.md) · [Português](README.pt-BR.md) · [中文](README.zh-CN.md) · [Italiano](README.it.md) · [日本語](README.ja.md)

A pixel-art office where your AI coding agents work as little pets.
Pets Office watches your **Claude Code** sessions (one or more accounts) and your **Codex CLI** and **Gemini CLI** sessions, and shows you who is working, who is thinking, who is waiting for you, who is done and who ran out of quota.

![The office with 30 agents in 6 projects (fake data)](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/escritorio.png)

![The holiday office in motion (fake data)](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/oficina-navidad.gif)

**Read-only, always.** It installs no hooks, changes none of your settings and never starts or stops an agent. It only reads the session files your agents already write.

## Features
- **One department per project.** Each one looks different and tells you its branch, how many pets are working, who is waiting for you and whether something failed.
- **Behaviors that mean something.** Smoke from the monitor is a failed command; flying papers are a streak of edits; empty mugs show how long the task has taken. Nothing is random (see [What the pets do](#what-the-pets-do)).
- **A real company floor:** the CEO's office (that's you, the penguin with the crown), a hallway with an elevator, a kitchen, a dining room and a lounge with ping-pong and a charging station that shows each account's quota.
- **Day and night by your local time.** The sun sets around 18:00 and the lamps and screens light up; the day comes back around 06:00.
- **Six languages:** English, Español, Português, 中文, Italiano and 日本語. Pick one in the page (it is remembered) or use `--lang`.
- **From your phone,** over Tailscale, with a key that changes every time it starts ([tutorial](#use-it-from-your-phone)).
- **Make it yours.** Pick each program's pet among 4 and dress it with 6 accessories. The holiday pack adds Santa hats, scarves, lights and a little tree. It is saved in your browser; if you pick nothing, the office looks as before.
- **Sound, off by default.** Soft chimes when a task starts, ends or fails. The button turns it on and the page remembers it; even then, nothing plays until you first touch the page in that visit.
- **Fast and light:** no runtime dependencies; each frame takes under 1 ms on a laptop with 30 agents.

## Requirements
- **Node.js 20** or newer (to build it from the source code: 20.19+ or 22.12+).
- Claude Code, Codex CLI and/or Gemini CLI used on the same computer (Pets Office reads `~/.claude`, `~/.codex` and `~/.gemini`).
- Optional, for your phone: [Tailscale](https://tailscale.com) on the computer and on the phone.

## Getting started
```bash
npx pets-office
```
Then open <http://127.0.0.1:4747>. By default it only answers on this computer.

## Install
```bash
npm install -g pets-office
pets-office --version   # 1.0.0
pets-office --help
```
<details><summary>From the source code</summary>

```bash
git clone https://github.com/Ekzzzzzz/pets-office.git
cd pets-office
npm install
npm run build        # once: builds dist/
npm pack             # creates pets-office-<version>.tgz
npm install -g ./pets-office-*.tgz
```
After cloning, run `npm run build` once: `npm install` does not build `dist/`. The package is built when it is packed (`prepack`), so installing it from npm runs no scripts.

`npm install -g github:Ekzzzzzz/pets-office` does not work with current npm versions: on a global install from git, npm does not install the package's build tools. Use the registry or the steps above.
</details>

### Options
| Option | What it does |
|---|---|
| `--port, -p <n>` | Port (4747; if busy, tries the next one) |
| `--host <ip>` | Listen **only** on that IP (for example your Tailscale IP), with a new key on every start |
| `--allowed-host <name>` | Also accept this machine name (for `tailscale serve` with HTTPS) |
| `--account <type:folder[:name]>` | Add an account, e.g. `--account "claude:~/.claude-b:Claude B"` (repeatable) |
| `--config <file>` | Accounts file (default `~/.config/pets-office/config.json`) |
| `--minutes <n>` | Show sessions active in the last n minutes (60) |
| `--lang <en\|es\|pt-BR\|zh-CN\|it\|ja>` | Language of the terminal and the default for the page |
| `--once` | Print the office snapshot as JSON and exit |

## Use it from your phone
The safe way is [Tailscale](https://tailscale.com): a private network between your devices. Pets Office never listens on `0.0.0.0`.

**1. Start it on your Tailscale IP**
```bash
pets-office --host "$(tailscale ip -4)"
```
The terminal prints a link with a **key** (`#llave=…`). Open it on your phone. Without the key the office shows no data (`401`), and the key changes every time Pets Office starts.

**2. (Recommended) Allow only your phone, only this port.** In the Tailscale admin console → *Access controls*, a rule like:
```json
{ "action": "accept", "src": ["your-phone"], "dst": ["your-computer:4747"] }
```
Tailscale's default policy lets every device reach every port, so this rule only locks things down once you remove or narrow that default rule.

**3. If the phone times out,** your computer may be blocking incoming connections ("Shields up"):
```bash
tailscale debug prefs | grep ShieldsUp
```
If it says `true`, turn it off with `sudo tailscale set --shields-up=false` and keep the rule from step 2 as your lock.

**4. Optional: HTTPS with `tailscale serve`.** Some phone browsers warn about plain `http://`. Tailscale can serve the office over HTTPS with a real certificate:
```bash
pets-office --allowed-host your-computer.your-tailnet.ts.net
tailscale serve --bg 4747
```
Open the `https://your-computer.your-tailnet.ts.net/#llave=…` link the terminal prints. `--host` keeps working as before.

<img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/celular-pantalla.png" alt="The office at 390 px" width="260"> <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/luz-noche-390.png" alt="The office at night, on a phone" width="260"> <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/celular-ficha.png" alt="A pet's card after tapping it" width="260">

## Accounts
It finds `~/.claude`, `~/.codex`, `~/.gemini` and `$CLAUDE_CONFIG_DIR` on its own. To add another account, use `--account` or `~/.config/pets-office/config.json`:
```json
{ "lang": "en", "cuentas": [ { "tipo": "claude", "carpeta": "~/.claude-b", "nombre": "Claude B", "mascota": "perro" } ] }
```
Pets (`mascota`): `gato` (kitty), `perro` (puppy), `pinguino` (penguin), `hamster`, `conejo` (bunny), `zorro` (fox), `oso` (bear), `panda`, `mapache` (raccoon), `buho` (owl), `pollito` (chick), `rana` (frog). In the page, **Make it yours** lets you pick among 4 for each program.

## How it knows what each agent is doing
| Program | Reads | States |
|---|---|---|
| Claude Code | `<folder>/projects/*/*.jsonl` and `…/<session>/subagents/` | working (using a tool), thinking, waiting for you (end of turn), done, out of quota (`rate_limit` error) |
| Codex CLI | `<folder>/sessions/YYYY/MM/DD/*.jsonl` | working (open command), thinking, done (`task_complete`), out of quota (`rate_limits`) |
| Gemini CLI | `<folder>/tmp/<project>/chats/session-*.jsonl` (and the older `.json`) | working (a tool call in progress), thinking, waiting for you (end of turn), done, out of quota (a 429 / `RESOURCE_EXHAUSTED` error; Gemini writes no quota %) |

## What the pets do
Every behavior comes from real session data, never from chance:

| | What you see | What it means |
|---|---|---|
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-herramienta-lee.png" width="150"> | **The monitor shows the work:** green terminal (command), colored code (editing), a page with a magnifier (reading), a globe (web), an org chart and a paper plane (delegating), an hourglass (waiting for a helper). | The tool in use right now (`Bash`, `Edit`, `Read`, `WebSearch`, `Task`… in Claude; `exec_command`, `apply_patch`… in Codex). |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-error.png" width="150"> | **Smoke from the monitor**, a red screen and a scratched head (`?!`). | The last tool failed (a command with a non-zero exit). It clears when the next one works. |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-racha.png" width="150"> | **Flying papers** and a `×N` counter. | 3 or more file edits in a row. |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-tazas.png" width="150"> | **Empty mugs on the desk**, one per half hour (up to 4); after 90 minutes, it yawns. | Time spent on the current task. |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-cupo.png" width="150"> | **A battery and a drop of sweat**; blinks red under 10 %. | Quota above 80 % (only Codex reports the %). |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-espera.png" width="150"> | **Raises a hand and jumps.** | Has been waiting for you for more than 3 minutes. |
| | **Sleeps at the desk, in grey, with Zzz.** | Out of quota; it wakes up with a stretch when the quota comes back. |
| | **A little flag on the monitor**, in the color of its branch. | The git branch (same color, same branch; `main` is grey). |

## Privacy
- Pets Office makes no network requests of its own and has no telemetry. Your sessions only leave this computer if you open it with `--host` or `--allowed-host`, and only for whoever has the key.
- It only **reads** files (`fs.openSync(…, 'r')`); it never writes to your agents' folders.
- By default it answers only on `127.0.0.1`, rejects foreign `Host` headers (protection against DNS rebinding) and refuses anything that comes through a proxy (forwarding headers, HTTP/1.0 or `Connection: close`). Opening it to a network always needs `--host` or `--allowed-host`, and a key. Without them there is no key, so never put it behind a proxy or a tunnel that way: Pets Office spots the usual proxies, but not every one (nor a plain TCP tunnel).
- **Hide paths and commands** is only for the screen (screenshots, sharing your screen): with it on, no part of the office shows a proper name. Projects, branches, agents and custom account names become aliases ("Project 1", "Agent 2"), unknown tools become "A tool" or "An MCP tool", unusual model names become `•••`, and commands, paths, requests and messages are hidden. It does not protect any data: the page still receives everything, and anyone with the key sees it all.
- The key is in the link the terminal prints, after the `#`: browsers never send that part, so it does not end up in proxy logs. The page keeps it for that address and port only, with no cookie (other services on the same machine would get a cookie too). Anyone who gets that link (or your terminal log) can open the office until you restart Pets Office.

## Development
```bash
npm install
npm run build    # once after cloning: builds dist/
npm test         # builds and runs the tests with fake sessions
npm run dev:web  # the page with live reload (with the server on port 4747)
node scripts/demo.mjs /tmp/fake-office && HOME=/tmp/fake-office node dist/cli.js   # a full office with fake data
node scripts/capturas.mjs --tmp <folder>    # screenshots, the holiday GIF and frame timing in docs/capturas (needs Chrome and ffmpeg)
```
Add `?hora=22:00` to the page URL to see the office at another time of day. To add another program (OpenCode…), see `src/server/adaptadores/tipo.ts`. Code comments are in Spanish; the rules for contributors (people or agents) are in [AGENTS.md](AGENTS.md).

## License
[MIT](LICENSE)
