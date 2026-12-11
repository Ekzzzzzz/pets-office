<p align="center">
  <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/logo.png" alt="" width="96" height="96">
</p>
<h1 align="center">Pets Office</h1>
<p align="center">Una oficina en pixel art donde tus agentes de IA trabajan como mascotitas.</p>
<p align="center">
  <a href="https://www.npmjs.com/package/pets-office"><img src="https://img.shields.io/npm/v/pets-office?label=npm&amp;color=cb3837" alt="npm"></a>
  <img src="https://img.shields.io/badge/license-MIT-64748b" alt="MIT">
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A520-417e38" alt="Node.js ≥ 20">
  <a href="#plataformas"><img src="https://img.shields.io/badge/Linux%20probado-2765a4" alt="Linux probado"></a>
</p>
<p align="center">
  <a href="https://www.npmjs.com/package/pets-office">npm</a> · <a href="#capturas">Capturas</a> · <a href="#verla-desde-el-celular">Verla desde el celular</a> · <a href="#idiomas">Idiomas</a>
</p>

Pets Office mira tus sesiones de **Claude Code** (una o varias cuentas) de **Codex CLI** y de **Gemini CLI**, y te muestra quién trabaja, quién piensa, quién te espera, quién terminó y quién se quedó sin cupo.

**Solo mira, nunca toca.** No instala hooks, no cambia tu configuración y no lanza ni detiene agentes. Solo lee los archivos de sesión que tus agentes ya escriben.

## Conoce a las mascotas

![Las 12 mascotas, cada una con una muestra del gorro y la bufanda del paquete navideño.](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/mascotas.png)

## Plataformas

| Sistema | Aplicación web local con Node.js 20+ | `autostart` |
| --- | --- | --- |
| **Linux** | Desarrollado y probado en Fedora | Disponible con `systemd --user` |
| **macOS** | Debería funcionar · aún sin probar | Avisa que no está disponible y no hace cambios |
| **Windows** | Debería funcionar · aún sin probar | Avisa que no está disponible y no hace cambios |

Pets Office aplica permisos POSIX (`0600`) a la llave guardada en Linux y macOS. En Windows, el acceso depende de los permisos del sistema de archivos.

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
pets-office --version   # 1.2.0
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

<details>
<summary>Opciones</summary>

