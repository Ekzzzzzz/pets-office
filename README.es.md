# 🐾 Pets Office

[English](README.md) · **Español** · [Português](README.pt-BR.md) · [中文](README.zh-CN.md) · [Italiano](README.it.md) · [日本語](README.ja.md)

> Traducción del [README en inglés](README.md), que es el principal.

Una oficina en pixel art donde tus agentes de IA trabajan como mascotitas.
Pets Office mira tus sesiones de **Claude Code** (una o varias cuentas) de **Codex CLI** y de **Gemini CLI**, y te muestra quién trabaja, quién piensa, quién te espera, quién terminó y quién se quedó sin cupo.

![La oficina con 30 agentes en 6 proyectos (datos falsos)](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/escritorio.png)

![La oficina navideña en movimiento (datos falsos)](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/oficina-navidad.gif)

**Solo mira, nunca toca.** No instala hooks, no cambia tu configuración y no lanza ni detiene agentes. Solo lee los archivos de sesión que tus agentes ya escriben.

## Qué tiene
- **Un departamento por proyecto.** Cada uno se ve distinto y te dice su rama, cuántos trabajan, quién te espera y si algo falló.
- **Comportamientos que significan algo.** Humo en el monitor es un comando que falló; papeles volando, una racha de ediciones; las tazas vacías, cuánto lleva el encargo. Nada es al azar (mira [Qué significa lo que hacen](#qué-significa-lo-que-hacen)).
- **Una empresa de verdad:** el despacho del CEO (tú, el pingüino con corona), un pasillo con ascensor, la cocina, el comedor y la sala de estar con ping-pong y una estación de carga con el cupo de cada cuenta.
- **Día y noche por tu hora local.** Atardece hacia las 18:00 y se encienden las lámparas y las pantallas; el día vuelve hacia las 06:00.
- **Seis idiomas:** English, Español, Português, 中文, Italiano y 日本語. Elige uno en la página (se recuerda) o usa `--lang`.
- **Desde el celular,** por Tailscale, con una llave que cambia en cada arranque ([tutorial](#verla-desde-el-celular)).
- **Hazla tuya.** Elige la mascota de cada programa entre 4 y vístela con 6 accesorios. El paquete navideño trae gorros de Papá Noel, bufandas, lucecitas y un arbolito. Se guarda en tu navegador; si no eliges nada, la oficina se ve como antes.
- **Sonido, apagado al abrir.** Campanitas suaves cuando empieza una tarea, termina o falla. El botón lo prende y la página lo recuerda; aun así, nada suena hasta que tocas la página en esa visita.
- **Rápida y liviana:** sin dependencias en ejecución; cada cuadro tarda menos de 1 ms en una laptop con 30 agentes.

## Requisitos
- **Node.js 20** o más nuevo (para armarla desde el código: 20.19+ o 22.12+).
- Claude Code, Codex CLI o Gemini CLI en el mismo equipo (Pets Office lee `~/.claude`, `~/.codex` y `~/.gemini`).
- Opcional, para el celular: [Tailscale](https://tailscale.com) en el equipo y en el celular.

## Empezar
```bash
npx pets-office
```
Abre <http://127.0.0.1:4747>. Por defecto solo responde en tu equipo.

## Instalar
```bash
npm install -g pets-office
pets-office --version   # 1.0.0
pets-office --help
```
<details><summary>Desde el código</summary>

```bash
git clone https://github.com/Ekzzzzzz/pets-office.git
cd pets-office
npm install
npm run build
npm pack
npm install -g ./pets-office-*.tgz
```
Después de clonar, corre `npm run build` una vez: `npm install` no arma `dist/`. El paquete se arma al empaquetarlo (`prepack`), así que instalarlo desde npm no corre ningún script.

`npm install -g github:Ekzzzzzz/pets-office` no funciona con las versiones actuales de npm: en una instalación global desde git, npm no instala las herramientas para armar el paquete. Usa el registro o los pasos de arriba.
</details>

### Opciones
| Opción | Qué hace |
|---|---|
| `--port, -p <n>` | Puerto (4747; si está ocupado, prueba el siguiente) |
| `--host <ip>` | Escucha **solo** en esa IP (por ejemplo, la de Tailscale), con una llave nueva en cada arranque |
| `--allowed-host <name>` | Acepta también este nombre de equipo (para `tailscale serve` con HTTPS) |
| `--account <type:folder[:name]>` | Suma una cuenta, p. ej. `--account "claude:~/.claude-b:Claude B"` (se puede repetir) |
| `--config <file>` | Archivo de cuentas (por defecto `~/.config/pets-office/config.json`) |
| `--minutes <n>` | Muestra sesiones con actividad en los últimos n minutos (60) |
| `--lang <en\|es\|pt-BR\|zh-CN\|it\|ja>` | Idioma de la terminal y el de la página por defecto |
| `--once` | Imprime la foto de la oficina en JSON y sale |

También acepta las opciones en español: `--puerto`, `--cuenta`, `--minutos`, `--una-vez`.

## Verla desde el celular
La forma segura es [Tailscale](https://tailscale.com): una red privada entre tus equipos. Pets Office nunca escucha en `0.0.0.0`.

**1. Ábrela en tu IP de Tailscale**
```bash
pets-office --host "$(tailscale ip -4)"
```
La terminal muestra un enlace con una **llave** (`#llave=…`). Ábrelo en el celular. Sin la llave la oficina no muestra ningún dato (`401`), y la llave cambia cada vez que Pets Office arranca.

**2. (Recomendado) Deja pasar solo a tu celular y solo a este puerto.**
En la consola de Tailscale → *Access controls*, una regla así:
```json
{ "action": "accept", "src": ["your-phone"], "dst": ["your-computer:4747"] }
```
La política que trae Tailscale deja pasar a todos los equipos a todos los puertos: esta regla solo cierra el paso si quitas o achicas esa regla general.

**3. Si el celular se queda cargando,**
```bash
tailscale debug prefs | grep ShieldsUp
```
tu equipo puede estar bloqueando las conexiones que llegan ("Shields up"). Si dice `true`, apágalo con `sudo tailscale set --shields-up=false` y deja la regla del paso 2 como candado.

**4. Opcional: HTTPS con `tailscale serve`.**
```bash
pets-office --allowed-host your-computer.your-tailnet.ts.net
tailscale serve --bg 4747
```
Algunos navegadores del celular avisan por el `http://`. Tailscale puede servir la oficina por HTTPS con un certificado de verdad. Abre el enlace `https://your-computer.your-tailnet.ts.net/#llave=…` que muestra la terminal. `--host` sigue funcionando igual.

<img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/celular-pantalla.png" width="260"> <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/luz-noche-390.png" width="260"> <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/celular-ficha.png" width="260">

## Cuentas
Encuentra solas `~/.claude`, `~/.codex`, `~/.gemini` y `$CLAUDE_CONFIG_DIR`. Para sumar otra cuenta, usa `--account` o `~/.config/pets-office/config.json`:
```json
{ "lang": "es", "cuentas": [ { "tipo": "claude", "carpeta": "~/.claude-b", "nombre": "Claude B", "mascota": "perro" } ] }
```
Mascotas: `gato`, `perro`, `pinguino`, `hamster`, `conejo`, `zorro`, `oso`, `panda`, `mapache`, `buho`, `pollito`, `rana`. En la página, **Hazla tuya** deja elegir entre 4 para cada programa.

## Qué significa lo que hacen
Cada comportamiento sale de un dato real de la sesión, nunca del azar:

| | Lo que ves | Qué significa |
|---|---|---|
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-herramienta-lee.png" width="150"> | **El monitor muestra el trabajo:** terminal verde (comando), código de colores (edita), página con lupa (lee), un mundo (internet), un organigrama y un avioncito (le pasa trabajo a un ayudante), un reloj de arena (espera a un ayudante). | La herramienta que usa ahora (`Bash`, `Edit`, `Read`, `WebSearch`, `Task`… en Claude; `exec_command`, `apply_patch`… en Codex). |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-error.png" width="150"> | **Sale humo del monitor**, la pantalla se pone roja y se rasca la cabeza (`?!`). | Le falló la última herramienta (un comando que salió con error). Se va cuando la siguiente sale bien. |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-racha.png" width="150"> | **Vuelan papeles** y un `×N` los cuenta. | 3 o más ediciones de archivos seguidas. |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-tazas.png" width="150"> | **Tazas vacías en la mesa**, una por media hora (hasta 4); pasada la hora y media, bosteza. | Cuánto lleva en el encargo actual. |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-cupo.png" width="150"> | **Una batería y una gota de sudor**; parpadea en rojo bajo el 10 %. | Su cupo pasó el 80 % (hoy solo Codex dice el %). |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-espera.png" width="150"> | **Levanta la mano y salta.** | Te espera hace más de 3 minutos. |
|  | **Duerme en su mesa, en gris, con Zzz.** | Sin cupo; se despierta con un estirón cuando vuelve. |
|  | **Una banderita en el monitor**, del color de su rama. | La rama de git (mismo color, misma rama; `main` va en gris). |

## Privacidad
- Pets Office no hace pedidos a internet por su cuenta y no tiene telemetría. Tus sesiones solo salen de tu equipo si la abres con `--host` o `--allowed-host`, y solo para quien tenga la llave.
- Solo **lee** archivos (`fs.openSync(…, 'r')`); nunca escribe en las carpetas de tus agentes.
- Por defecto solo responde en `127.0.0.1`, rechaza cabeceras `Host` ajenas (protege del DNS rebinding) y rechaza lo que llega por un proxy (cabeceras de reenvío, HTTP/1.0 o `Connection: close`). Abrirla a una red exige `--host` o `--allowed-host`, y una llave. Sin ellas no hay llave: nunca la pongas así detrás de un proxy o un túnel (Pets Office reconoce los proxys habituales, pero no todos, ni un túnel TCP simple).
- **Ocultar rutas y comandos** es solo para la pantalla (capturas, compartir pantalla): con la casilla puesta, ninguna parte de la oficina muestra un nombre propio. Los proyectos, las ramas, los agentes y las cuentas con nombre propio pasan a ser alias ("Proyecto 1", "Agente 2"), las herramientas desconocidas salen como "Una herramienta" o "Una herramienta MCP", los modelos raros como `•••`, y se esconden los comandos, las rutas, los pedidos y los mensajes. No protege ningún dato: la página recibe todo igual, y quien tenga la llave lo ve todo.
- La llave va en el enlace que muestra la terminal, después del `#`: el navegador nunca manda esa parte, así que no queda en los registros de un proxy. La página la guarda solo para esa dirección y ese puerto, sin cookie (una cookie les llegaría también a otros servicios del mismo equipo). Quien consiga ese enlace (o el registro de tu terminal) puede abrir la oficina hasta que reinicies Pets Office.

## Desarrollo
```bash
npm install
npm run build
npm test
npm run dev:web
node scripts/demo.mjs /tmp/fake-office && HOME=/tmp/fake-office node dist/cli.js
node scripts/capturas.mjs --tmp <folder>
```
Agrega `?hora=22:00` a la dirección de la página para verla a otra hora. Para sumar otro programa (OpenCode…), mira `src/server/adaptadores/tipo.ts`. Las reglas para quien programe (personas o agentes) están en [AGENTS.md](AGENTS.md).

## Licencia
[MIT](LICENSE)
