// Textos de la terminal en los 6 idiomas de la página. Inglés por defecto.
export const IDIOMAS = ['en', 'es', 'pt-BR', 'zh-CN', 'it', 'ja'] as const;
export type Idioma = (typeof IDIOMAS)[number];

/** "es_PE.UTF-8" → "es", "pt" → "pt-BR", "zh_CN" → "zh-CN"; undefined si no es uno de los 6. */
export function elegir(pedido?: string): Idioma | undefined {
  if (!pedido) return;
  const p = pedido.split('.')[0].replace('_', '-').toLowerCase();
  if (p === 'c' || p === 'posix') return;
  return IDIOMAS.find((i) => i.toLowerCase() === p) ?? IDIOMAS.find((i) => i.split('-')[0].toLowerCase() === p.split('-')[0]);
}

/** El idioma de la terminal: --lang; si no, LC_ALL / LC_MESSAGES / LANG; si no, inglés. */
export function idiomaTerminal(lang: string | undefined, env: NodeJS.ProcessEnv = process.env): Idioma {
  return elegir(lang) ?? elegir(env.LC_ALL || env.LC_MESSAGES || env.LANG) ?? 'en';
}

const OPCIONES = (o: Record<string, string>) => `
  --port, -p <n>          ${o.port}
  --host <ip>             ${o.host}
  --allowed-host <name>   ${o.allowed}
  --account <type:folder[:name]>
                          ${o.account}
                          ${o.ej} --account "claude:~/.claude-b:Claude B"
  --config <file>         ${o.config}
  --minutes <n>           ${o.minutes}
  --lang <${IDIOMAS.join('|')}>
                          ${o.lang}
  --once                  ${o.once}
  --version               ${o.version}
  --help                  ${o.help}
`;

interface Textos {
  ayuda: string;
  abierta: string; // {url}
  soloAqui: string;
  abreCelular: string;
  compartir: string;
  serve: string; // {puerto} {host}
  cerrar: string;
  sinCuentas: string;
  noPude: string; // {porque}
  ipAjena: string; // {ip}
}

const ESPAÑOL_OPC = {
  port: 'Puerto (4747; si está ocupado, prueba el siguiente)',
  host: 'Para el celular: escucha SOLO en esa IP (por ejemplo, la de Tailscale) y pide una llave\n                          nueva en cada arranque. Sin --host, solo responde en este equipo.',
  allowed: 'Acepta también este nombre en la cabecera Host (para `tailscale serve`, con HTTPS)',
  account: 'Suma una cuenta. Se puede repetir.',
  ej: 'Ej.:',
  config: 'Archivo de cuentas (por defecto ~/.config/pets-office/config.json)',
  minutes: 'Muestra sesiones con actividad en los últimos n minutos (60)',
  lang: 'Idioma de la terminal y de la página (por defecto, el del sistema o inglés)',
  once: 'Imprime la foto de la oficina en JSON y sale',
  version: 'Muestra la versión',
  help: 'Muestra esta ayuda',
};

