<p align="center">
  <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/logo.png" alt="" width="96" height="96">
</p>
<h1 align="center">Pets Office</h1>
<p align="center">一个像素风办公室，你的 AI 编程智能体在里面化身小宠物工作。</p>
<p align="center">
  <a href="https://www.npmjs.com/package/pets-office"><img src="https://img.shields.io/npm/v/pets-office?label=npm&amp;color=cb3837" alt="npm"></a>
  <img src="https://img.shields.io/badge/license-MIT-64748b" alt="MIT">
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A520-417e38" alt="Node.js ≥ 20">
  <a href="#支持平台"><img src="https://img.shields.io/badge/Linux%20%E5%B7%B2%E6%B5%8B%E8%AF%95-2765a4" alt="Linux 已测试"></a>
</p>
<p align="center">
  <a href="https://www.npmjs.com/package/pets-office">npm</a> · <a href="#截图">截图</a> · <a href="#在手机上使用">在手机上使用</a> · <a href="#语言">语言</a>
</p>

Pets Office 会查看你的 **Claude Code**（一个或多个账号）、**Codex CLI** 和 **Gemini CLI** 会话，告诉你谁在工作、谁在思考、谁在等你、谁已完成、谁的额度用完了。

**只看，不碰。** 不安装 hook，不改你的设置，也从不启动或停止智能体。它只读取智能体本来就会写的会话文件。

## 认识这些宠物

![12 种宠物，每种都展示了戴上圣诞帽和围巾的样子。](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/mascotas.png)

## 支持平台

| 系统 | 使用 Node.js 20+ 的本地 Web 应用 | `autostart` |
| --- | --- | --- |
| **Linux** | 在 Fedora 上开发和测试 | 通过 `systemd --user` 启用 |
| **macOS** | 应该能运行，尚未测试 | 提示此功能不可用，不会更改任何设置 |
| **Windows** | 应该能运行，尚未测试 | 提示此功能不可用，不会更改任何设置 |

在 Linux 和 macOS 上，Pets Office 会对保存的密钥设置 POSIX 权限（`0600`）。在 Windows 上，访问取决于文件系统的权限。

