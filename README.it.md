# 🐾 Pets Office

[English](README.md) · [Español](README.es.md) · [Português](README.pt-BR.md) · [中文](README.zh-CN.md) · **Italiano** · [日本語](README.ja.md)

> Traduzione del [README in inglese](README.md), che è quello principale.

Un ufficio in pixel art dove i tuoi agenti di IA lavorano come animaletti.
Pets Office osserva le tue sessioni di **Claude Code** (uno o più account) , di **Codex CLI** e di **Gemini CLI** e ti mostra chi lavora, chi pensa, chi ti aspetta, chi ha finito e chi ha esaurito la quota.

![L’ufficio con 30 agenti in 6 progetti (dati finti)](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/escritorio.png)

![L’ufficio natalizio in movimento (dati finti)](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/oficina-navidad.gif)

**Guarda soltanto, non tocca mai.** Non installa hook, non cambia le tue impostazioni e non avvia né ferma agenti. Legge solo i file di sessione che i tuoi agenti scrivono già.

## Funzionalità
- **Un reparto per progetto.** Ognuno ha il suo aspetto e mostra il branch, quanti lavorano, chi ti aspetta e se qualcosa è fallito.
- **Comportamenti che significano qualcosa.** Il fumo dal monitor è un comando fallito; i fogli che volano, una serie di modifiche; le tazze vuote, da quanto dura il compito. Niente è casuale.
- **Una vera azienda:** l’ufficio del CEO (tu, il pinguino con la corona), un corridoio con ascensore, la cucina, la sala pranzo e un salotto con ping-pong e una stazione di ricarica con la quota di ogni account.
- **Giorno e notte secondo l’ora locale.** Il sole tramonta verso le 18:00 e si accendono lampade e schermi; il giorno torna verso le 06:00.
- **Sei lingue:** English, Español, Português, 中文, Italiano e 日本語. Scegline una nella pagina (viene ricordata) o usa `--lang`.
- **Dal telefono,** tramite Tailscale, con una chiave che cambia a ogni avvio.
- **Falla tua.** Scegli l’animaletto di ogni programma tra 4 e vestilo con 6 accessori. Il pacchetto natalizio porta cappelli da Babbo Natale, sciarpe, lucine e un alberello. Resta salvato nel browser; se non scegli nulla, l’ufficio è come prima.
- **Suono, spento all’apertura.** Campanelle soffici quando un compito inizia, finisce o fallisce. Il pulsante lo accende e la pagina se lo ricorda; anche così, non suona nulla finché non tocchi la pagina in quella visita.
- **Veloce e leggero:** nessuna dipendenza a runtime; ogni fotogramma richiede meno di 1 ms su un portatile con 30 agenti.

