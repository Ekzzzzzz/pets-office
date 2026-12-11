<p align="center">
  <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/logo.png" alt="" width="96" height="96">
</p>
<h1 align="center">Pets Office</h1>
<p align="center">AI コーディングエージェントがペットになって働く、ピクセルアートのオフィスです。</p>
<p align="center">
  <a href="https://www.npmjs.com/package/pets-office"><img src="https://img.shields.io/npm/v/pets-office?label=npm&amp;color=cb3837" alt="npm"></a>
  <img src="https://img.shields.io/badge/license-MIT-64748b" alt="MIT">
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A520-417e38" alt="Node.js ≥ 20">
  <a href="#対応環境"><img src="https://img.shields.io/badge/Linux%20%E3%81%A7%E6%A4%9C%E8%A8%BC%E6%B8%88%E3%81%BF-2765a4" alt="Linux で検証済み"></a>
</p>
<p align="center">
  <a href="https://www.npmjs.com/package/pets-office">npm</a> · <a href="#スクリーンショット">スクリーンショット</a> · <a href="#スマホで使う">スマホで使う</a> · <a href="#言語">言語</a>
</p>

Pets Office は **Claude Code**（1 つまたは複数のアカウント）、**Codex CLI**、**Gemini CLI** のセッションを見て、誰が作業中か、考え中か、あなたの返事待ちか、完了したか、利用枠が切れたかを表示します。

**見るだけ、決して触りません。** フックをインストールせず、設定も変えず、エージェントを起動・停止することもありません。エージェントがもともと書き出すセッションファイルを読むだけです。

## ペットの紹介

![12 種類のペットと、それぞれにクリスマスの帽子とマフラーを着せた見本です。](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/mascotas.png)

## 対応環境

| OS | Node.js 20 以上で動くローカル Web アプリ | `autostart` |
| --- | --- | --- |
| **Linux** | Fedora で開発・検証済み | `systemd --user` で利用可能 |
| **macOS** | 動作する見込み（未検証） | 利用できないことを表示し、変更は行いません |
| **Windows** | 動作する見込み（未検証） | 利用できないことを表示し、変更は行いません |

Linux と macOS では、保存されたキーに POSIX の権限（`0600`）を設定します。Windows では、ファイルシステムのアクセス権に従います。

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
pets-office --version   # 1.2.0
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

<details>
<summary>オプション</summary>

