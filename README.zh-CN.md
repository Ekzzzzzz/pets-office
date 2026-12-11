# 🐾 Pets Office

[English](README.md) · [Español](README.es.md) · [Português](README.pt-BR.md) · **中文** · [Italiano](README.it.md) · [日本語](README.ja.md)

> 本文译自[英文 README](README.md)（以英文版为准）。

一个像素风办公室，你的 AI 编程智能体在里面化身小宠物工作。
Pets Office 会查看你的 **Claude Code**（一个或多个账号）、**Codex CLI** 和 **Gemini CLI** 会话，告诉你谁在工作、谁在思考、谁在等你、谁已完成、谁的额度用完了。

![30 个智能体、6 个项目的办公室（假数据）](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/escritorio.png)

![圣诞装扮的办公室在运转（假数据）](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/oficina-navidad.gif)

**只看，不碰。** 不安装 hook，不改你的设置，也从不启动或停止智能体。它只读取智能体本来就会写的会话文件。

## 功能
- **每个项目一个部门。** 每个部门外观不同，显示分支、几个在工作、谁在等你、有没有出错。
- **有意义的动作。** 显示器冒烟表示命令失败；纸张乱飞表示连续编辑；桌上的空杯子表示任务进行了多久。没有一样是随机的。
- **像真正的公司：** CEO 办公室（就是你，戴王冠的企鹅）、带电梯的走廊、厨房、餐厅，以及有乒乓球桌和显示各账号额度的充电站的休息室。
- **按本地时间昼夜变化。** 18:00 左右日落，台灯和屏幕亮起；06:00 左右天亮。
- **六种语言：** English、Español、Português、中文、Italiano、日本語。可在页面中选择（会被记住），或使用 `--lang`。
- **手机也能看，** 通过 Tailscale，并使用每次启动都会更换的密钥。
- **装扮办公室：** 为每个程序在 4 只宠物中选一只，再配上 6 种配饰。圣诞套装有圣诞帽、围巾、小彩灯和一棵小树。选择保存在你的浏览器里；什么都不选，办公室和以前一样。
- **声音，打开时是关闭的：** 任务开始、结束或失败时有轻柔的提示音。点按钮开启，页面会记住；即便如此，本次访问中在你点按页面之前不会发出任何声音。
- **快速轻量：** 运行时零依赖；30 个智能体时，笔记本上每帧不到 1 毫秒。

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
pets-office --version   # 1.0.0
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

### 选项
| 选项 | 作用 |
|---|---|
| `--port, -p <n>` | 端口（4747；被占用时尝试下一个） |
| `--host <ip>` | **只**在该 IP（例如 Tailscale 的 IP）上监听，每次启动生成新密钥 |
| `--allowed-host <name>` | 同时接受这个机器名（用于带 HTTPS 的 `tailscale serve`） |
| `--account <type:folder[:name]>` | 添加账号，例如 `--account "claude:~/.claude-b:Claude B"`（可重复） |
| `--config <file>` | 账号配置文件（默认 `~/.config/pets-office/config.json`） |
| `--minutes <n>` | 显示最近 n 分钟内有活动的会话（60） |
| `--lang <en\|es\|pt-BR\|zh-CN\|it\|ja>` | 终端语言，也是页面的默认语言 |
| `--once` | 以 JSON 打印办公室快照后退出 |