## Requisiti
- **Node.js 20** o più recente (per compilarlo dal codice sorgente: 20.19+ o 22.12+).
- Claude Code, Codex CLI o Gemini CLI sullo stesso computer (Pets Office legge `~/.claude`, `~/.codex` e `~/.gemini`).
- Facoltativo, per il telefono: [Tailscale](https://tailscale.com) sul computer e sul telefono.

## Per iniziare
```bash
npx pets-office
```
Poi apri <http://127.0.0.1:4747>. Di base risponde solo su questo computer.

## Installazione
```bash
npm install -g pets-office
pets-office --version   # 1.0.0
pets-office --help
```
<details><summary>Dal codice sorgente</summary>

```bash
git clone https://github.com/Ekzzzzzz/pets-office.git
cd pets-office
npm install
npm run build
npm pack
npm install -g ./pets-office-*.tgz
```
Dopo aver clonato, esegui `npm run build` una volta: `npm install` non genera `dist/`. Il pacchetto viene costruito quando lo si impacchetta (`prepack`), quindi installarlo da npm non esegue nessuno script.

`npm install -g github:Ekzzzzzz/pets-office` non funziona con le versioni attuali di npm: in un’installazione globale da git, npm non installa gli strumenti di build del pacchetto. Usa il registro o i passi qui sopra.
</details>

### Opzioni
| Opzione | Cosa fa |
|---|---|
| `--port, -p <n>` | Porta (4747; se è occupata, prova la successiva) |
| `--host <ip>` | Ascolta **solo** su quell’IP (per esempio quello di Tailscale), con una chiave nuova a ogni avvio |
| `--allowed-host <name>` | Accetta anche questo nome di macchina (per `tailscale serve` con HTTPS) |
| `--account <type:folder[:name]>` | Aggiunge un account, es. `--account "claude:~/.claude-b:Claude B"` (ripetibile) |
| `--config <file>` | File degli account (predefinito `~/.config/pets-office/config.json`) |
| `--minutes <n>` | Mostra le sessioni attive negli ultimi n minuti (60) |
| `--lang <en\|es\|pt-BR\|zh-CN\|it\|ja>` | Lingua del terminale e predefinita della pagina |
| `--once` | Stampa l’istantanea dell’ufficio in JSON ed esce |

## Usalo dal telefono
Il modo sicuro è [Tailscale](https://tailscale.com): una rete privata tra i tuoi dispositivi. Pets Office non ascolta mai su `0.0.0.0`.

**1. Avvialo sul tuo IP di Tailscale**
```bash
pets-office --host "$(tailscale ip -4)"
```
Il terminale stampa un link con una **chiave** (`#llave=…`). Aprilo sul telefono. Senza la chiave l’ufficio non mostra nessun dato (`401`), e la chiave cambia a ogni avvio.

**2. (Consigliato) Consenti solo il tuo telefono, solo questa porta.**
Nella console di Tailscale → *Access controls*, una regola come questa:
```json
{ "action": "accept", "src": ["your-phone"], "dst": ["your-computer:4747"] }
```
La policy predefinita di Tailscale lascia raggiungere ogni porta da ogni dispositivo: questa regola limita l’accesso solo se rimuovi o restringi quella regola predefinita.

**3. Se il telefono va in timeout,**
```bash
tailscale debug prefs | grep ShieldsUp
```
il computer potrebbe bloccare le connessioni in entrata ("Shields up"). Se dice `true`, disattivalo con `sudo tailscale set --shields-up=false` e tieni la regola del passo 2 come lucchetto.

**4. Facoltativo: HTTPS con `tailscale serve`.**
```bash
pets-office --allowed-host your-computer.your-tailnet.ts.net
tailscale serve --bg 4747
```
Alcuni browser del telefono avvisano per `http://`. Tailscale può servire l’ufficio in HTTPS con un certificato vero. Apri il link `https://your-computer.your-tailnet.ts.net/#llave=…` stampato dal terminale. `--host` continua a funzionare.

<img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/celular-pantalla.png" width="260"> <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/luz-noche-390.png" width="260"> <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/celular-ficha.png" width="260">

## Account
Trova da solo `~/.claude`, `~/.codex`, `~/.gemini` e `$CLAUDE_CONFIG_DIR`. Per aggiungere un altro account usa `--account` o `~/.config/pets-office/config.json`:
```json
{ "lang": "it", "cuentas": [ { "tipo": "claude", "carpeta": "~/.claude-b", "nombre": "Claude B", "mascota": "perro" } ] }
```
Animaletti (`mascota`): `gato` (gatto), `perro` (cane), `pinguino`, `hamster` (criceto), `conejo` (coniglio), `zorro` (volpe), `oso` (orso), `panda`, `mapache` (procione), `buho` (gufo), `pollito` (pulcino), `rana` (rana). Nella pagina, **Falla tua** permette di sceglierne uno tra 4 per ogni programma.

## Cosa fanno gli animaletti
Ogni comportamento nasce da un dato reale della sessione, mai dal caso:

| | Cosa vedi | Cosa significa |
|---|---|---|
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-herramienta-lee.png" width="150"> | **Il monitor mostra il lavoro:** terminale verde (comando), codice colorato (modifica), pagina con lente (lettura), un globo (web), un organigramma e un aeroplanino (delega), una clessidra (aspetta un aiutante). | Lo strumento in uso ora (`Bash`, `Edit`, `Read`, `WebSearch`, `Task`… in Claude; `exec_command`, `apply_patch`… in Codex). |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-error.png" width="150"> | **Fumo dal monitor**, schermo rosso e si gratta la testa (`?!`). | L’ultimo strumento è fallito (un comando uscito con errore). Sparisce quando il successivo va bene. |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-racha.png" width="150"> | **Fogli che volano** e un contatore `×N`. | 3 o più modifiche ai file di fila. |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-tazas.png" width="150"> | **Tazze vuote sulla scrivania**, una ogni mezz’ora (fino a 4); dopo 90 minuti sbadiglia. | Il tempo passato sul compito attuale. |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-cupo.png" width="150"> | **Una batteria e una goccia di sudore**; lampeggia in rosso sotto il 10 %. | Quota oltre l’80 % (solo Codex indica la %). |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-espera.png" width="150"> | **Alza la mano e salta.** | Ti aspetta da più di 3 minuti. |
|  | **Dorme alla scrivania, in grigio, con Zzz.** | Quota esaurita; si sveglia stiracchiandosi quando torna. |
|  | **Una bandierina sul monitor**, del colore del suo branch. | Il branch di git (stesso colore, stesso branch; `main` è grigio). |

## Privacy
- Pets Office non fa richieste in rete di sua iniziativa e non ha telemetria. Le tue sessioni escono dal computer solo se lo apri con `--host` o `--allowed-host`, e solo per chi ha la chiave.
- **Legge** soltanto i file; non scrive mai nelle cartelle dei tuoi agenti.
- Di base risponde solo su `127.0.0.1`, rifiuta intestazioni `Host` estranee (protezione dal DNS rebinding) e rifiuta ciò che arriva da un proxy (intestazioni di inoltro, HTTP/1.0 o `Connection: close`). Aprirlo a una rete richiede sempre `--host` o `--allowed-host`, e una chiave. Senza di essi non c’è chiave: non metterlo mai così dietro un proxy o un tunnel (Pets Office riconosce i proxy più comuni, ma non tutti, né un semplice tunnel TCP).
- **Nascondi percorsi e comandi** serve solo per lo schermo (screenshot, condivisione dello schermo): con la casella attiva, nessuna parte dell’ufficio mostra un nome proprio. Progetti, branch, agenti e account con un nome proprio diventano alias ("Progetto 1", "Agente 2"), gli strumenti sconosciuti appaiono come "Uno strumento" o "Uno strumento MCP", i modelli strani come `•••`, e comandi, percorsi, richieste e messaggi vengono nascosti. Non protegge nessun dato: la pagina riceve tutto comunque, e chi ha la chiave vede tutto.
- La chiave è nel link stampato dal terminale, dopo il `#`: il browser non invia mai quella parte, quindi non finisce nei log di un proxy. La pagina la conserva solo per quell’indirizzo e quella porta, senza cookie (un cookie arriverebbe anche ad altri servizi dello stesso computer). Chi ottiene quel link (o il log del tuo terminale) può aprire l’ufficio finché non riavvii Pets Office.

## Sviluppo
```bash
npm install
npm run build
npm test
npm run dev:web
node scripts/demo.mjs /tmp/fake-office && HOME=/tmp/fake-office node dist/cli.js
node scripts/capturas.mjs --tmp <folder>
```
Aggiungi `?hora=22:00` all’indirizzo della pagina per vedere l’ufficio a un’altra ora. Per aggiungere un altro programma, vedi `src/server/adaptadores/tipo.ts`. Le regole per chi contribuisce sono in [AGENTS.md](AGENTS.md).

## Licenza
[MIT](LICENSE)