## 环境要求
- **Node.js 20** 或更新版本（从源码构建需要 20.19+ 或 22.12+）。
- 同一台电脑上使用 Claude Code、Codex CLI 或 Gemini CLI（Pets Office 读取 `~/.claude`、`~/.codex` 和 `~/.gemini`）。
- 可选（手机访问）：电脑和手机都装有 [Tailscale](https://tailscale.com)。

## 快速开始
```bash
npx pets-office
```
然后打开 <http://127.0.0.1:4747>。默认只在本机响应。

## 安装
```bash
npm install -g pets-office
pets-office --version   # 1.2.0
pets-office --help
```
<details><summary>从源码安装</summary>

```bash
git clone https://github.com/Ekzzzzzz/pets-office.git
cd pets-office
npm install
npm run build
npm pack
npm install -g ./pets-office-*.tgz
```
克隆之后，请运行一次 `npm run build`：`npm install` 不会生成 `dist/`。包在打包时构建（`prepack`），所以从 npm 安装时不会运行任何脚本。

`npm install -g github:Ekzzzzzz/pets-office` 在当前 npm 版本下无法使用：从 git 全局安装时，npm 不会安装包的构建工具。请使用 npm 仓库或上面的步骤。
</details>

<details>
<summary>选项</summary>

| 选项 | 作用 |
|---|---|
| `phone` | 通过 `tailscale serve` 给手机一个固定链接，无需密钥：只有你的 Tailscale 登录账号能进入（[见下文](#在手机上使用)） |
| `--owner <login>` | 手机模式：允许进入的 Tailscale 登录账号（默认：这台电脑的所有者） |
| `--public-port <n>` | 手机模式：`tailscale serve` 的 HTTPS 端口（4747） |
| `--port, -p <n>` | 端口（4747；被占用时尝试下一个）。手机模式下为 4748，且只用这一个 |
| `--host <ip>` | **只**在该 IP（例如 Tailscale 的 IP）上监听，使用固定密钥 |
| `--rotate` | 更换固定密钥（`~/.config/pets-office/llave`）：旧链接随即失效 |
| `--allowed-host <name>` | 同时接受这个机器名（用于带 HTTPS 的 `tailscale serve`） |
| `--account <type:folder[:name]>` | 添加账号，例如 `--account "claude:~/.claude-b:Claude B"`（可重复） |
| `--config <file>` | 账号配置文件（默认 `~/.config/pets-office/config.json`） |
| `--minutes <n>` | 显示最近 n 分钟内有活动的会话（60） |
| `--lang <en\|es\|pt-BR\|zh-CN\|it\|ja>` | 终端语言，也是页面的默认语言 |
| `--once` | 以 JSON 打印办公室快照后退出 |

</details>

## 截图

![30 个智能体、6 个项目的办公室（假数据）](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/escritorio.png)

<details>
<summary>圣诞装扮的办公室动图</summary>

![圣诞装扮的办公室在运转（假数据）](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/oficina-navidad.gif)

</details>

## 功能
- **每个项目一个部门。** 每个部门外观不同，显示分支、几个在工作、谁在等你、有没有出错。
- **有意义的动作。** 显示器冒烟表示命令失败；纸张乱飞表示连续编辑；桌上的空杯子表示任务进行了多久。没有一样是随机的。
- **像真正的公司：** CEO 办公室（就是你，戴王冠的企鹅）、带电梯的走廊、厨房、餐厅，以及有乒乓球桌和显示各账号额度的充电站的休息室。
- **按本地时间昼夜变化。** 18:00 左右日落，台灯和屏幕亮起；06:00 左右天亮。
- **六种语言：** English、Español、Português、中文、Italiano、日本語。可在页面中选择（会被记住），或使用 `--lang`。
- **手机也能看，** 通过 Tailscale：一个固定链接，无需密钥，终端里显示 QR 码，还能添加到主屏幕（[教程](#在手机上使用)）。
- **自定义：** 每个账号和作为 CEO 的你都可以从 12 只宠物中任选一只，再配上 13 种配饰（皇冠和小皇冠只属于 CEO，不管 CEO 选哪只宠物），每个角色还可以写上你想要的职位（“审查员”“我的助手”）。圣诞套装有圣诞帽、围巾、小彩灯和一棵小树。选择保存在你的浏览器里；什么都不选，办公室和以前一样。
- **声音，打开时是关闭的：** 任务开始、结束或失败时有轻柔的提示音。点按钮开启，页面会记住；即便如此，本次访问中在你点按页面之前不会发出任何声音。
- **快速轻量：** 运行时零依赖；30 个智能体时，笔记本上每帧不到 1 毫秒。

## 在手机上使用

安全的做法是 [Tailscale](https://tailscale.com)：你的设备之间的私有网络。Pets Office 从不监听 `0.0.0.0`。简单的做法：一个固定链接，无需密钥，主屏幕上一个图标。

<details>
<summary>设置 Tailscale、固定链接和主屏幕图标</summary>

**1. Tailscale**：电脑和手机都要安装，并登录同一个账号。在 Tailscale 管理后台 → *DNS* 中开启 **HTTPS Certificates**（`tailscale serve` 需要它）。

**2. 启动手机模式**
```bash
pets-office phone
```
它只监听 `127.0.0.1:4748`，从 Tailscale 读取这台电脑的名称和所有者（只读），并打印你的链接 `https://your-computer.your-tailnet.ts.net:4747/`，附带一个第 4 步要扫描的码。只有你的 Tailscale 登录账号能进入（用 `--owner` 指定别的账号）；其他人都会收到 `403`。链接里不带密钥，所以每次重启后都不变。

**3. 只需一次：用 `tailscale serve` 发布。** 第一次运行时，终端会显示这条完全相同的命令。Pets Office 从不替你执行它：
```bash
tailscale serve --bg --https=4747 http://127.0.0.1:4748
tailscale serve status   # 应显示 https://your-computer.your-tailnet.ts.net:4747 → http://127.0.0.1:4748
```
`--bg` 让它在重启后依然有效；`tailscale serve --https=4747 off` 可将其移除。⚠️ 配合 `--https` 使用 4747 端口不如 443 常见：请用 `tailscale serve status` 并实际打开链接来确认。如果打不开，改用 `--https=443` 和 `pets-office phone --public-port 443`（这时你的访问规则需要放行 443 端口）。如果你的 Tailscale IP 上的 4747 端口已被别的程序占用（例如旧的 `--host` 办公室），请先把它停掉。

**4. 扫描 QR 码**：用 iPhone 相机扫码，打开链接，然后点 分享 → **添加到主屏幕**。图标会全屏打开办公室，电脑重启后也一样（只要 Pets Office 在运行）。

**（推荐）只允许你的手机访问这个端口。** 在 Tailscale 管理后台 → *Access controls* 中添加类似规则：
```json
{ "action": "accept", "src": ["your-phone"], "dst": ["your-computer:4747"] }
```
Tailscale 的默认策略允许所有设备访问所有端口：只有删除或收窄这条默认规则后，上面的规则才真正起到限制作用。

**如果手机一直加载超时，** 你的电脑可能在拦截传入连接（"Shields up"）：
```bash
tailscale debug prefs | grep ShieldsUp
```
如果显示 `true`，用 `sudo tailscale set --shields-up=false` 关闭，并把上面的规则当作门锁。

<details><summary>可选：让它自动启动（systemd 用户服务，Linux）</summary>

默认关闭：在你主动要求之前，不会安装或启动任何东西。装好 Pets Office 后（用 `npm install -g pets-office`，而不是 `npx`），一行命令开启，另一行命令再关闭。`on` 接受与 `phone` 相同的选项（比如 `--owner`）；加上 `--dry-run` 可以先看它会做什么，`autostart status` 只查看。目前仅支持 Linux；在 macOS 和 Windows 上它会说明不支持，并且不会改动任何东西。
```bash
pets-office autostart on    # 开启：随电脑启动，每次登录时运行
pets-office autostart off   # 关闭，并恢复原样
```
登录时它就会启动。
</details>

**不用 `serve`：`--host` 加固定密钥**
```bash
pets-office --host "$(tailscale ip -4)"
```
终端会打印一个带 **密钥**（`#llave=…`）的链接。没有密钥，办公室不会显示任何数据（`401`）。密钥是固定的（保存在 `~/.config/pets-office/llave`），所以 Safari 书签在重启后仍然有效；`pets-office --rotate` 可以更换它。想要主屏幕图标请用 `phone`：主屏幕应用不与 Safari 共享存储，所以拿不到密钥。`--allowed-host your-computer.your-tailnet.ts.net` 配合 `tailscale serve --bg 4747`（443 端口上 HTTPS 后面的密钥）照常可用。

</details>

<img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/celular-pantalla.png" alt="手机上的办公室" width="240"> <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/luz-noche-390.png" alt="手机上的夜间办公室" width="240"> <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/celular-ficha.png" alt="点按宠物后显示的详情卡片" width="240">

## 账号
会自动找到 `~/.claude`、`~/.codex`、`~/.gemini` 和 `$CLAUDE_CONFIG_DIR`。要添加其他账号，使用 `--account` 或 `~/.config/pets-office/config.json`：
```json
{ "lang": "zh-CN", "cuentas": [ { "tipo": "claude", "carpeta": "~/.claude-b", "nombre": "Claude B", "mascota": "perro" } ] }
```
宠物（`mascota`）：`gato`（猫）、`perro`（狗）、`pinguino`（企鹅）、`hamster`（仓鼠）、`conejo`（兔）、`zorro`（狐狸）、`oso`（熊）、`panda`（熊猫）、`mapache`（浣熊）、`buho`（猫头鹰）、`pollito`（小鸡）、`rana`（青蛙）。在页面上，点击「自定义」打开「选择你的角色」面板，每个账号和 CEO 都可以从 12 只宠物中任选一只。

## Pets Office 如何读取会话

| 程序 | 读取内容 | 状态 |
| --- | --- | --- |
| Claude Code | `<folder>/projects/*/*.jsonl`, `…/<session>/subagents/` | 工作中（使用工具）、思考中、等待你的回复（回合结束）、已完成、额度用尽（`rate_limit` 错误） |
| Codex CLI | `<folder>/sessions/YYYY/MM/DD/*.jsonl` | 工作中（命令正在运行）、思考中、已完成（`task_complete`）、额度用尽（`rate_limits`） |
| Gemini CLI | `<folder>/tmp/<project>/chats/session-*.jsonl` (以及旧版 `.json`) | 工作中（正在调用工具）、思考中、等待你的回复（回合结束）、已完成、额度用尽（429 或 `RESOURCE_EXHAUSTED` 错误；Gemini 不提供额度百分比） |

## 宠物的动作代表什么
每个动作都来自真实的会话数据，绝不随机：

| | 你看到的 | 含义 |
|---|---|---|
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-herramienta-lee.png" width="150"> | **显示器展示正在做的事：** 绿色终端（命令）、彩色代码（编辑）、带放大镜的页面（阅读）、地球（上网）、组织图和纸飞机（交给助手）、沙漏（等助手）。 | 当前使用的工具（Claude 的 `Bash`、`Edit`、`Read`、`WebSearch`、`Task`…；Codex 的 `exec_command`、`apply_patch`…）。 |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-error.png" width="150"> | **显示器冒烟**、屏幕变红、挠头（`?!`）。 | 上一个工具失败了（命令以非零状态退出）。下一个成功后消失。 |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-racha.png" width="150"> | **纸张乱飞**，并有 `×N` 计数。 | 连续 3 次或以上编辑文件。 |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-tazas.png" width="150"> | **桌上的空杯子**，每半小时一个（最多 4 个）；超过 90 分钟会打哈欠。 | 当前任务已进行的时间。 |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-cupo.png" width="150"> | **电池和一滴汗**；低于 10 % 时闪红。 | 额度超过 80 %（目前只有 Codex 提供百分比）。 |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-espera.png" width="150"> | **举手跳起来。** | 已经等你超过 3 分钟。 |
|  | **灰色、趴在桌上睡觉，冒出 Zzz。** | 额度用完；额度恢复时伸个懒腰醒来。 |
|  | **显示器上的小旗子**，颜色对应分支。 | git 分支（同色即同一分支；`main` 为灰色）。 |

## 隐私
- Pets Office 不会自行发起网络请求，也没有遥测。只有用 `pets-office phone`（只给你的 Tailscale 登录账号）、`--host` 或 `--allowed-host`（只给持有密钥的人）打开时，你的会话数据才会离开这台电脑。
- 只 **读取** 文件（只读的 `open`），从不写入智能体的文件夹。运行办公室服务时，CLI 只写入自己的密钥，位于 `~/.config/pets-office/llave`。手动执行 `autostart on/off` 命令时，会管理此应用的 systemd 用户单元。使用 `phone` 时，它向 Tailscale 发出两个只读查询（`tailscale status --json`、`tailscale serve status --json`），从不修改 Tailscale。
- 默认只在 `127.0.0.1` 响应，拒绝陌生的 `Host` 头（防 DNS 重绑定），并拒绝经过代理的请求（带转发头、使用 HTTP/1.0 或 `Connection: close`）。对网络开放必须使用 `phone`、`--host` 或 `--allowed-host`。不加这些选项就没有密钥，所以千万不要这样把它放在代理或隧道后面（Pets Office 能识别常见的代理，但不是全部，也识别不了普通的 TCP 隧道）。
- 在手机模式下，它信任 `tailscale serve` 添加的 `Tailscale-User-Login` 头（如果浏览器自己发送这个头，`tailscale serve` 会把它去掉），只在 `127.0.0.1` 上、只针对你的登录账号：其他一律收到 `403`。在 Linux 上，它还会检查连接是由 `tailscaled`（root）或你本人发起的，因此这台电脑上的其他用户无法发送这个头；在 macOS 和 Windows 上无法检查这一点，所以在那里只在没有其他人登录的电脑上使用手机模式。使用 `--host` 时，Tailscale 的头不会放行任何请求。
- **隐藏路径和命令** 只针对屏幕（截图、共享屏幕）：开启后，办公室的任何地方都不会显示专有名称。项目、分支、智能体和自定义名称的账号会换成别名（"项目 1"、"代理 2"），未知的工具显示为"某个工具"或"某个 MCP 工具"，不常见的模型名显示为 `•••`，命令、路径、请求和消息都会被隐藏。它不保护任何数据：页面照样收到全部内容，持有密钥的人能看到一切。
- 密钥在终端打印的链接里，位于 `#` 之后：浏览器从不发送这一部分，所以它不会留在代理的日志里。页面只为这个地址和端口保存密钥，不用 cookie（cookie 也会被发给同一台电脑上的其他服务）。密钥是固定的：拿到这个链接（或你的终端日志）并能访问该端口的人，在你运行 `pets-office --rotate` 之前都能打开办公室。

## 开发
```bash
npm install
npm run build
npm test
npm run dev:web
node scripts/demo.mjs /tmp/fake-office && HOME=/tmp/fake-office node dist/cli.js
node scripts/capturas.mjs --tmp <folder>
```

`node scripts/capturas-mascotas.mjs` — 生成宠物图鉴和标志（需要支持 SVG 的 ImageMagick 7 和无衬线字体）.

在页面地址后加 `?hora=22:00` 可以查看其他时间的办公室。要支持其他程序，请看 `src/server/adaptadores/tipo.ts`。贡献规则见 [AGENTS.md](AGENTS.md)。

## 语言

[English](https://github.com/Ekzzzzzz/pets-office/blob/main/README.md) · [Español](https://github.com/Ekzzzzzz/pets-office/blob/main/README.es.md) · [Português](https://github.com/Ekzzzzzz/pets-office/blob/main/README.pt-BR.md) · **中文** · [Italiano](https://github.com/Ekzzzzzz/pets-office/blob/main/README.it.md) · [日本語](https://github.com/Ekzzzzzz/pets-office/blob/main/README.ja.md)

> 本文译自[英文 README](https://github.com/Ekzzzzzz/pets-office/blob/main/README.md)（以英文版为准）。

## 许可证
[MIT](LICENSE)