export const TEXTOS: Record<Idioma, Textos> = {
  en: {
    ayuda: `Pets Office: your AI coding agents working as little pets in an office.
Read-only: it never writes to your agents' folders and never launches anything.

Usage: pets-office [options]
${OPCIONES({
  port: 'Port (4747; if it is busy, tries the next one)',
  host: 'For your phone: listen ONLY on that IP (for example, your Tailscale IP) and ask for a\n                          new key on every start. Without --host, it only answers on this computer.',
  allowed: 'Also accept this name in the Host header (for `tailscale serve`, with HTTPS)',
  account: 'Add an account. Can be repeated.',
  ej: 'e.g.',
  config: 'Accounts file (default ~/.config/pets-office/config.json)',
  minutes: 'Show sessions active in the last n minutes (60)',
  lang: 'Language for the terminal and the page (default: your system language, or English)',
  once: 'Print the office snapshot as JSON and exit',
  version: 'Show the version',
  help: 'Show this help',
})}
Finds ~/.claude, ~/.codex and ~/.gemini on its own. Example config.json:
  { "cuentas": [ { "tipo": "claude", "carpeta": "~/.claude-b", "nombre": "Claude B", "mascota": "perro" } ] }
`,
    abierta: '🐾 Pets Office is open at {url}',
    soloAqui: '(this computer only)',
    abreCelular: '   Open that link on your phone. Without the key it shows nothing.',
    compartir: '   Anyone with the link can see your office: share it only on a trusted network (for example, Tailscale).',
    serve: '   For HTTPS on your phone: tailscale serve --bg {puerto}  →  https://{host}/',
    cerrar: '   Ctrl+C to close.',
    sinCuentas: 'I could not find ~/.claude, ~/.codex or ~/.gemini. Add an account with --account or in the config file (--help).',
    noPude: 'pets-office: could not open the office: {porque}',
    ipAjena: 'the IP {ip} does not belong to this computer',
  },
  es: {
    ayuda: `Pets Office: tus agentes de IA trabajando como mascotitas en una oficina.
Solo mira: nunca escribe en las carpetas de tus agentes ni lanza nada.

Uso: pets-office [opciones]
${OPCIONES(ESPAÑOL_OPC)}
Encuentra solas ~/.claude, ~/.codex y ~/.gemini. Ejemplo de config.json:
  { "cuentas": [ { "tipo": "claude", "carpeta": "~/.claude-b", "nombre": "Claude B", "mascota": "perro" } ] }
También acepta las opciones en español: --puerto, --cuenta, --minutos, --una-vez.
`,
    abierta: '🐾 Pets Office abierta en {url}',
    soloAqui: '(solo en este equipo)',
    abreCelular: '   Abre ese enlace en tu celular. Sin la llave no muestra nada.',
    compartir: '   Quien tenga el enlace puede ver tu oficina: compártelo solo en una red de confianza (por ejemplo, Tailscale).',
    serve: '   Para HTTPS en el celular: tailscale serve --bg {puerto}  →  https://{host}/',
    cerrar: '   Ctrl+C para cerrar.',
    sinCuentas: 'No encontré ~/.claude, ~/.codex ni ~/.gemini. Suma una cuenta con --account o en el archivo de configuración (--help).',
    noPude: 'pets-office: no pude abrir la oficina: {porque}',
    ipAjena: 'la IP {ip} no es de este equipo',
  },
  'pt-BR': {
    ayuda: `Pets Office: seus agentes de IA trabalhando como mascotinhos em um escritório.
Só observa: nunca escreve nas pastas dos seus agentes nem inicia nada.

Uso: pets-office [opções]
${OPCIONES({
  port: 'Porta (4747; se estiver ocupada, tenta a próxima)',
  host: 'Para o celular: escuta SÓ nesse IP (por exemplo, o do Tailscale) e pede uma chave\n                          nova a cada início. Sem --host, só responde neste computador.',
  allowed: 'Aceita também este nome no cabeçalho Host (para `tailscale serve`, com HTTPS)',
  account: 'Adiciona uma conta. Pode repetir.',
  ej: 'Ex.:',
  config: 'Arquivo de contas (padrão ~/.config/pets-office/config.json)',
  minutes: 'Mostra sessões com atividade nos últimos n minutos (60)',
  lang: 'Idioma do terminal e da página (padrão: o do sistema, ou inglês)',
  once: 'Imprime o retrato do escritório em JSON e sai',
  version: 'Mostra a versão',
  help: 'Mostra esta ajuda',
})}
Encontra ~/.claude, ~/.codex e ~/.gemini sozinho. Exemplo de config.json:
  { "cuentas": [ { "tipo": "claude", "carpeta": "~/.claude-b", "nombre": "Claude B", "mascota": "perro" } ] }
`,
    abierta: '🐾 Pets Office aberto em {url}',
    soloAqui: '(só neste computador)',
    abreCelular: '   Abra esse link no celular. Sem a chave, não mostra nada.',
    compartir: '   Quem tiver o link pode ver seu escritório: compartilhe só em uma rede de confiança (por exemplo, Tailscale).',
    serve: '   Para HTTPS no celular: tailscale serve --bg {puerto}  →  https://{host}/',
    cerrar: '   Ctrl+C para fechar.',
    sinCuentas: 'Não encontrei ~/.claude, ~/.codex nem ~/.gemini. Adicione uma conta com --account ou no arquivo de configuração (--help).',
    noPude: 'pets-office: não consegui abrir o escritório: {porque}',
    ipAjena: 'o IP {ip} não é deste computador',
  },
  'zh-CN': {
    ayuda: `Pets Office：你的 AI 编程智能体化身小宠物，在办公室里工作。
只读：从不写入智能体的文件夹，也从不启动任何东西。

用法：pets-office [选项]
${OPCIONES({
  port: '端口（4747；被占用时尝试下一个）',
  host: '手机访问：只在该 IP 上监听（例如 Tailscale 的 IP），每次启动生成新密钥。\n                          不加 --host 时只在本机响应。',
  allowed: '同时接受 Host 头中的这个名字（用于 `tailscale serve`，支持 HTTPS）',
  account: '添加一个账号，可重复使用。',
  ej: '例：',
  config: '账号配置文件（默认 ~/.config/pets-office/config.json）',
  minutes: '显示最近 n 分钟内有活动的会话（60）',
  lang: '终端和页面的语言（默认跟随系统，否则英语）',
  once: '以 JSON 打印办公室快照后退出',
  version: '显示版本',
  help: '显示此帮助',
})}
会自动找到 ~/.claude、~/.codex 和 ~/.gemini。config.json 示例：
  { "cuentas": [ { "tipo": "claude", "carpeta": "~/.claude-b", "nombre": "Claude B", "mascota": "perro" } ] }
`,
    abierta: '🐾 Pets Office 已打开：{url}',
    soloAqui: '（仅限本机）',
    abreCelular: '   在手机上打开这个链接。没有密钥将什么也看不到。',
    compartir: '   拿到链接的人都能看到你的办公室：只在可信网络（例如 Tailscale）中分享。',
    serve: '   手机使用 HTTPS：tailscale serve --bg {puerto}  →  https://{host}/',
    cerrar: '   按 Ctrl+C 关闭。',
    sinCuentas: '没有找到 ~/.claude、~/.codex 或 ~/.gemini。请用 --account 或在配置文件中添加账号（--help）。',
    noPude: 'pets-office：无法打开办公室：{porque}',
    ipAjena: 'IP {ip} 不属于本机',
  },
  it: {
    ayuda: `Pets Office: i tuoi agenti di IA al lavoro come animaletti in un ufficio.
Solo lettura: non scrive mai nelle cartelle dei tuoi agenti e non avvia nulla.

Uso: pets-office [opzioni]
${OPCIONES({
  port: 'Porta (4747; se è occupata, prova la successiva)',
  host: 'Per il telefono: ascolta SOLO su quell’IP (per esempio quello di Tailscale) e chiede una chiave\n                          nuova a ogni avvio. Senza --host risponde solo su questo computer.',
  allowed: 'Accetta anche questo nome nell’intestazione Host (per `tailscale serve`, con HTTPS)',
  account: 'Aggiunge un account. Si può ripetere.',
  ej: 'Es.:',
  config: 'File degli account (predefinito ~/.config/pets-office/config.json)',
  minutes: 'Mostra le sessioni attive negli ultimi n minuti (60)',
  lang: 'Lingua del terminale e della pagina (predefinita: quella del sistema, o l’inglese)',
  once: 'Stampa l’istantanea dell’ufficio in JSON ed esce',
  version: 'Mostra la versione',
  help: 'Mostra questo aiuto',
})}
Trova da solo ~/.claude, ~/.codex e ~/.gemini. Esempio di config.json:
  { "cuentas": [ { "tipo": "claude", "carpeta": "~/.claude-b", "nombre": "Claude B", "mascota": "perro" } ] }
`,
    abierta: '🐾 Pets Office aperto su {url}',
    soloAqui: '(solo su questo computer)',
    abreCelular: '   Apri quel link sul telefono. Senza la chiave non mostra nulla.',
    compartir: '   Chiunque abbia il link può vedere il tuo ufficio: condividilo solo in una rete fidata (per esempio Tailscale).',
    serve: '   Per HTTPS sul telefono: tailscale serve --bg {puerto}  →  https://{host}/',
    cerrar: '   Ctrl+C per chiudere.',
    sinCuentas: 'Non ho trovato ~/.claude, ~/.codex né ~/.gemini. Aggiungi un account con --account o nel file di configurazione (--help).',
    noPude: 'pets-office: non sono riuscito ad aprire l’ufficio: {porque}',
    ipAjena: 'l’IP {ip} non appartiene a questo computer',
  },
  ja: {
    ayuda: `Pets Office：AI コーディングエージェントがペットになってオフィスで働きます。
読み取り専用：エージェントのフォルダーに書き込んだり、何かを起動したりはしません。

使い方：pets-office [オプション]
${OPCIONES({
  port: 'ポート（4747。使用中なら次を試します）',
  host: 'スマホ用：その IP（例：Tailscale の IP）でだけ待ち受け、起動のたびに新しいキーを発行します。\n                          --host がなければ、このコンピューターでだけ応答します。',
  allowed: 'Host ヘッダーでこの名前も受け付けます（HTTPS 付きの `tailscale serve` 用）',
  account: 'アカウントを追加します。繰り返し指定できます。',
  ej: '例：',
  config: 'アカウント設定ファイル（既定 ~/.config/pets-office/config.json）',
  minutes: '直近 n 分以内に動きのあったセッションを表示（60）',
  lang: 'ターミナルとページの言語（既定はシステムの言語、なければ英語）',
  once: 'オフィスのスナップショットを JSON で出力して終了',
  version: 'バージョンを表示',
  help: 'このヘルプを表示',
})}
~/.claude、~/.codex、~/.gemini は自動で見つけます。config.json の例：
  { "cuentas": [ { "tipo": "claude", "carpeta": "~/.claude-b", "nombre": "Claude B", "mascota": "perro" } ] }
`,
    abierta: '🐾 Pets Office を開きました：{url}',
    soloAqui: '（このコンピューターのみ）',
    abreCelular: '   スマホでこのリンクを開いてください。キーがないと何も表示されません。',
    compartir: '   リンクを持つ人は誰でもオフィスを見られます。信頼できるネットワーク（例：Tailscale）でだけ共有してください。',
    serve: '   スマホで HTTPS を使うには：tailscale serve --bg {puerto}  →  https://{host}/',
    cerrar: '   Ctrl+C で終了。',
    sinCuentas: '~/.claude も ~/.codex も ~/.gemini も見つかりません。--account か設定ファイルでアカウントを追加してください（--help）。',
    noPude: 'pets-office：オフィスを開けませんでした：{porque}',
    ipAjena: 'IP {ip} はこのコンピューターのものではありません',
  },
};

export function f(s: string, vars: Record<string, string | number>): string {
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}
