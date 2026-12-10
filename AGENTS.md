# Reglas para quien programe en Pets Office (personas o agentes)

1. **Solo lectura.** Pets Office nunca escribe, mueve ni borra nada en las carpetas de los agentes (`~/.claude*`, `~/.codex`…), nunca instala hooks y nunca lanza ni detiene agentes. Las lecturas usan `fs.openSync(…, 'r')`.
2. **Solo en el equipo.** El servidor escucha en `127.0.0.1` y rechaza cabeceras `Host` ajenas. Abrirlo a la red (Tailscale) es **solo** con `--host <ip>` (escucha en esa IP y nada más) o con `--allowed-host <nombre>` (sigue en `127.0.0.1`, para `tailscale serve`), y siempre exige la llave que se genera al arrancar (la API responde 401 sin ella). Nunca `0.0.0.0`.
   La llave va en el enlace después del `#` y la página la manda en una cabecera: nunca en una cookie (llegaría a otros puertos de la misma IP). Sin llave, lo que llega por un proxy recibe 403.
   "Ocultar rutas y comandos" es solo para la pantalla (capturas): los datos llegan igual a la página. Con la casilla puesta no se ve ningún nombre propio en ninguna parte de la oficina: ni texto libre del agente, ni proyectos, ramas, apodos, cuentas propias, servidores MCP o modelos raros (alias o `•••`, en `src/web/privado.ts`; hay una prueba con sesiones trampa).
3. **Sin dependencias en ejecución.** El servidor usa solo módulos de Node. Las dependencias de desarrollo van con versión fija.
4. **Un adaptador por programa** (`src/server/adaptadores/`). El modelo (DeepSeek, Gemini…) es una etiqueta, no un adaptador.
5. **Datos falsos en las pruebas.** Nunca se copian sesiones reales al repo ni a las pruebas: tienen datos privados. Las pruebas arman un HOME temporal.
6. **Nada personal en el código:** ni rutas de una persona, ni nombres, ni correos. Hay una prueba que lo revisa; los datos propios se le pasan con `PETS_OFFICE_PRIVADO="regex"`, nunca escritos en el repo.
7. **Listo = `npm test` en verde.** Cada criterio de la ficha tiene su prueba en `test/`. Si se escapa un error, se agrega una prueba, no un paso.
8. **Textos en 6 idiomas** (en, es, pt-BR, zh-CN, it, ja), inglés por defecto: la página en `src/web/i18n.ts` y la terminal en `src/server/textos.ts`. Nunca un texto visible escrito suelto en el código (hay una prueba). Lo que viene de los datos (archivos, ramas, comandos, proyectos) no se traduce.
