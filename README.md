<p align="center">
  <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/logo.png" alt="" width="96" height="96">
</p>
<h1 align="center">Pets Office</h1>
<p align="center">A pixel-art office where your AI coding agents work as little pets.</p>
<p align="center">
  <a href="https://www.npmjs.com/package/pets-office"><img src="https://img.shields.io/npm/v/pets-office?label=npm&amp;color=cb3837" alt="npm"></a>
  <img src="https://img.shields.io/badge/license-MIT-64748b" alt="MIT">
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A520-417e38" alt="Node.js ≥ 20">
  <a href="#platforms"><img src="https://img.shields.io/badge/Linux%20tested-2765a4" alt="Linux tested"></a>
</p>
<p align="center">
  <a href="https://www.npmjs.com/package/pets-office">npm</a> · <a href="#screenshots">Screenshots</a> · <a href="#use-it-from-your-phone">Use it from your phone</a> · <a href="#languages">Languages</a>
</p>

Pets Office watches your **Claude Code** sessions (one or more accounts) and your **Codex CLI** and **Gemini CLI** sessions, and shows you who is working, who is thinking, who is waiting for you, who is done and who ran out of quota.

**Read-only, always.** It installs no hooks, changes none of your settings and never starts or stops an agent. It only reads the session files your agents already write.

## Meet the pets

![The 12 pets, each with a preview of the holiday hat and scarf.](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/mascotas.png)

## Platforms

| System | Local web app with Node.js 20+ | `autostart` |
| --- | --- | --- |
| **Linux** | Developed and tested on Fedora | Available with `systemd --user` |
| **macOS** | Should work · not tested yet | Reports that it’s unavailable and makes no changes |
| **Windows** | Should work · not tested yet | Reports that it’s unavailable and makes no changes |

Pets Office uses POSIX permissions (`0600`) for the saved key on Linux and macOS. On Windows, access depends on the filesystem permissions.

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
pets-office --version   # 1.2.0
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

<details>
<summary>Options</summary>

