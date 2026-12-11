# 🐾 Pets Office

[English](README.md) · [Español](README.es.md) · [Português](README.pt-BR.md) · [中文](README.zh-CN.md) · [Italiano](README.it.md) · **日本語**

> これは[英語版 README](README.md)（正本）の翻訳です。

AI コーディングエージェントがペットになって働く、ピクセルアートのオフィスです。
Pets Office は **Claude Code**（1 つまたは複数のアカウント）、**Codex CLI**、**Gemini CLI** のセッションを見て、誰が作業中か、考え中か、あなたの返事待ちか、完了したか、利用枠が切れたかを表示します。

![6 プロジェクト・30 エージェントのオフィス（ダミーデータ）](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/escritorio.png)

![クリスマス仕様のオフィスが動くところ（ダミーデータ）](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/oficina-navidad.gif)

**見るだけ、決して触りません。** フックをインストールせず、設定も変えず、エージェントを起動・停止することもありません。エージェントがもともと書き出すセッションファイルを読むだけです。

## 特長
- **プロジェクトごとに 1 部署。** 部署ごとに見た目が違い、ブランチ、作業中の数、返事待ち、失敗の有無を表示します。
- **意味のある動き。** モニターの煙はコマンドの失敗、舞う紙は連続編集、机の空のカップはタスクの経過時間。ランダムな動きはありません。
- **本物の会社のようなフロア：** CEO 室（王冠をかぶったペンギンがあなた）、エレベーター付きの廊下、キッチン、食堂、卓球台と各アカウントの利用枠を示す充電ステーションのあるラウンジ。
- **ローカル時刻で昼と夜。** 18:00 ごろ日が沈み、ランプと画面が灯ります。06:00 ごろ朝が戻ります。
- **6 言語：** English、Español、Português、中文、Italiano、日本語。ページで選べて（記憶されます）、`--lang` でも指定できます。
- **スマホから、** Tailscale 経由・起動のたびに変わるキーで。
- **自分好みに：** プログラムごとにペットを 4 匹から選び、6 種類のアクセサリーで着せ替えできます。クリスマスセットにはサンタ帽、マフラー、電飾、小さなツリーが入っています。選んだものはブラウザーに保存され、何も選ばなければ今までどおりのオフィスです。
- **サウンド（開いたときはオフ）：** タスクの開始・完了・失敗のときにやさしい音が鳴ります。ボタンでオンにでき、ページが覚えています。ただし、その訪問でページに一度触れるまでは鳴りません。
- **速くて軽い：** 実行時の依存ゼロ。30 エージェントでもノート PC で 1 フレーム 1 ms 未満。