| オプション | 内容 |
|---|---|
| `phone` | `tailscale serve` 経由でスマホ用の固定リンク。キーは不要で、入れるのはあなたの Tailscale ログインだけ（[下記](#スマホで使う)） |
| `--owner <login>` | スマホモード：入れる Tailscale ログイン（既定：このコンピューターの所有者） |
| `--public-port <n>` | スマホモード：`tailscale serve` の HTTPS ポート（4747） |
| `--port, -p <n>` | ポート（4747。使用中なら次を試します）。スマホモードでは 4748 固定 |
| `--host <ip>` | その IP（例：Tailscale の IP）で**だけ**待ち受け、固定キーを使用 |
| `--rotate` | 固定キー（`~/.config/pets-office/llave`）を変更。古いリンクは使えなくなります |
| `--allowed-host <name>` | このマシン名も受け付ける（HTTPS 付き `tailscale serve` 用） |
| `--account <type:folder[:name]>` | アカウントを追加。例：`--account "claude:~/.claude-b:Claude B"`（繰り返し可） |
| `--config <file>` | アカウント設定ファイル（既定 `~/.config/pets-office/config.json`） |
| `--minutes <n>` | 直近 n 分以内に動きのあったセッションを表示（60） |
| `--lang <en\|es\|pt-BR\|zh-CN\|it\|ja>` | ターミナルの言語、ページの既定言語 |
| `--once` | オフィスのスナップショットを JSON で出力して終了 |

</details>

## スクリーンショット

![6 プロジェクト・30 エージェントのオフィス（ダミーデータ）](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/escritorio.png)

<details>
<summary>クリスマス仕様のオフィスのアニメーション</summary>

![クリスマス仕様のオフィスが動くところ（ダミーデータ）](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/oficina-navidad.gif)

</details>

## 特長
- **プロジェクトごとに 1 部署。** 部署ごとに見た目が違い、ブランチ、作業中の数、返事待ち、失敗の有無を表示します。
- **意味のある動き。** モニターの煙はコマンドの失敗、舞う紙は連続編集、机の空のカップはタスクの経過時間。ランダムな動きはありません。
- **本物の会社のようなフロア：** CEO 室（王冠をかぶったペンギンがあなた）、エレベーター付きの廊下、キッチン、食堂、卓球台と各アカウントの利用枠を示す充電ステーションのあるラウンジ。
- **ローカル時刻で昼と夜。** 18:00 ごろ日が沈み、ランプと画面が灯ります。06:00 ごろ朝が戻ります。
- **6 言語：** English、Español、Português、中文、Italiano、日本語。ページで選べて（記憶されます）、`--lang` でも指定できます。
- **スマホから、** Tailscale 経由で：キー不要の固定リンク 1 つ、ターミナルに QR コード、ホーム画面にアイコン（[手順](#スマホで使う)）。
- **カスタマイズ：** アカウントごとに、そして CEO のあなたも、12 匹のペットから自由に選び、13 種類のアクセサリーで着せ替えできます（王冠とティアラは CEO だけのもので、どのペットを選んでも使えます）。役職も自由に書けます（「レビュー係」「わたしのアシスタント」など）。クリスマスセットにはサンタ帽、マフラー、電飾、小さなツリーが入っています。選んだものはブラウザーに保存され、何も選ばなければ今までどおりのオフィスです。
- **サウンド（開いたときはオフ）：** タスクの開始・完了・失敗のときにやさしい音が鳴ります。ボタンでオンにでき、ページが覚えています。ただし、その訪問でページに一度触れるまでは鳴りません。
- **速くて軽い：** 実行時の依存ゼロ。30 エージェントでもノート PC で 1 フレーム 1 ms 未満。

## スマホで使う

安全な方法は [Tailscale](https://tailscale.com)（自分のデバイス同士のプライベートネットワーク）です。Pets Office が `0.0.0.0` で待ち受けることはありません。かんたんな方法：固定リンクひとつ、キーなし、ホーム画面にアイコン。

<details>
<summary>Tailscale、固定リンク、ホーム画面のアイコンを設定する</summary>

**1. Tailscale** をコンピューターとスマホに入れ、同じアカウントでログインします。管理コンソール → *DNS* で **HTTPS Certificates** をオンにします（`tailscale serve` に必要です）。

**2. スマホモードで起動する**
```bash
pets-office phone
```
`127.0.0.1:4748` でだけ待ち受け、このコンピューターの名前と所有者を Tailscale から読み取り（読み取りのみ）、あなたのリンク `https://your-computer.your-tailnet.ts.net:4747/` と、手順 4 で読み取るコードを表示します。入れるのはあなたの Tailscale ログインだけです（`--owner` で別のログインを指定できます）。それ以外は `403` になります。リンクにキーは含まれないので、再起動しても同じです。

**3. 最初の一回だけ：`tailscale serve` で公開する。** 初回はターミナルにこのとおりのコマンドが表示されます。Pets Office が代わりに実行することはありません：
```bash
tailscale serve --bg --https=4747 http://127.0.0.1:4748
tailscale serve status   # 次のように表示されるはず: https://your-computer.your-tailnet.ts.net:4747 → http://127.0.0.1:4748
```
`--bg` を付けると再起動後も残ります。`tailscale serve --https=4747 off` で削除できます。⚠️ `--https` で 4747 番ポートを使うのは 443 より一般的ではありません。`tailscale serve status` と、実際にリンクを開いて確認してください。開かない場合は `--https=443` と `pets-office phone --public-port 443` を使います（その場合、アクセスルールで 443 番ポートを許可する必要があります）。Tailscale の IP の 4747 番ポートをほかのもの（たとえば古い `--host` のオフィス）が使っている場合は、先に止めてください。

**4. QR コードを読み取る：** iPhone のカメラで読み取ってリンクを開き、共有 → **ホーム画面に追加** を選びます。アイコンからオフィスが全画面で開きます。コンピューターの再起動後も使えます（Pets Office が動いている間）。

**（推奨）自分のスマホから、このポートだけを許可する。** Tailscale 管理コンソール → *Access controls* に、次のようなルールを書きます：
```json
{ "action": "accept", "src": ["your-phone"], "dst": ["your-computer:4747"] }
```
Tailscale の既定のポリシーはすべてのデバイスからすべてのポートへの通信を許可します。この既定のルールを削除するか絞り込まない限り、上のルールだけでは制限になりません。

**スマホでタイムアウトする場合、** コンピューターが着信接続をブロックしている（"Shields up"）かもしれません：
```bash
tailscale debug prefs | grep ShieldsUp
```
`true` なら `sudo tailscale set --shields-up=false` でオフにし、上のルールを鍵として残してください。

<details><summary>任意：自動で起動する（systemd のユーザーサービス、Linux）</summary>

初期状態はオフです。頼むまで何もインストールも起動もされません。Pets Office をインストールしてあれば（`npx` ではなく `npm install -g pets-office`）、1 行でオン、もう 1 行でオフにできます。`on` は `phone` と同じオプション（`--owner` など）を受け付けます。`--dry-run` を付けると何をするかだけ確認でき、`autostart status` は見るだけです。今のところ Linux のみで、macOS と Windows ではその旨を表示して何も変更しません。
```bash
pets-office autostart on    # オンにする：パソコンと一緒に、ログインのたびに起動
pets-office autostart off   # オフにして、元の状態に戻す
```
ログインすると起動します。
</details>

**`serve` なしで：`--host` と固定キー**
```bash
pets-office --host "$(tailscale ip -4)"
```
ターミナルに **キー**（`#llave=…`）付きのリンクが表示されます。キーがないとデータは何も表示されません（`401`）。キーは固定です（`~/.config/pets-office/llave` に保存されます）。そのため Safari のブックマークは再起動後も使えます。`pets-office --rotate` でキーを変更できます。ホーム画面のアイコンには `phone` を使ってください。ホーム画面のアプリは Safari と保存領域を共有しないので、キーを持てません。`--allowed-host your-computer.your-tailnet.ts.net` と `tailscale serve --bg 4747`（443 番ポートの HTTPS の裏にキー）もそのまま使えます。

</details>

<img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/celular-pantalla.png" alt="スマホで見るオフィス" width="240"> <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/luz-noche-390.png" alt="スマホで見る夜のオフィス" width="240"> <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/celular-ficha.png" alt="ペットをタップすると出るカード" width="240">

## アカウント
`~/.claude`、`~/.codex`、`~/.gemini`、`$CLAUDE_CONFIG_DIR` は自動で見つけます。ほかのアカウントは `--account` か `~/.config/pets-office/config.json` で追加します：
```json
{ "lang": "ja", "cuentas": [ { "tipo": "claude", "carpeta": "~/.claude-b", "nombre": "Claude B", "mascota": "perro" } ] }
```
ペット（`mascota`）：`gato`（ネコ）、`perro`（イヌ）、`pinguino`（ペンギン）、`hamster`（ハムスター）、`conejo`（ウサギ）、`zorro`（キツネ）、`oso`（クマ）、`panda`（パンダ）、`mapache`（アライグマ）、`buho`（フクロウ）、`pollito`（ヒヨコ）、`rana`（カエル）。ページの「カスタマイズ」を押すと「キャラクターを選ぶ」パネルが開き、アカウントも CEO も 12 匹から選べます。

## Pets Office がセッションを読み取る仕組み

| プログラム | 読み取るファイル | 状態 |
| --- | --- | --- |
| Claude Code | `<folder>/projects/*/*.jsonl`, `…/<session>/subagents/` | 作業中（ツール使用中）、考え中、返事待ち（ターン終了）、完了、利用枠切れ（`rate_limit` エラー） |
| Codex CLI | `<folder>/sessions/YYYY/MM/DD/*.jsonl` | 作業中（コマンド実行中）、考え中、完了（`task_complete`）、利用枠切れ（`rate_limits`） |
| Gemini CLI | `<folder>/tmp/<project>/chats/session-*.jsonl` (と旧形式の `.json`) | 作業中（ツール呼び出し中）、考え中、返事待ち（ターン終了）、完了、利用枠切れ（429 または `RESOURCE_EXHAUSTED` エラー。Gemini は利用枠の割合を記録しません） |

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
- Pets Office が自分からネットワークに通信することはなく、テレメトリーもありません。セッションの内容がこのコンピューターの外に出るのは `pets-office phone`（あなたの Tailscale ログインだけ）、`--host` か `--allowed-host`（キーを持つ人だけ）で開いたときだけです。
- ファイルを **読む** だけで（読み取り専用の `open`）、エージェントのフォルダーには決して書き込みません。オフィスを配信する間、CLI が書き込むのは自分のキー（`~/.config/pets-office/llave`）だけです。`autostart on/off` を明示的に実行すると、このアプリの systemd ユーザーユニットを管理します。`phone` では Tailscale に読み取りのみの問い合わせを 2 つ（`tailscale status --json`、`tailscale serve status --json`）するだけで、Tailscale の設定は決して変えません。
- 既定では `127.0.0.1` でだけ応答し、見知らぬ `Host` ヘッダーを拒否し（DNS リバインディング対策）、プロキシ経由のリクエスト（転送ヘッダー、HTTP/1.0、`Connection: close`）も拒否します。ネットワークに開くには必ず `phone`、`--host`、`--allowed-host` のどれかが必要です。どれもなしではキーがないので、その状態でプロキシやトンネルの後ろに置かないでください（Pets Office はよくあるプロキシは見分けますが、すべてではなく、ただの TCP トンネルも見分けられません）。
- スマホモードでは、`tailscale serve` が付ける `Tailscale-User-Login` ヘッダー（ブラウザーが送ってきた場合は `tailscale serve` が取り除きます）を信頼します。ただし `127.0.0.1` でだけ、あなたのログインに対してだけで、それ以外はすべて `403` です。Linux では、接続を開いたのが `tailscaled`（root）かあなた自身かも確認するので、このコンピューターのほかのユーザーはこのヘッダーを送れません。macOS と Windows ではこの確認ができないため、ほかの人がログインしないコンピューターでだけスマホモードを使ってください。`--host` では、Tailscale のヘッダーで開くものは何もありません。
- **パスとコマンドを隠す** は画面のためだけの機能です（スクリーンショット、画面共有）。オンにすると、オフィスのどこにも固有名は表示されません。プロジェクト、ブランチ、エージェント、独自の名前のアカウントは別名（「プロジェクト 1」「エージェント 2」）になり、知らないツールは「ツール」や「MCP ツール」、見慣れないモデル名は `•••` になり、コマンド、パス、依頼、メッセージは隠されます。データは何も守りません。ページはすべてを受け取り続け、キーを持つ人はすべてを見られます。
- キーはターミナルに表示されるリンクの `#` の後ろにあります。ブラウザはこの部分を送らないので、プロキシのログには残りません。ページはそのアドレスとポートのためだけにキーを保存し、cookie は使いません（cookie だと同じコンピューターの別のサービスにも送られてしまいます）。キーは固定です。そのリンク（またはターミナルのログ）を手に入れ、そのポートに届く人は、`pets-office --rotate` を実行するまでオフィスを開けます。

## 開発
```bash
npm install
npm run build
npm test
npm run dev:web
node scripts/demo.mjs /tmp/fake-office && HOME=/tmp/fake-office node dist/cli.js
node scripts/capturas.mjs --tmp <folder>
```

`node scripts/capturas-mascotas.mjs` — ペットの一覧画像とロゴを生成（SVG 対応の ImageMagick 7 とサンセリフ書体が必要）.

ページのアドレスに `?hora=22:00` を付けると、別の時刻のオフィスを見られます。ほかのプログラムに対応させるには `src/server/adaptadores/tipo.ts` を参照してください。貢献のルールは [AGENTS.md](AGENTS.md) にあります。

## 言語

[English](https://github.com/Ekzzzzzz/pets-office/blob/main/README.md) · [Español](https://github.com/Ekzzzzzz/pets-office/blob/main/README.es.md) · [Português](https://github.com/Ekzzzzzz/pets-office/blob/main/README.pt-BR.md) · [中文](https://github.com/Ekzzzzzz/pets-office/blob/main/README.zh-CN.md) · [Italiano](https://github.com/Ekzzzzzz/pets-office/blob/main/README.it.md) · **日本語**

> これは[英語版 README](https://github.com/Ekzzzzzz/pets-office/blob/main/README.md)（正本）の翻訳です。

## ライセンス
[MIT](LICENSE)