## 在手机上使用
安全的做法是 [Tailscale](https://tailscale.com)：你的设备之间的私有网络。Pets Office 从不监听 `0.0.0.0`。

**1. 在你的 Tailscale IP 上启动**
```bash
pets-office --host "$(tailscale ip -4)"
```
终端会打印一个带 **密钥**（`#llave=…`）的链接，在手机上打开它。没有密钥，办公室不会显示任何数据（`401`）；每次启动密钥都会更换。

**2. （推荐）只允许你的手机访问这个端口。**
在 Tailscale 管理后台 → *Access controls* 中添加类似规则：
```json
{ "action": "accept", "src": ["your-phone"], "dst": ["your-computer:4747"] }
```
Tailscale 的默认策略允许所有设备访问所有端口：只有删除或收窄这条默认规则后，上面的规则才真正起到限制作用。

**3. 如果手机一直加载超时，**
```bash
tailscale debug prefs | grep ShieldsUp
```
你的电脑可能在拦截传入连接（"Shields up"）。如果显示 `true`，用 `sudo tailscale set --shields-up=false` 关闭，并把第 2 步的规则当作门锁。

**4. 可选：用 `tailscale serve` 提供 HTTPS。**
```bash
pets-office --allowed-host your-computer.your-tailnet.ts.net
tailscale serve --bg 4747
```
有些手机浏览器会对 `http://` 发出警告。Tailscale 可以用真正的证书通过 HTTPS 提供办公室页面。打开终端打印的 `https://your-computer.your-tailnet.ts.net/#llave=…` 链接即可。`--host` 照常可用。

<img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/celular-pantalla.png" width="260"> <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/luz-noche-390.png" width="260"> <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/celular-ficha.png" width="260">

## 账号
会自动找到 `~/.claude`、`~/.codex`、`~/.gemini` 和 `$CLAUDE_CONFIG_DIR`。要添加其他账号，使用 `--account` 或 `~/.config/pets-office/config.json`：
```json
{ "lang": "zh-CN", "cuentas": [ { "tipo": "claude", "carpeta": "~/.claude-b", "nombre": "Claude B", "mascota": "perro" } ] }
```
宠物（`mascota`）：`gato`（猫）、`perro`（狗）、`pinguino`（企鹅）、`hamster`（仓鼠）、`conejo`（兔）、`zorro`（狐狸）、`oso`（熊）、`panda`（熊猫）、`mapache`（浣熊）、`buho`（猫头鹰）、`pollito`（小鸡）、`rana`（青蛙）。在页面里，「装扮办公室」可以为每个程序在 4 只中选择。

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
- Pets Office 不会自行发起网络请求，也没有遥测。只有用 `--host` 或 `--allowed-host` 打开时，你的会话数据才会离开这台电脑，而且只给持有密钥的人。
- 只 **读取** 文件，从不写入智能体的文件夹。
- 默认只在 `127.0.0.1` 响应，拒绝陌生的 `Host` 头（防 DNS 重绑定），并拒绝经过代理的请求（带转发头、使用 HTTP/1.0 或 `Connection: close`）。对网络开放必须使用 `--host` 或 `--allowed-host`，并需要密钥。不加这两个选项就没有密钥，所以千万不要这样把它放在代理或隧道后面（Pets Office 能识别常见的代理，但不是全部，也识别不了普通的 TCP 隧道）。
- **隐藏路径和命令** 只针对屏幕（截图、共享屏幕）：开启后，办公室的任何地方都不会显示专有名称。项目、分支、智能体和自定义名称的账号会换成别名（"项目 1"、"代理 2"），未知的工具显示为"某个工具"或"某个 MCP 工具"，不常见的模型名显示为 `•••`，命令、路径、请求和消息都会被隐藏。它不保护任何数据：页面照样收到全部内容，持有密钥的人能看到一切。
- 密钥在终端打印的链接里，位于 `#` 之后：浏览器从不发送这一部分，所以它不会留在代理的日志里。页面只为这个地址和端口保存密钥，不用 cookie（cookie 也会被发给同一台电脑上的其他服务）。拿到这个链接（或你的终端日志）的人，在你重启 Pets Office 之前都能打开办公室。

## 开发
```bash
npm install
npm run build
npm test
npm run dev:web
node scripts/demo.mjs /tmp/fake-office && HOME=/tmp/fake-office node dist/cli.js
node scripts/capturas.mjs --tmp <folder>
```
在页面地址后加 `?hora=22:00` 可以查看其他时间的办公室。要支持其他程序，请看 `src/server/adaptadores/tipo.ts`。贡献规则见 [AGENTS.md](AGENTS.md)。

## 许可证
[MIT](LICENSE)
