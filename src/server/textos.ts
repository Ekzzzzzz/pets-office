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
  phone                   ${o.phone}
  autostart on|off|status ${o.autostart}
  --owner <login>         ${o.owner}
  --public-port <n>       ${o.publico}
  --port, -p <n>          ${o.port}
  --host <ip>             ${o.host}
  --rotate                ${o.rotate}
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

export interface Textos {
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
  llaveFija: string; // {archivo}
  llaveRotada: string; // {archivo}
  celularLink: string; // {url}
  celularSolo: string; // {dueno}
  celularQr: string;
  serveListo: string;
  serveFalta: string; // {comando} {url} {puerto}
  serveNoSe: string; // {comando} {url} {puerto}
  sinTailscale: string;
  puertoOcupado: string; // {puerto}
  // `autostart on|off|status`
  arNoDisponible: string; // {sistema}
  arAjeno: string; // {archivo}
  arTemporal: string;
  arSimulado: string; // {archivo} {unidad} {pasos}
  arSimuladoApagar: string; // {archivo}
  arYaApagado: string;
  arEstadoApagado: string;
  arEstadoEncendido: string; // {detalle} {archivo} {comando}
  arSinSystemctl: string;
  arDetalle: string; // {habilitado} {activo}
  arSinSystemd: string;
  arYaEncendido: string;
  arFallo: string; // {paso} {porque}
  arActualizado: string; // {comando}
  arEncendido: string; // {archivo} {comando}
  arApagado: string; // {archivo}
}

const ESPAÑOL_OPC = {
  phone: 'Link fijo para el celular por `tailscale serve`, sin llave: solo entra tu usuario de\n                          Tailscale. Escucha SOLO en 127.0.0.1:4748 y muestra el link y un código QR.',
  owner: 'Modo celular: el usuario de Tailscale que entra (por defecto, el dueño de este equipo)',
  publico: 'Modo celular: el puerto HTTPS de `tailscale serve` (4747)',
  port: 'Puerto (4747; si está ocupado, prueba el siguiente). En el modo celular, 4748 y siempre ese',
  host: 'Para el celular sin `serve`: escucha SOLO en esa IP (por ejemplo, la de Tailscale) y pide\n                          una llave fija. Sin --host, solo responde en este equipo.',
  rotate: 'Cambia la llave fija (guardada en ~/.config/pets-office/llave): los enlaces viejos dejan de servir',
  allowed: 'Acepta también este nombre en la cabecera Host (para `tailscale serve`, con HTTPS)',
  account: 'Suma una cuenta. Se puede repetir.',
  ej: 'Ej.:',
  config: 'Archivo de cuentas (por defecto ~/.config/pets-office/config.json)',
  minutes: 'Muestra sesiones con actividad en los últimos n minutos (60)',
  lang: 'Idioma de la terminal y de la página (por defecto, el del sistema o inglés)',
  once: 'Imprime la foto de la oficina en JSON y sale',
  autostart: 'Arranque con el equipo (Linux, systemd --user), modo celular. Apagado por defecto.\n                          autostart on [opciones]: lo enciende; autostart off: lo apaga; autostart status: solo mira',
  version: 'Muestra la versión',
  help: 'Muestra esta ayuda',
};