| Option | What it does |
|---|---|
| `phone` | Fixed link for your phone through `tailscale serve`, with no key: only your Tailscale login gets in ([below](#use-it-from-your-phone)) |
| `--owner <login>` | Phone mode: the Tailscale login that gets in (default: the owner of this computer) |
| `--public-port <n>` | Phone mode: the HTTPS port of `tailscale serve` (4747) |
| `--port, -p <n>` | Port (4747; if busy, tries the next one). In phone mode, 4748 and always that one |
| `--host <ip>` | Listen **only** on that IP (for example your Tailscale IP), with a fixed key |
| `--rotate` | Change the fixed key (`~/.config/pets-office/llave`): old links stop working |
| `--allowed-host <name>` | Also accept this machine name (for `tailscale serve` with HTTPS) |
| `--account <type:folder[:name]>` | Add an account, e.g. `--account "claude:~/.claude-b:Claude B"` (repeatable) |
| `--config <file>` | Accounts file (default `~/.config/pets-office/config.json`) |
| `--minutes <n>` | Show sessions active in the last n minutes (60) |
| `--lang <en\|es\|pt-BR\|zh-CN\|it\|ja>` | Language of the terminal and the default for the page |
| `--once` | Print the office snapshot as JSON and exit |

</details>

## Screenshots

![The office with 30 agents in 6 projects (fake data)](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/escritorio.png)

<details>
<summary>Holiday office in motion</summary>

![The holiday office in motion (fake data)](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/oficina-navidad.gif)

</details>

## Features
- **One department per project.** Each one looks different and tells you its branch, how many pets are working, who is waiting for you and whether something failed.
- **Behaviors that mean something.** Smoke from the monitor is a failed command; flying papers are a streak of edits; empty mugs show how long the task has taken. Nothing is random (see [What the pets do](#what-the-pets-do)).
- **A real company floor:** the CEO's office (that's you, the penguin with the crown), a hallway with an elevator, a kitchen, a dining room and a lounge with ping-pong and a charging station that shows each account's quota.
- **Day and night by your local time.** The sun sets around 18:00 and the lamps and screens light up; the day comes back around 06:00.
- **Six languages:** English, Español, Português, 中文, Italiano and 日本語. Pick one in the page (it is remembered) or use `--lang`.
- **From your phone,** over Tailscale: one fixed link with no key, a QR code in the terminal and an icon on your home screen ([tutorial](#use-it-from-your-phone)).
- **Customize.** Every account, and you as the CEO, can be any of the 12 pets, dressed with 13 accessories (the crown and the tiara are only for the CEO, whatever pet you pick), and each one can have the job title you write ("Reviewer", "My assistant"). The holiday pack adds Santa hats, scarves, lights and a little tree. It is saved in your browser; if you pick nothing, the office looks as before.
- **Sound, off by default.** Soft chimes when a task starts, ends or fails. The button turns it on and the page remembers it; even then, nothing plays until you first touch the page in that visit.
- **Fast and light:** no runtime dependencies; each frame takes under 1 ms on a laptop with 30 agents.

## Use it from your phone

The safe way is [Tailscale](https://tailscale.com): a private network between your devices. Pets Office never listens on `0.0.0.0`. The easy way: one fixed link, no key, an icon on your home screen.

<details>
<summary>Set up Tailscale, a fixed link and a home-screen icon</summary>

**1. Tailscale** on the computer and on the phone, with the same account. In the admin console → *DNS*, turn on **HTTPS Certificates** (`tailscale serve` needs it).

**2. Start the phone mode**
```bash
pets-office phone
```
It listens only on `127.0.0.1:4748`, reads this computer's name and owner from Tailscale (read-only) and prints your link, `https://your-computer.your-tailnet.ts.net:4747/`, with a code to scan in step 4. Only your Tailscale login gets in (`--owner` picks another one); anyone else gets `403`. The link carries no key, so it is the same after every restart.

**3. Once: publish it with `tailscale serve`.** The first time, the terminal shows this exact command. Pets Office never runs it for you:
```bash
tailscale serve --bg --https=4747 http://127.0.0.1:4748
tailscale serve status   # should show https://your-computer.your-tailnet.ts.net:4747 → http://127.0.0.1:4748
```
`--bg` keeps it after reboots; `tailscale serve --https=4747 off` removes it. ⚠️ Port 4747 with `--https` is less common than 443: check it with `tailscale serve status` and by opening the link. If it does not open, use `--https=443` and `pets-office phone --public-port 443` (your access rule then has to allow port 443). If something else already uses port 4747 on your Tailscale IP (an older `--host` office, for example), stop it first.

**4. Scan the QR code** with the iPhone camera, open the link, then Share → **Add to Home Screen**. The icon opens the office full screen, also after the computer restarts (while Pets Office is running).

**(Recommended) Allow only your phone, only this port.** In the Tailscale admin console → *Access controls*, a rule like:
```json
{ "action": "accept", "src": ["your-phone"], "dst": ["your-computer:4747"] }
```
Tailscale's default policy lets every device reach every port, so this rule only locks things down once you remove or narrow that default rule.

**If the phone times out,** your computer may be blocking incoming connections ("Shields up"):
```bash
tailscale debug prefs | grep ShieldsUp
```
If it says `true`, turn it off with `sudo tailscale set --shields-up=false` and keep the rule above as your lock.

<details><summary>Optional: start it on its own (systemd user service, Linux)</summary>

Off by default: nothing is installed or started until you ask. With Pets Office installed (`npm install -g pets-office`, not `npx`), one line turns it on and another turns it off again. `on` takes the same options as `phone` (like `--owner`); add `--dry-run` to see what it would do, and `autostart status` only looks. Linux only for now; macOS and Windows say so and change nothing.
```bash
pets-office autostart on    # turn it on: starts with your computer, every time you log in
pets-office autostart off   # turn it off and leave everything as it was
```
It starts when you log in.
</details>

**Without `serve`: `--host` and a fixed key**
```bash
pets-office --host "$(tailscale ip -4)"
```
The terminal prints a link with a **key** (`#llave=…`). Without the key the office shows no data (`401`). The key is fixed (saved in `~/.config/pets-office/llave`), so a Safari bookmark keeps working after restarts; `pets-office --rotate` changes it. For a home-screen icon use `phone`: the home-screen app does not share Safari's storage, so it would not have the key. `--allowed-host your-computer.your-tailnet.ts.net` with `tailscale serve --bg 4747` (a key behind HTTPS on port 443) keeps working as before.

</details>

<img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/celular-pantalla.png" alt="The office on a phone" width="240"> <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/luz-noche-390.png" alt="The office at night on a phone" width="240"> <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/celular-ficha.png" alt="A pet’s card after tapping it" width="240">

## Accounts
It finds `~/.claude`, `~/.codex`, `~/.gemini` and `$CLAUDE_CONFIG_DIR` on its own. To add another account, use `--account` or `~/.config/pets-office/config.json`:
```json
{ "lang": "en", "cuentas": [ { "tipo": "claude", "carpeta": "~/.claude-b", "nombre": "Claude B", "mascota": "perro" } ] }
```
Pets (`mascota`): `gato` (kitty), `perro` (puppy), `pinguino` (penguin), `hamster`, `conejo` (bunny), `zorro` (fox), `oso` (bear), `panda`, `mapache` (raccoon), `buho` (owl), `pollito` (chick), `rana` (frog). On the page, **Customize** opens **Pick your characters**, where each account and the CEO can be any of the 12 pets.

## How Pets Office reads sessions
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
- Pets Office makes no network requests of its own and has no telemetry. Your sessions only leave this computer if you open it with `pets-office phone` (only for your Tailscale login), `--host` or `--allowed-host` (only for whoever has the key).
- It only **reads** files (read-only `open`); it never writes to your agents' folders. When serving the office, the CLI writes only its own key in `~/.config/pets-office/llave` when needed. The explicit `autostart on/off` commands manage the app’s own systemd user unit. With `phone` it asks Tailscale two read-only questions (`tailscale status --json`, `tailscale serve status --json`) and never changes Tailscale.
- By default it answers only on `127.0.0.1`, rejects foreign `Host` headers (protection against DNS rebinding) and refuses anything that comes through a proxy (forwarding headers, HTTP/1.0 or `Connection: close`). Opening it to a network always needs `phone`, `--host` or `--allowed-host`. Without them there is no key, so never put it behind a proxy or a tunnel that way: Pets Office spots the usual proxies, but not every one (nor a plain TCP tunnel).
- In phone mode it trusts the `Tailscale-User-Login` header that `tailscale serve` adds (and removes if a browser sends it), only on `127.0.0.1` and only for your login: everything else gets `403`. On Linux it also checks that the connection was opened by `tailscaled` (root) or by you, so another user of this computer cannot send that header; on macOS and Windows it cannot check that, so there use phone mode only on a computer nobody else logs into. With `--host`, Tailscale headers open nothing.
- **Hide paths and commands** is only for the screen (screenshots, sharing your screen): with it on, no part of the office shows a proper name. Projects, branches, agents and custom account names become aliases ("Project 1", "Agent 2"), unknown tools become "A tool" or "An MCP tool", unusual model names become `•••`, and commands, paths, requests and messages are hidden. It does not protect any data: the page still receives everything, and anyone with the key sees it all.
- The key is in the link the terminal prints, after the `#`: browsers never send that part, so it does not end up in proxy logs. The page keeps it for that address and port only, with no cookie (other services on the same machine would get a cookie too). The key is fixed: anyone who gets that link (or your terminal log) and can reach the port can open the office until you run `pets-office --rotate`.

## Development
```bash
npm install
npm run build    # once after cloning: builds dist/
npm test         # builds and runs the tests with fake sessions
npm run dev:web  # the page with live reload (with the server on port 4747)
node scripts/demo.mjs /tmp/fake-office && HOME=/tmp/fake-office node dist/cli.js   # a full office with fake data
node scripts/capturas.mjs --tmp <folder>    # screenshots, the holiday GIF and frame timing in docs/capturas (needs Chrome and ffmpeg)
```

`node scripts/capturas-mascotas.mjs` — generate the pet gallery and logo (requires ImageMagick 7 with SVG support and a sans-serif font).

Add `?hora=22:00` to the page URL to see the office at another time of day. To add another program (OpenCode…), see `src/server/adaptadores/tipo.ts`. Code comments are in Spanish; the rules for contributors (people or agents) are in [AGENTS.md](AGENTS.md).

## Languages

**English** · [Español](https://github.com/Ekzzzzzz/pets-office/blob/main/README.es.md) · [Português](https://github.com/Ekzzzzzz/pets-office/blob/main/README.pt-BR.md) · [中文](https://github.com/Ekzzzzzz/pets-office/blob/main/README.zh-CN.md) · [Italiano](https://github.com/Ekzzzzzz/pets-office/blob/main/README.it.md) · [日本語](https://github.com/Ekzzzzzz/pets-office/blob/main/README.ja.md)

## License
[MIT](LICENSE)