| Opción | Qué hace |
|---|---|
| `phone` | Enlace fijo para tu celular por `tailscale serve`, sin llave: solo entra tu usuario de Tailscale ([más abajo](#verla-desde-el-celular)) |
| `--owner <login>` | Modo celular: el usuario de Tailscale que entra (por defecto, el dueño de este equipo) |
| `--public-port <n>` | Modo celular: el puerto HTTPS de `tailscale serve` (4747) |
| `--port, -p <n>` | Puerto (4747; si está ocupado, prueba el siguiente). En modo celular, 4748 y siempre ese |
| `--host <ip>` | Escucha **solo** en esa IP (por ejemplo, la de Tailscale), con una llave fija |
| `--rotate` | Cambia la llave fija (`~/.config/pets-office/llave`): los enlaces viejos dejan de funcionar |
| `--allowed-host <name>` | Acepta también este nombre de equipo (para `tailscale serve` con HTTPS) |
| `--account <type:folder[:name]>` | Suma una cuenta, p. ej. `--account "claude:~/.claude-b:Claude B"` (se puede repetir) |
| `--config <file>` | Archivo de cuentas (por defecto `~/.config/pets-office/config.json`) |
| `--minutes <n>` | Muestra sesiones con actividad en los últimos n minutos (60) |
| `--lang <en\|es\|pt-BR\|zh-CN\|it\|ja>` | Idioma de la terminal y el de la página por defecto |
| `--once` | Imprime la foto de la oficina en JSON y sale |

También acepta las opciones en español: `--puerto`, `--cuenta`, `--minutos`, `--una-vez`.

</details>

## Capturas

![La oficina con 30 agentes en 6 proyectos (datos falsos)](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/escritorio.png)

<details>
<summary>La oficina navideña en movimiento</summary>

![La oficina navideña en movimiento (datos falsos)](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/oficina-navidad.gif)

</details>

## Qué tiene
- **Un departamento por proyecto.** Cada uno se ve distinto y te dice su rama, cuántos trabajan, quién te espera y si algo falló.
- **Comportamientos que significan algo.** Humo en el monitor es un comando que falló; papeles volando, una racha de ediciones; las tazas vacías, cuánto lleva el encargo. Nada es al azar (mira [Qué significa lo que hacen](#qué-significa-lo-que-hacen)).
- **Una empresa de verdad:** el despacho del CEO (tú, el pingüino con corona), un pasillo con ascensor, la cocina, el comedor y la sala de estar con ping-pong y una estación de carga con el cupo de cada cuenta.
- **Día y noche por tu hora local.** Atardece hacia las 18:00 y se encienden las lámparas y las pantallas; el día vuelve hacia las 06:00.
- **Seis idiomas:** English, Español, Português, 中文, Italiano y 日本語. Elige uno en la página (se recuerda) o usa `--lang`.
- **Desde el celular,** por Tailscale: un solo enlace fijo y sin llave, un código QR en la terminal y un ícono en la pantalla de inicio ([tutorial](#verla-desde-el-celular)).
- **Personaliza.** Cada cuenta, y tú como CEO, puede ser cualquiera de las 12 mascotas, con 13 accesorios (la corona y la tiara son solo del CEO, sea cual sea su mascota), y cada uno puede llevar el puesto que le escribas ("Revisor", "Mi asistente"). El paquete navideño trae gorros de Papá Noel, bufandas, lucecitas y un arbolito. Se guarda en tu navegador; si no eliges nada, la oficina se ve como antes.
- **Sonido, apagado al abrir.** Campanitas suaves cuando empieza una tarea, termina o falla. El botón lo prende y la página lo recuerda; aun así, nada suena hasta que tocas la página en esa visita.
- **Rápida y liviana:** sin dependencias en ejecución; cada cuadro tarda menos de 1 ms en una laptop con 30 agentes.

## Verla desde el celular

La forma segura es [Tailscale](https://tailscale.com): una red privada entre tus equipos. Pets Office nunca escucha en `0.0.0.0`. La forma fácil: un enlace fijo, sin llave, y un ícono en la pantalla de inicio.

<details>
<summary>Configurar Tailscale, el enlace fijo y el ícono de inicio</summary>

**1. Tailscale** en el equipo y en el celular, con la misma cuenta. En la consola de Tailscale → *DNS*, activa **HTTPS Certificates** (`tailscale serve` lo necesita).

**2. Abre el modo celular**
```bash
pets-office phone
```
Escucha solo en `127.0.0.1:4748`, lee de Tailscale el nombre y el dueño de este equipo (solo lectura) y muestra tu enlace, `https://your-computer.your-tailnet.ts.net:4747/`, con un código para escanear en el paso 4. Solo entra tu usuario de Tailscale (`--owner` elige otro); cualquier otro recibe `403`. El enlace no lleva llave, así que es el mismo después de cada reinicio.

**3. Una vez: publícalo con `tailscale serve`.** La primera vez, la terminal muestra este mismo comando. Pets Office nunca lo corre por ti:
```bash
tailscale serve --bg --https=4747 http://127.0.0.1:4748
tailscale serve status   # debería mostrar https://your-computer.your-tailnet.ts.net:4747 → http://127.0.0.1:4748
```
`--bg` lo mantiene después de reiniciar; `tailscale serve --https=4747 off` lo quita. ⚠️ El puerto 4747 con `--https` es menos común que el 443: compruébalo con `tailscale serve status` y abriendo el enlace. Si no abre, usa `--https=443` y `pets-office phone --public-port 443` (entonces tu regla de acceso tiene que permitir el puerto 443). Si otra cosa ya usa el puerto 4747 en tu IP de Tailscale (por ejemplo, una oficina vieja con `--host`), detenla antes.

**4. Escanea el código QR** con la cámara del iPhone, abre el enlace y luego Compartir → **Añadir a pantalla de inicio**. El ícono abre la oficina a pantalla completa, también después de reiniciar el equipo (mientras Pets Office esté corriendo).

**(Recomendado) Deja pasar solo a tu celular y solo a este puerto.** En la consola de Tailscale → *Access controls*, una regla así:
```json
{ "action": "accept", "src": ["your-phone"], "dst": ["your-computer:4747"] }
```
La política que trae Tailscale deja pasar a todos los equipos a todos los puertos: esta regla solo cierra el paso si quitas o achicas esa regla general.

**Si el celular se queda cargando,** tu equipo puede estar bloqueando las conexiones que llegan ("Shields up"):
```bash
tailscale debug prefs | grep ShieldsUp
```
Si dice `true`, apágalo con `sudo tailscale set --shields-up=false` y deja la regla de arriba como candado.

<details><summary>Opcional: que arranque sola (servicio de usuario de systemd, Linux)</summary>

Sale apagado: no se instala ni se arranca nada hasta que lo pidas. Con Pets Office instalada (`npm install -g pets-office`, no con `npx`), una línea lo enciende y otra lo apaga. `on` acepta las mismas opciones que `phone` (como `--owner`); agrega `--dry-run` para ver qué haría, y `autostart status` solo mira. Por ahora solo en Linux; en macOS y Windows lo dice y no cambia nada.
```bash
pets-office autostart on    # lo enciende: arranca con tu equipo, cada vez que inicias sesión
pets-office autostart off   # lo apaga y deja todo como estaba
```
Arranca cuando inicias sesión.
</details>

**Sin `serve`: `--host` y una llave fija**
```bash
pets-office --host "$(tailscale ip -4)"
```
La terminal muestra un enlace con una **llave** (`#llave=…`). Sin la llave la oficina no muestra ningún dato (`401`). La llave es fija (se guarda en `~/.config/pets-office/llave`), así que un marcador de Safari sigue funcionando después de reiniciar; `pets-office --rotate` la cambia. Para un ícono en la pantalla de inicio usa `phone`: la app de la pantalla de inicio no comparte el almacenamiento de Safari, así que no tendría la llave. `--allowed-host your-computer.your-tailnet.ts.net` con `tailscale serve --bg 4747` (una llave detrás de HTTPS en el puerto 443) sigue funcionando igual.

</details>

<img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/celular-pantalla.png" alt="La oficina en el celular" width="240"> <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/luz-noche-390.png" alt="La oficina de noche en el celular" width="240"> <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/celular-ficha.png" alt="La ficha de una mascota al tocarla" width="240">

## Cuentas
Encuentra solas `~/.claude`, `~/.codex`, `~/.gemini` y `$CLAUDE_CONFIG_DIR`. Para sumar otra cuenta, usa `--account` o `~/.config/pets-office/config.json`:
```json
{ "lang": "es", "cuentas": [ { "tipo": "claude", "carpeta": "~/.claude-b", "nombre": "Claude B", "mascota": "perro" } ] }
```
Mascotas: `gato`, `perro`, `pinguino`, `hamster`, `conejo`, `zorro`, `oso`, `panda`, `mapache`, `buho`, `pollito`, `rana`. En la página, **Personaliza** abre **Escoge tus personajes**, donde cada cuenta y el CEO pueden ser cualquiera de las 12 mascotas.

## Cómo lee Pets Office las sesiones

| Programa | Qué lee | Estados |
| --- | --- | --- |
| Claude Code | `<folder>/projects/*/*.jsonl`, `…/<session>/subagents/` | trabajando (usa una herramienta), pensando, te espera (fin de turno), terminó, sin cupo (error `rate_limit`) |
| Codex CLI | `<folder>/sessions/YYYY/MM/DD/*.jsonl` | trabajando (comando abierto), pensando, terminó (`task_complete`), sin cupo (`rate_limits`) |
| Gemini CLI | `<folder>/tmp/<project>/chats/session-*.jsonl` (y los antiguos `.json`) | trabajando (llamada a una herramienta en curso), pensando, te espera (fin de turno), terminó, sin cupo (error 429 o `RESOURCE_EXHAUSTED`; Gemini no informa el porcentaje de cupo) |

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
- Pets Office no hace pedidos a internet por su cuenta y no tiene telemetría. Tus sesiones solo salen de tu equipo si la abres con `pets-office phone` (solo para tu usuario de Tailscale), `--host` o `--allowed-host` (solo para quien tenga la llave).
- Solo **lee** archivos (`open` de solo lectura); nunca escribe en las carpetas de tus agentes. Cuando sirve la oficina, lo único que escribe la terminal es su propia llave, en `~/.config/pets-office/llave`. Los comandos explícitos `autostart on/off` gestionan la unidad de usuario de systemd de la aplicación. Con `phone` le hace a Tailscale dos preguntas de solo lectura (`tailscale status --json`, `tailscale serve status --json`) y nunca cambia Tailscale.
- Por defecto solo responde en `127.0.0.1`, rechaza cabeceras `Host` ajenas (protege del DNS rebinding) y rechaza lo que llega por un proxy (cabeceras de reenvío, HTTP/1.0 o `Connection: close`). Abrirla a una red exige siempre `phone`, `--host` o `--allowed-host`. Sin ellas no hay llave: nunca la pongas así detrás de un proxy o un túnel (Pets Office reconoce los proxys habituales, pero no todos, ni un túnel TCP simple).
- En modo celular confía en la cabecera `Tailscale-User-Login` que agrega `tailscale serve` (y que quita si la manda un navegador), solo en `127.0.0.1` y solo para tu usuario: todo lo demás recibe `403`. En Linux, además, comprueba que la conexión la abrió `tailscaled` (root) o tú, así que otro usuario de este equipo no puede mandar esa cabecera; en macOS y Windows no puede comprobarlo, así que ahí usa el modo celular solo en un equipo en el que no entra nadie más. Con `--host`, las cabeceras de Tailscale no abren nada.
- **Ocultar rutas y comandos** es solo para la pantalla (capturas, compartir pantalla): con la casilla puesta, ninguna parte de la oficina muestra un nombre propio. Los proyectos, las ramas, los agentes y las cuentas con nombre propio pasan a ser alias ("Proyecto 1", "Agente 2"), las herramientas desconocidas salen como "Una herramienta" o "Una herramienta MCP", los modelos raros como `•••`, y se esconden los comandos, las rutas, los pedidos y los mensajes. No protege ningún dato: la página recibe todo igual, y quien tenga la llave lo ve todo.
- La llave va en el enlace que muestra la terminal, después del `#`: el navegador nunca manda esa parte, así que no queda en los registros de un proxy. La página la guarda solo para esa dirección y ese puerto, sin cookie (una cookie les llegaría también a otros servicios del mismo equipo). La llave es fija: quien consiga ese enlace (o el registro de tu terminal) y llegue al puerto puede abrir la oficina hasta que corras `pets-office --rotate`.

## Desarrollo
```bash
npm install
npm run build
npm test
npm run dev:web
node scripts/demo.mjs /tmp/fake-office && HOME=/tmp/fake-office node dist/cli.js
node scripts/capturas.mjs --tmp <folder>
```

`node scripts/capturas-mascotas.mjs` — genera la galería de mascotas y el logo (requiere ImageMagick 7 con soporte SVG y una fuente sans serif).

Agrega `?hora=22:00` a la dirección de la página para verla a otra hora. Para sumar otro programa (OpenCode…), mira `src/server/adaptadores/tipo.ts`. Las reglas para quien programe (personas o agentes) están en [AGENTS.md](AGENTS.md).

## Idiomas

[English](https://github.com/Ekzzzzzz/pets-office/blob/main/README.md) · **Español** · [Português](https://github.com/Ekzzzzzz/pets-office/blob/main/README.pt-BR.md) · [中文](https://github.com/Ekzzzzzz/pets-office/blob/main/README.zh-CN.md) · [Italiano](https://github.com/Ekzzzzzz/pets-office/blob/main/README.it.md) · [日本語](https://github.com/Ekzzzzzz/pets-office/blob/main/README.ja.md)

> Traducción del [README en inglés](https://github.com/Ekzzzzzz/pets-office/blob/main/README.md), que es el principal.

## Licencia
[MIT](LICENSE)