export const TEXTOS: Record<Idioma, Textos> = {
  en: {
    ayuda: `Pets Office: your AI coding agents working as little pets in an office.
Read-only: it never writes to your agents' folders and never launches anything.

Usage: pets-office [phone] [options]
${OPCIONES({
  phone: 'Fixed link for your phone through `tailscale serve`, with no key: only your Tailscale\n                          login gets in. Listens ONLY on 127.0.0.1:4748 and shows the link and a QR code.',
  owner: 'Phone mode: the Tailscale login that gets in (default: the owner of this computer)',
  publico: 'Phone mode: the HTTPS port of `tailscale serve` (4747)',
  port: 'Port (4747; if it is busy, tries the next one). In phone mode, 4748 and always that one',
  host: 'For your phone without `serve`: listen ONLY on that IP (for example, your Tailscale IP)\n                          and ask for a fixed key. Without --host, it only answers on this computer.',
  rotate: 'Change the fixed key (saved in ~/.config/pets-office/llave): old links stop working',
  allowed: 'Also accept this name in the Host header (for `tailscale serve`, with HTTPS)',
  account: 'Add an account. Can be repeated.',
  ej: 'e.g.',
  config: 'Accounts file (default ~/.config/pets-office/config.json)',
  minutes: 'Show sessions active in the last n minutes (60)',
  lang: 'Language for the terminal and the page (default: your system language, or English)',
  once: 'Print the office snapshot as JSON and exit',
  autostart: 'Start with this computer (Linux, systemd --user), phone mode. Off by default.\n                          autostart on [options]: turn it on; autostart off: turn it off; autostart status: only look',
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
    llaveFija: '   The key is fixed (saved in {archivo}), so a bookmark keeps working. --rotate changes it.',
    llaveRotada: '🔑 New key saved in {archivo}: old links no longer work here. Close any other Pets Office still running (it keeps the old key until then).',
    celularLink: '📱 Your phone link (always the same): {url}',
    celularSolo: '   Only {dueno} gets in, through Tailscale. The link carries no key.',
    celularQr: '   Point your iPhone camera at this code, open the link, then Share → Add to Home Screen:',
    serveListo: '   ✓ tailscale serve is ready.',
    serveFalta: '   One step left, only once: paste this in a terminal (Pets Office does not run it for you):\n     {comando}\n   Check it with: tailscale serve status   (it should show {url} → http://127.0.0.1:{puerto})',
    serveNoSe: '   I could not ask Tailscale whether serve is set up. If it is not, paste this once in a terminal:\n     {comando}\n   Check it with: tailscale serve status   (it should show {url} → http://127.0.0.1:{puerto})',
    sinTailscale: 'phone mode needs Tailscale running on this computer (or give --owner <your Tailscale login> and --allowed-host <this-computer.your-tailnet.ts.net>)',
    puertoOcupado: 'port {puerto} is busy (is Pets Office already running?). `tailscale serve` points to that port, so I do not try another one',
    arNoDisponible: 'Autostart is not available yet on {sistema}: for now it only works on Linux (systemd --user). Nothing was changed.',
    arAjeno: '{archivo} exists but Pets Office did not create it, so I do not touch it.',
    arTemporal: 'this copy runs from a temporary folder (npx) that gets deleted, so a service could not find it. Install it first with `npm install -g pets-office` and run `pets-office autostart on` again.',
    arSimulado: 'Dry run: nothing was written or started. Pets Office would save {archivo}:\n\n{unidad}\nand then run (systemctl --user): {pasos}.',
    arSimuladoApagar: 'Dry run: nothing was changed. Pets Office would stop the service, delete {archivo} and reload systemd.',
    arYaApagado: 'Autostart was already off. Nothing changed.',
    arEstadoApagado: 'Autostart: OFF (the default). Turn it on with: pets-office autostart on',
    arEstadoEncendido: 'Autostart: ON ({detalle})\n   File: {archivo}\n   Runs: {comando}\n   Turn it off with: pets-office autostart off',
    arSinSystemctl: 'systemctl did not answer',
    arDetalle: 'enabled: {habilitado}, running: {activo}',
    arSinSystemd: '`systemctl --user` does not answer: autostart needs systemd with a user session (a normal Linux login). Nothing was changed.',
    arYaEncendido: 'Autostart was already on with these options. Nothing changed.',
    arFallo: 'autostart stopped at `{paso}`: {porque}',
    arActualizado: '✓ Autostart was already on: I updated it and restarted it.\n   Runs: {comando}\n   Turn it off with: pets-office autostart off',
    arEncendido: '✓ Autostart is ON: Pets Office (phone mode) is running now and will start every time you log in.\n   File: {archivo}\n   Runs: {comando}\n   Turn it off with: pets-office autostart off',
    arApagado: '✓ Autostart is OFF: the service is stopped and {archivo} is deleted.',
  },
  es: {
    ayuda: `Pets Office: tus agentes de IA trabajando como mascotitas en una oficina.
Solo mira: nunca escribe en las carpetas de tus agentes ni lanza nada.

Uso: pets-office [phone] [opciones]
${OPCIONES(ESPAÑOL_OPC)}
Encuentra solas ~/.claude, ~/.codex y ~/.gemini. Ejemplo de config.json:
  { "cuentas": [ { "tipo": "claude", "carpeta": "~/.claude-b", "nombre": "Claude B", "mascota": "perro" } ] }
También acepta las opciones en español: celular, arranque (activar|desactivar|estado), --dueno, --puerto-publico, --puerto, --rotar, --cuenta, --minutos, --una-vez, --simular.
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
    llaveFija: '   La llave es fija (guardada en {archivo}): un marcador sigue sirviendo. --rotar la cambia.',
    llaveRotada: '🔑 Llave nueva guardada en {archivo}: aquí los enlaces viejos ya no sirven. Cierra cualquier otra Pets Office abierta (sigue con la llave vieja hasta entonces).',
    celularLink: '📱 Tu link del celular (siempre el mismo): {url}',
    celularSolo: '   Solo entra {dueno}, por Tailscale. El link no lleva llave.',
    celularQr: '   Apunta la cámara del iPhone a este código, abre el link y luego Compartir → Añadir a pantalla de inicio:',
    serveListo: '   ✓ tailscale serve está listo.',
    serveFalta: '   Falta un paso, una sola vez: pega esto en una terminal (Pets Office no lo corre por ti):\n     {comando}\n   Compruébalo con: tailscale serve status   (tiene que mostrar {url} → http://127.0.0.1:{puerto})',
    serveNoSe: '   No pude preguntarle a Tailscale si serve está listo. Si no lo está, pega esto una vez en una terminal:\n     {comando}\n   Compruébalo con: tailscale serve status   (tiene que mostrar {url} → http://127.0.0.1:{puerto})',
    sinTailscale: 'el modo celular necesita Tailscale andando en este equipo (o da --owner <tu usuario de Tailscale> y --allowed-host <este-equipo.tu-red.ts.net>)',
    puertoOcupado: 'el puerto {puerto} está ocupado (¿Pets Office ya está abierta?). `tailscale serve` apunta a ese puerto, así que no pruebo otro',
    arNoDisponible: 'El arranque con el equipo todavía no está disponible en {sistema}: por ahora solo funciona en Linux (systemd --user). No se cambió nada.',
    arAjeno: '{archivo} existe pero Pets Office no lo creó, así que no lo toco.',
    arTemporal: 'esta copia corre desde una carpeta temporal (npx) que se borra, y el servicio no la encontraría. Instálala antes con `npm install -g pets-office` y corre `pets-office autostart on` otra vez.',
    arSimulado: 'Simulación: no se escribió ni se arrancó nada. Pets Office guardaría {archivo}:\n\n{unidad}\ny luego correría (systemctl --user): {pasos}.',
    arSimuladoApagar: 'Simulación: no se cambió nada. Pets Office detendría el servicio, borraría {archivo} y recargaría systemd.',
    arYaApagado: 'El arranque con el equipo ya estaba apagado. No cambió nada.',
    arEstadoApagado: 'Arranque con el equipo: APAGADO (lo normal). Para encenderlo: pets-office autostart on',
    arEstadoEncendido: 'Arranque con el equipo: ENCENDIDO ({detalle})\n   Archivo: {archivo}\n   Corre: {comando}\n   Para apagarlo: pets-office autostart off',
    arSinSystemctl: 'systemctl no respondió',
    arDetalle: 'habilitado: {habilitado}, corriendo: {activo}',
    arSinSystemd: '`systemctl --user` no responde: el arranque con el equipo necesita systemd con una sesión de usuario (un inicio de sesión normal de Linux). No se cambió nada.',
    arYaEncendido: 'El arranque con el equipo ya estaba encendido con estas opciones. No cambió nada.',
    arFallo: 'el arranque con el equipo se detuvo en `{paso}`: {porque}',
    arActualizado: '✓ El arranque con el equipo ya estaba encendido: lo actualicé y lo reinicié.\n   Corre: {comando}\n   Para apagarlo: pets-office autostart off',
    arEncendido: '✓ Arranque con el equipo ENCENDIDO: Pets Office (modo celular) corre ahora y arrancará cada vez que inicies sesión.\n   Archivo: {archivo}\n   Corre: {comando}\n   Para apagarlo: pets-office autostart off',
    arApagado: '✓ Arranque con el equipo APAGADO: el servicio está detenido y {archivo} se borró.',
  },
  'pt-BR': {
    ayuda: `Pets Office: seus agentes de IA trabalhando como mascotinhos em um escritório.
Só observa: nunca escreve nas pastas dos seus agentes nem inicia nada.

Uso: pets-office [phone] [opções]
${OPCIONES({
  phone: 'Link fixo para o celular via `tailscale serve`, sem chave: só entra o seu login do\n                          Tailscale. Escuta SÓ em 127.0.0.1:4748 e mostra o link e um QR code.',
  owner: 'Modo celular: o login do Tailscale que entra (padrão: o dono deste computador)',
  publico: 'Modo celular: a porta HTTPS do `tailscale serve` (4747)',
  port: 'Porta (4747; se estiver ocupada, tenta a próxima). No modo celular, 4748 e sempre essa',
  host: 'Para o celular sem `serve`: escuta SÓ nesse IP (por exemplo, o do Tailscale) e pede uma\n                          chave fixa. Sem --host, só responde neste computador.',
  rotate: 'Troca a chave fixa (salva em ~/.config/pets-office/llave): os links antigos param de funcionar',
  allowed: 'Aceita também este nome no cabeçalho Host (para `tailscale serve`, com HTTPS)',
  account: 'Adiciona uma conta. Pode repetir.',
  ej: 'Ex.:',
  config: 'Arquivo de contas (padrão ~/.config/pets-office/config.json)',
  minutes: 'Mostra sessões com atividade nos últimos n minutos (60)',
  lang: 'Idioma do terminal e da página (padrão: o do sistema, ou inglês)',
  once: 'Imprime o retrato do escritório em JSON e sai',
  autostart: 'Iniciar com o computador (Linux, systemd --user), modo celular. Desligado por padrão.\n                          autostart on [opções]: liga; autostart off: desliga; autostart status: só olha',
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
    llaveFija: '   A chave é fixa (salva em {archivo}): um favorito continua funcionando. --rotate a troca.',
    llaveRotada: '🔑 Chave nova salva em {archivo}: aqui os links antigos não funcionam mais. Feche qualquer outro Pets Office aberto (ele mantém a chave antiga até lá).',
    celularLink: '📱 Seu link do celular (sempre o mesmo): {url}',
    celularSolo: '   Só {dueno} entra, pelo Tailscale. O link não leva chave.',
    celularQr: '   Aponte a câmera do iPhone para este código, abra o link e depois Compartilhar → Adicionar à Tela de Início:',
    serveListo: '   ✓ tailscale serve está pronto.',
    serveFalta: '   Falta um passo, só uma vez: cole isto em um terminal (o Pets Office não roda por você):\n     {comando}\n   Confira com: tailscale serve status   (deve mostrar {url} → http://127.0.0.1:{puerto})',
    serveNoSe: '   Não consegui perguntar ao Tailscale se o serve está pronto. Se não estiver, cole isto uma vez em um terminal:\n     {comando}\n   Confira com: tailscale serve status   (deve mostrar {url} → http://127.0.0.1:{puerto})',
    sinTailscale: 'o modo celular precisa do Tailscale rodando neste computador (ou passe --owner <seu login do Tailscale> e --allowed-host <este-computador.sua-rede.ts.net>)',
    puertoOcupado: 'a porta {puerto} está ocupada (o Pets Office já está aberto?). O `tailscale serve` aponta para essa porta, então não tento outra',
    arNoDisponible: 'A inicialização com o computador ainda não está disponível no {sistema}: por enquanto só funciona no Linux (systemd --user). Nada foi alterado.',
    arAjeno: '{archivo} existe, mas o Pets Office não o criou, então não mexo nele.',
    arTemporal: 'esta cópia roda de uma pasta temporária (npx) que é apagada, e o serviço não a encontraria. Instale antes com `npm install -g pets-office` e rode `pets-office autostart on` de novo.',
    arSimulado: 'Simulação: nada foi escrito nem iniciado. O Pets Office salvaria {archivo}:\n\n{unidad}\ne depois rodaria (systemctl --user): {pasos}.',
    arSimuladoApagar: 'Simulação: nada foi alterado. O Pets Office pararia o serviço, apagaria {archivo} e recarregaria o systemd.',
    arYaApagado: 'A inicialização com o computador já estava desligada. Nada mudou.',
    arEstadoApagado: 'Inicialização com o computador: DESLIGADA (o padrão). Para ligar: pets-office autostart on',
    arEstadoEncendido: 'Inicialização com o computador: LIGADA ({detalle})\n   Arquivo: {archivo}\n   Roda: {comando}\n   Para desligar: pets-office autostart off',
    arSinSystemctl: 'o systemctl não respondeu',
    arDetalle: 'habilitado: {habilitado}, rodando: {activo}',
    arSinSystemd: '`systemctl --user` não responde: a inicialização com o computador precisa do systemd com uma sessão de usuário (um login normal do Linux). Nada foi alterado.',
    arYaEncendido: 'A inicialização com o computador já estava ligada com estas opções. Nada mudou.',
    arFallo: 'a inicialização com o computador parou em `{paso}`: {porque}',
    arActualizado: '✓ A inicialização com o computador já estava ligada: atualizei e reiniciei.\n   Roda: {comando}\n   Para desligar: pets-office autostart off',
    arEncendido: '✓ Inicialização com o computador LIGADA: o Pets Office (modo celular) está rodando agora e vai iniciar toda vez que você entrar na sessão.\n   Arquivo: {archivo}\n   Roda: {comando}\n   Para desligar: pets-office autostart off',
    arApagado: '✓ Inicialização com o computador DESLIGADA: o serviço está parado e {archivo} foi apagado.',
  },
  'zh-CN': {
    ayuda: `Pets Office：你的 AI 编程智能体化身小宠物，在办公室里工作。
只读：从不写入智能体的文件夹，也从不启动任何东西。

用法：pets-office [phone] [选项]
${OPCIONES({
  phone: '通过 `tailscale serve` 提供给手机的固定链接，无需密钥：只有你的 Tailscale 账号能进入。\n                          只在 127.0.0.1:4748 上监听，并显示链接和二维码。',
  owner: '手机模式：允许进入的 Tailscale 账号（默认：本机的所有者）',
  publico: '手机模式：`tailscale serve` 的 HTTPS 端口（4747）',
  port: '端口（4747；被占用时尝试下一个）。手机模式下为 4748，且固定不变',
  host: '不用 `serve` 的手机访问：只在该 IP 上监听（例如 Tailscale 的 IP），并要求固定密钥。\n                          不加 --host 时只在本机响应。',
  rotate: '更换固定密钥（保存在 ~/.config/pets-office/llave）：旧链接将失效',
  allowed: '同时接受 Host 头中的这个名字（用于 `tailscale serve`，支持 HTTPS）',
  account: '添加一个账号，可重复使用。',
  ej: '例：',
  config: '账号配置文件（默认 ~/.config/pets-office/config.json）',
  minutes: '显示最近 n 分钟内有活动的会话（60）',
  lang: '终端和页面的语言（默认跟随系统，否则英语）',
  once: '以 JSON 打印办公室快照后退出',
  autostart: '随电脑开机自启（Linux，systemd --user），手机模式。默认关闭。\n                          autostart on [选项]：开启；autostart off：关闭；autostart status：只查看',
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
    llaveFija: '   密钥是固定的（保存在 {archivo}），书签会一直有效。用 --rotate 更换。',
    llaveRotada: '🔑 新密钥已保存到 {archivo}：这里的旧链接已失效。请关闭其他仍在运行的 Pets Office（在那之前它仍使用旧密钥）。',
    celularLink: '📱 你的手机链接（始终不变）：{url}',
    celularSolo: '   只有 {dueno} 能通过 Tailscale 进入。链接里不带密钥。',
    celularQr: '   用 iPhone 相机对准这个二维码，打开链接，然后点 分享 → 添加到主屏幕：',
    serveListo: '   ✓ tailscale serve 已就绪。',
    serveFalta: '   还差一步，只需一次：把这行粘贴到终端里（Pets Office 不会替你运行）：\n     {comando}\n   用这个检查：tailscale serve status   （应显示 {url} → http://127.0.0.1:{puerto}）',
    serveNoSe: '   无法向 Tailscale 确认 serve 是否已设置。如果没有，请在终端里粘贴一次：\n     {comando}\n   用这个检查：tailscale serve status   （应显示 {url} → http://127.0.0.1:{puerto}）',
    sinTailscale: '手机模式需要本机正在运行 Tailscale（或者提供 --owner <你的 Tailscale 账号> 和 --allowed-host <本机.你的网络.ts.net>）',
    puertoOcupado: '端口 {puerto} 已被占用（Pets Office 是否已经在运行？）。`tailscale serve` 指向这个端口，所以不会尝试其他端口',
    arNoDisponible: '{sistema} 上暂不支持开机自启：目前只支持 Linux（systemd --user）。没有做任何更改。',
    arAjeno: '{archivo} 已存在，但不是 Pets Office 创建的，所以我不会动它。',
    arTemporal: '当前这份程序运行在会被删除的临时文件夹（npx）里，服务找不到它。请先用 `npm install -g pets-office` 安装，再重新运行 `pets-office autostart on`。',
    arSimulado: '试运行：没有写入或启动任何东西。Pets Office 会保存 {archivo}：\n\n{unidad}\n然后运行（systemctl --user）：{pasos}。',
    arSimuladoApagar: '试运行：没有做任何更改。Pets Office 会停止服务、删除 {archivo} 并重新加载 systemd。',
    arYaApagado: '开机自启本来就是关闭的，没有任何变化。',
    arEstadoApagado: '开机自启：已关闭（默认）。开启方式：pets-office autostart on',
    arEstadoEncendido: '开机自启：已开启（{detalle}）\n   文件：{archivo}\n   运行：{comando}\n   关闭方式：pets-office autostart off',
    arSinSystemctl: 'systemctl 没有响应',
    arDetalle: '已启用：{habilitado}，运行中：{activo}',
    arSinSystemd: '`systemctl --user` 没有响应：开机自启需要带用户会话的 systemd（正常的 Linux 登录）。没有做任何更改。',
    arYaEncendido: '开机自启本来就已用这些选项开启，没有任何变化。',
    arFallo: '开机自启停在 `{paso}`：{porque}',
    arActualizado: '✓ 开机自启本来就已开启：我已更新并重启。\n   运行：{comando}\n   关闭方式：pets-office autostart off',
    arEncendido: '✓ 开机自启已开启：Pets Office（手机模式）现在正在运行，每次登录时都会启动。\n   文件：{archivo}\n   运行：{comando}\n   关闭方式：pets-office autostart off',
    arApagado: '✓ 开机自启已关闭：服务已停止，{archivo} 已删除。',
  },
  it: {
    ayuda: `Pets Office: i tuoi agenti di IA al lavoro come animaletti in un ufficio.
Solo lettura: non scrive mai nelle cartelle dei tuoi agenti e non avvia nulla.

Uso: pets-office [phone] [opzioni]
${OPCIONES({
  phone: 'Link fisso per il telefono tramite `tailscale serve`, senza chiave: entra solo il tuo login\n                          Tailscale. Ascolta SOLO su 127.0.0.1:4748 e mostra il link e un codice QR.',
  owner: 'Modalità telefono: il login Tailscale che entra (predefinito: il proprietario di questo computer)',
  publico: 'Modalità telefono: la porta HTTPS di `tailscale serve` (4747)',
  port: 'Porta (4747; se è occupata, prova la successiva). In modalità telefono, 4748 e sempre quella',
  host: 'Per il telefono senza `serve`: ascolta SOLO su quell’IP (per esempio quello di Tailscale) e\n                          chiede una chiave fissa. Senza --host risponde solo su questo computer.',
  rotate: 'Cambia la chiave fissa (salvata in ~/.config/pets-office/llave): i link vecchi smettono di funzionare',
  allowed: 'Accetta anche questo nome nell’intestazione Host (per `tailscale serve`, con HTTPS)',
  account: 'Aggiunge un account. Si può ripetere.',
  ej: 'Es.:',
  config: 'File degli account (predefinito ~/.config/pets-office/config.json)',
  minutes: 'Mostra le sessioni attive negli ultimi n minuti (60)',
  lang: 'Lingua del terminale e della pagina (predefinita: quella del sistema, o l’inglese)',
  once: 'Stampa l’istantanea dell’ufficio in JSON ed esce',
  autostart: 'Avvio con il computer (Linux, systemd --user), modalità telefono. Spento di default.\n                          autostart on [opzioni]: lo accende; autostart off: lo spegne; autostart status: solo guarda',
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
    llaveFija: '   La chiave è fissa (salvata in {archivo}): un segnalibro continua a funzionare. --rotate la cambia.',
    llaveRotada: '🔑 Nuova chiave salvata in {archivo}: qui i link vecchi non funzionano più. Chiudi ogni altro Pets Office ancora aperto (fino ad allora tiene la chiave vecchia).',
    celularLink: '📱 Il link per il telefono (sempre lo stesso): {url}',
    celularSolo: '   Entra solo {dueno}, tramite Tailscale. Il link non contiene chiavi.',
    celularQr: '   Inquadra questo codice con la fotocamera dell’iPhone, apri il link e poi Condividi → Aggiungi alla schermata Home:',
    serveListo: '   ✓ tailscale serve è pronto.',
    serveFalta: '   Manca un passo, una volta sola: incolla questo in un terminale (Pets Office non lo esegue per te):\n     {comando}\n   Controlla con: tailscale serve status   (deve mostrare {url} → http://127.0.0.1:{puerto})',
    serveNoSe: '   Non sono riuscito a chiedere a Tailscale se serve è pronto. Se non lo è, incolla questo una volta in un terminale:\n     {comando}\n   Controlla con: tailscale serve status   (deve mostrare {url} → http://127.0.0.1:{puerto})',
    sinTailscale: 'la modalità telefono richiede Tailscale attivo su questo computer (oppure indica --owner <il tuo login Tailscale> e --allowed-host <questo-computer.tua-rete.ts.net>)',
    puertoOcupado: 'la porta {puerto} è occupata (Pets Office è già aperto?). `tailscale serve` punta a quella porta, quindi non ne provo un’altra',
    arNoDisponible: 'L’avvio con il computer non è ancora disponibile su {sistema}: per ora funziona solo su Linux (systemd --user). Non è stato cambiato nulla.',
    arAjeno: '{archivo} esiste ma non l’ha creato Pets Office, quindi non lo tocco.',
    arTemporal: 'questa copia gira da una cartella temporanea (npx) che viene cancellata, e il servizio non la troverebbe. Installala prima con `npm install -g pets-office` e rilancia `pets-office autostart on`.',
    arSimulado: 'Simulazione: non è stato scritto né avviato nulla. Pets Office salverebbe {archivo}:\n\n{unidad}\ne poi eseguirebbe (systemctl --user): {pasos}.',
    arSimuladoApagar: 'Simulazione: non è stato cambiato nulla. Pets Office fermerebbe il servizio, cancellerebbe {archivo} e ricaricherebbe systemd.',
    arYaApagado: 'L’avvio con il computer era già spento. Non è cambiato nulla.',
    arEstadoApagado: 'Avvio con il computer: SPENTO (il valore predefinito). Per accenderlo: pets-office autostart on',
    arEstadoEncendido: 'Avvio con il computer: ACCESO ({detalle})\n   File: {archivo}\n   Esegue: {comando}\n   Per spegnerlo: pets-office autostart off',
    arSinSystemctl: 'systemctl non ha risposto',
    arDetalle: 'abilitato: {habilitado}, in esecuzione: {activo}',
    arSinSystemd: '`systemctl --user` non risponde: l’avvio con il computer richiede systemd con una sessione utente (un normale login Linux). Non è stato cambiato nulla.',
    arYaEncendido: 'L’avvio con il computer era già acceso con queste opzioni. Non è cambiato nulla.',
    arFallo: 'l’avvio con il computer si è fermato a `{paso}`: {porque}',
    arActualizado: '✓ L’avvio con il computer era già acceso: l’ho aggiornato e riavviato.\n   Esegue: {comando}\n   Per spegnerlo: pets-office autostart off',
    arEncendido: '✓ Avvio con il computer ACCESO: Pets Office (modalità telefono) è in esecuzione ora e partirà a ogni accesso.\n   File: {archivo}\n   Esegue: {comando}\n   Per spegnerlo: pets-office autostart off',
    arApagado: '✓ Avvio con il computer SPENTO: il servizio è fermo e {archivo} è stato cancellato.',
  },
  ja: {
    ayuda: `Pets Office：AI コーディングエージェントがペットになってオフィスで働きます。
読み取り専用：エージェントのフォルダーに書き込んだり、何かを起動したりはしません。

使い方：pets-office [phone] [オプション]
${OPCIONES({
  phone: '`tailscale serve` 経由のスマホ用固定リンク（キー不要）：あなたの Tailscale アカウントだけが入れます。\n                          127.0.0.1:4748 でだけ待ち受け、リンクと QR コードを表示します。',
  owner: 'スマホモード：入れる Tailscale アカウント（既定はこのコンピューターの所有者）',
  publico: 'スマホモード：`tailscale serve` の HTTPS ポート（4747）',
  port: 'ポート（4747。使用中なら次を試します）。スマホモードでは 4748 で固定',
  host: '`serve` を使わないスマホ用：その IP（例：Tailscale の IP）でだけ待ち受け、固定キーを求めます。\n                          --host がなければ、このコンピューターでだけ応答します。',
  rotate: '固定キー（~/.config/pets-office/llave に保存）を変更します。古いリンクは使えなくなります',
  allowed: 'Host ヘッダーでこの名前も受け付けます（HTTPS 付きの `tailscale serve` 用）',
  account: 'アカウントを追加します。繰り返し指定できます。',
  ej: '例：',
  config: 'アカウント設定ファイル（既定 ~/.config/pets-office/config.json）',
  minutes: '直近 n 分以内に動きのあったセッションを表示（60）',
  lang: 'ターミナルとページの言語（既定はシステムの言語、なければ英語）',
  once: 'オフィスのスナップショットを JSON で出力して終了',
  autostart: 'パソコンと一緒に起動（Linux、systemd --user）、スマホモード。初期状態はオフ。\n                          autostart on [オプション]：オンにする、autostart off：オフにする、autostart status：確認だけ',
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
    llaveFija: '   キーは固定です（{archivo} に保存）。ブックマークはそのまま使えます。--rotate で変更できます。',
    llaveRotada: '🔑 新しいキーを {archivo} に保存しました。ここでは古いリンクは使えません。ほかに起動中の Pets Office があれば閉じてください（閉じるまでは古いキーのままです）。',
    celularLink: '📱 スマホ用リンク（いつも同じ）：{url}',
    celularSolo: '   Tailscale 経由で {dueno} だけが入れます。リンクにキーは含まれません。',
    celularQr: '   iPhone のカメラをこのコードに向けてリンクを開き、共有 → ホーム画面に追加：',
    serveListo: '   ✓ tailscale serve は準備できています。',
    serveFalta: '   あと 1 回だけの手順：これをターミナルに貼り付けてください（Pets Office は代わりに実行しません）：\n     {comando}\n   確認：tailscale serve status   （{url} → http://127.0.0.1:{puerto} と表示されれば OK）',
    serveNoSe: '   serve が設定済みか Tailscale に確認できませんでした。未設定なら、これを一度ターミナルに貼り付けてください：\n     {comando}\n   確認：tailscale serve status   （{url} → http://127.0.0.1:{puerto} と表示されれば OK）',
    sinTailscale: 'スマホモードには、このコンピューターで動いている Tailscale が必要です（または --owner <Tailscale のアカウント> と --allowed-host <このコンピューター.あなたのネットワーク.ts.net> を指定してください）',
    puertoOcupado: 'ポート {puerto} は使用中です（Pets Office がもう起動していませんか？）。`tailscale serve` はこのポートを指しているので、別のポートは試しません',
    arNoDisponible: '{sistema} では自動起動はまだ使えません。今のところ Linux（systemd --user）のみ対応です。何も変更していません。',
    arAjeno: '{archivo} はありますが Pets Office が作ったものではないので、触りません。',
    arTemporal: 'このコピーは削除される一時フォルダ（npx）から動いているため、サービスが見つけられません。先に `npm install -g pets-office` でインストールして、もう一度 `pets-office autostart on` を実行してください。',
    arSimulado: 'ドライラン：何も書き込まず、何も起動していません。Pets Office は {archivo} を保存します：\n\n{unidad}\nそのあと実行します（systemctl --user）：{pasos}。',
    arSimuladoApagar: 'ドライラン：何も変更していません。Pets Office はサービスを止め、{archivo} を削除し、systemd を再読み込みします。',
    arYaApagado: '自動起動はもともとオフでした。変更はありません。',
    arEstadoApagado: '自動起動：オフ（初期状態）。オンにするには：pets-office autostart on',
    arEstadoEncendido: '自動起動：オン（{detalle}）\n   ファイル：{archivo}\n   実行：{comando}\n   オフにするには：pets-office autostart off',
    arSinSystemctl: 'systemctl が応答しませんでした',
    arDetalle: '有効：{habilitado}、実行中：{activo}',
    arSinSystemd: '`systemctl --user` が応答しません。自動起動にはユーザーセッションのある systemd（通常の Linux ログイン）が必要です。何も変更していません。',
    arYaEncendido: '自動起動はもともとこのオプションでオンでした。変更はありません。',
    arFallo: '自動起動は `{paso}` で止まりました：{porque}',
    arActualizado: '✓ 自動起動はもともとオンでした。更新して再起動しました。\n   実行：{comando}\n   オフにするには：pets-office autostart off',
    arEncendido: '✓ 自動起動をオンにしました。Pets Office（スマホモード）がいま動いていて、ログインのたびに起動します。\n   ファイル：{archivo}\n   実行：{comando}\n   オフにするには：pets-office autostart off',
    arApagado: '✓ 自動起動をオフにしました。サービスを止め、{archivo} を削除しました。',
  },
};

export function f(s: string, vars: Record<string, string | number>): string {
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}