## 必要なもの
- **Node.js 20** 以降（ソースコードからビルドする場合は 20.19+ または 22.12+）。
- 同じコンピューターで使う Claude Code、Codex CLI、Gemini CLI のどれか（Pets Office は `~/.claude`、`~/.codex`、`~/.gemini` を読みます）。
- 任意（スマホ用）：コンピューターとスマホの [Tailscale](https://tailscale.com)。

## はじめに
```bash
npx pets-office
```
<http://127.0.0.1:4747> を開きます。既定ではこのコンピューターでだけ応答します。

## インストール
```bash
npm install -g pets-office
pets-office --version   # 1.0.0
pets-office --help
```
<details><summary>ソースコードから</summary>

```bash
git clone https://github.com/Ekzzzzzz/pets-office.git
cd pets-office
npm install
npm run build
npm pack
npm install -g ./pets-office-*.tgz
```
クローンしたら、一度 `npm run build` を実行してください。`npm install` は `dist/` を作りません。パッケージはパック時（`prepack`）にビルドされるので、npm からのインストールではスクリプトは一切実行されません。

`npm install -g github:Ekzzzzzz/pets-office` は現在の npm では動きません。git からのグローバルインストールでは、npm がパッケージのビルドツールを入れないためです。レジストリか上の手順を使ってください。
</details>

### オプション
| オプション | 内容 |
|---|---|
| `--port, -p <n>` | ポート（4747。使用中なら次を試します） |
| `--host <ip>` | その IP（例：Tailscale の IP）で**だけ**待ち受け、起動ごとに新しいキーを発行 |
| `--allowed-host <name>` | このマシン名も受け付ける（HTTPS 付き `tailscale serve` 用） |
| `--account <type:folder[:name]>` | アカウントを追加。例：`--account "claude:~/.claude-b:Claude B"`（繰り返し可） |
| `--config <file>` | アカウント設定ファイル（既定 `~/.config/pets-office/config.json`） |
| `--minutes <n>` | 直近 n 分以内に動きのあったセッションを表示（60） |
| `--lang <en\|es\|pt-BR\|zh-CN\|it\|ja>` | ターミナルの言語、ページの既定言語 |
| `--once` | オフィスのスナップショットを JSON で出力して終了 |

## スマホで使う
安全な方法は [Tailscale](https://tailscale.com)（自分のデバイス同士のプライベートネットワーク）です。Pets Office が `0.0.0.0` で待ち受けることはありません。

**1. Tailscale の IP で起動する**
```bash
pets-office --host "$(tailscale ip -4)"
```
ターミナルに **キー**（`#llave=…`）付きのリンクが表示されます。スマホで開いてください。キーがないとデータは何も表示されず（`401`）、キーは起動のたびに変わります。

**2. （推奨）自分のスマホから、このポートだけを許可する。**
Tailscale 管理コンソール → *Access controls* に、次のようなルールを書きます：
```json
{ "action": "accept", "src": ["your-phone"], "dst": ["your-computer:4747"] }
```
Tailscale の既定のポリシーはすべてのデバイスからすべてのポートへの通信を許可します。この既定のルールを削除するか絞り込まない限り、上のルールだけでは制限になりません。

**3. スマホでタイムアウトする場合、**
```bash
tailscale debug prefs | grep ShieldsUp
```
コンピューターが着信接続をブロックしている（"Shields up"）かもしれません。`true` なら `sudo tailscale set --shields-up=false` でオフにし、手順 2 のルールを鍵として残してください。

**4. 任意：`tailscale serve` で HTTPS。**
```bash
pets-office --allowed-host your-computer.your-tailnet.ts.net
tailscale serve --bg 4747
```
スマホのブラウザによっては `http://` に警告が出ます。Tailscale なら本物の証明書付き HTTPS でオフィスを配信できます。ターミナルに表示される `https://your-computer.your-tailnet.ts.net/#llave=…` を開いてください。`--host` もそのまま使えます。

<img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/celular-pantalla.png" width="260"> <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/luz-noche-390.png" width="260"> <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/celular-ficha.png" width="260">

## アカウント
`~/.claude`、`~/.codex`、`~/.gemini`、`$CLAUDE_CONFIG_DIR` は自動で見つけます。ほかのアカウントは `--account` か `~/.config/pets-office/config.json` で追加します：
```json
{ "lang": "ja", "cuentas": [ { "tipo": "claude", "carpeta": "~/.claude-b", "nombre": "Claude B", "mascota": "perro" } ] }
```
ペット（`mascota`）：`gato`（ネコ）、`perro`（イヌ）、`pinguino`（ペンギン）、`hamster`（ハムスター）、`conejo`（ウサギ）、`zorro`（キツネ）、`oso`（クマ）、`panda`（パンダ）、`mapache`（アライグマ）、`buho`（フクロウ）、`pollito`（ヒヨコ）、`rana`（カエル）。ページの「自分好みに」で、プログラムごとに 4 匹から選べます。

## ペットの動きの意味
すべての動きは実際のセッションデータから来ていて、偶然ではありません：

| | 見えるもの | 意味 |
|---|---|---|
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-herramienta-lee.png" width="150"> | **モニターに作業内容：** 緑のターミナル（コマンド）、色付きのコード（編集）、虫めがねのページ（読む）、地球（ウェブ）、組織図と紙飛行機（ヘルパーに任せる）、砂時計（ヘルパー待ち）。 | 今使っているツール（Claude の `Bash`・`Edit`・`Read`・`WebSearch`・`Task`…、Codex の `exec_command`・`apply_patch`…）。 |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-error.png" width="150"> | **モニターから煙**、画面が赤くなり頭をかく（`?!`）。 | 直前のツールが失敗（終了コードが 0 以外のコマンド）。次が成功すると消えます。 |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-racha.png" width="150"> | **紙が舞い**、`×N` で数えます。 | ファイル編集が 3 回以上連続。 |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-tazas.png" width="150"> | **机に空のカップ**、30 分ごとに 1 つ（最大 4）。90 分を過ぎるとあくび。 | 今のタスクにかかっている時間。 |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-cupo.png" width="150"> | **バッテリーと汗のしずく**。10 % 未満で赤く点滅。 | 利用枠が 80 % 超（% を出すのは今のところ Codex だけ）。 |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-espera.png" width="150"> | **手を挙げてジャンプ。** | 3 分以上あなたの返事を待っています。 |
|  | **灰色で机に突っ伏して Zzz。** | 利用枠切れ。戻ると伸びをして起きます。 |
|  | **モニターの小さな旗**、ブランチの色。 | git のブランチ（同じ色は同じブランチ。`main` は灰色）。 |

## プライバシー
- Pets Office が自分からネットワークに通信することはなく、テレメトリーもありません。セッションの内容がこのコンピューターの外に出るのは `--host` か `--allowed-host` で開いたときだけで、相手はキーを持つ人だけです。
- ファイルを **読む** だけで、エージェントのフォルダーには決して書き込みません。
- 既定では `127.0.0.1` でだけ応答し、見知らぬ `Host` ヘッダーを拒否し（DNS リバインディング対策）、プロキシ経由のリクエスト（転送ヘッダー、HTTP/1.0、`Connection: close`）も拒否します。ネットワークに開くには必ず `--host` か `--allowed-host` とキーが必要です。どちらもなしではキーがないので、その状態でプロキシやトンネルの後ろに置かないでください（Pets Office はよくあるプロキシは見分けますが、すべてではなく、ただの TCP トンネルも見分けられません）。
- **パスとコマンドを隠す** は画面のためだけの機能です（スクリーンショット、画面共有）。オンにすると、オフィスのどこにも固有名は表示されません。プロジェクト、ブランチ、エージェント、独自の名前のアカウントは別名（「プロジェクト 1」「エージェント 2」）になり、知らないツールは「ツール」や「MCP ツール」、見慣れないモデル名は `•••` になり、コマンド、パス、依頼、メッセージは隠されます。データは何も守りません。ページはすべてを受け取り続け、キーを持つ人はすべてを見られます。
- キーはターミナルに表示されるリンクの `#` の後ろにあります。ブラウザはこの部分を送らないので、プロキシのログには残りません。ページはそのアドレスとポートのためだけにキーを保存し、cookie は使いません（cookie だと同じコンピューターの別のサービスにも送られてしまいます）。そのリンク（またはターミナルのログ）を手に入れた人は、Pets Office を再起動するまでオフィスを開けます。

## 開発
```bash
npm install
npm run build
npm test
npm run dev:web
node scripts/demo.mjs /tmp/fake-office && HOME=/tmp/fake-office node dist/cli.js
node scripts/capturas.mjs --tmp <folder>
```
ページのアドレスに `?hora=22:00` を付けると、別の時刻のオフィスを見られます。ほかのプログラムに対応させるには `src/server/adaptadores/tipo.ts` を参照してください。貢献のルールは [AGENTS.md](AGENTS.md) にあります。

## ライセンス
[MIT](LICENSE)
