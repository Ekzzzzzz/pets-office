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
- **Dal telefono,** tramite Tailscale: un solo link fisso e senza chiave, un codice QR nel terminale e un’icona nella schermata Home ([tutorial](#usalo-dal-telefono)).
- **Personalizza.** Ogni account, e tu come CEO, può essere uno qualsiasi dei 12 animaletti, con 13 accessori (la corona e il diadema sono solo del CEO, qualunque animaletto scelga), e ognuno può avere il ruolo che scrivi tu ("Revisore", "Il mio assistente"). Il pacchetto natalizio porta cappelli da Babbo Natale, sciarpe, lucine e un alberello. Resta salvato nel browser; se non scegli nulla, l’ufficio è come prima.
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
pets-office --version   # 1.2.0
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
| `phone` | Link fisso per il telefono tramite `tailscale serve`, senza chiave: entra solo il tuo login Tailscale ([più sotto](#usalo-dal-telefono)) |
| `--owner <login>` | Modalità telefono: il login Tailscale che può entrare (predefinito: il proprietario di questo computer) |
| `--public-port <n>` | Modalità telefono: la porta HTTPS di `tailscale serve` (4747) |
| `--port, -p <n>` | Porta (4747; se è occupata, prova la successiva). In modalità telefono, 4748 e sempre quella |
| `--host <ip>` | Ascolta **solo** su quell’IP (per esempio quello di Tailscale), con una chiave fissa |
| `--rotate` | Cambia la chiave fissa (`~/.config/pets-office/llave`): i link vecchi smettono di funzionare |
| `--allowed-host <name>` | Accetta anche questo nome di macchina (per `tailscale serve` con HTTPS) |
| `--account <type:folder[:name]>` | Aggiunge un account, es. `--account "claude:~/.claude-b:Claude B"` (ripetibile) |
| `--config <file>` | File degli account (predefinito `~/.config/pets-office/config.json`) |
| `--minutes <n>` | Mostra le sessioni attive negli ultimi n minuti (60) |
| `--lang <en\|es\|pt-BR\|zh-CN\|it\|ja>` | Lingua del terminale e predefinita della pagina |
| `--once` | Stampa l’istantanea dell’ufficio in JSON ed esce |

## Usalo dal telefono
Il modo sicuro è [Tailscale](https://tailscale.com): una rete privata tra i tuoi dispositivi. Pets Office non ascolta mai su `0.0.0.0`. Il modo facile: un link fisso, senza chiave, e un’icona nella schermata Home.

**1. Tailscale** sul computer e sul telefono, con lo stesso account. Nella console di Tailscale → *DNS*, attiva **HTTPS Certificates** (serve a `tailscale serve`).

**2. Avvia la modalità telefono**
```bash
pets-office phone
```
Ascolta solo su `127.0.0.1:4748`, legge da Tailscale il nome e il proprietario di questo computer (in sola lettura) e stampa il tuo link, `https://your-computer.your-tailnet.ts.net:4747/`, con un codice da inquadrare al passo 4. Entra solo il tuo login Tailscale (`--owner` ne sceglie un altro); chiunque altro riceve `403`. Il link non contiene la chiave, quindi resta uguale dopo ogni riavvio.

**3. Una volta sola: pubblicalo con `tailscale serve`.** La prima volta il terminale mostra esattamente questo comando. Pets Office non lo esegue mai al posto tuo:
```bash
tailscale serve --bg --https=4747 http://127.0.0.1:4748
tailscale serve status   # dovrebbe mostrare https://your-computer.your-tailnet.ts.net:4747 → http://127.0.0.1:4748
```
`--bg` lo mantiene dopo i riavvii; `tailscale serve --https=4747 off` lo rimuove. ⚠️ La porta 4747 con `--https` è meno comune della 443: verificala con `tailscale serve status` e aprendo il link. Se non si apre, usa `--https=443` e `pets-office phone --public-port 443` (allora la tua regola di accesso deve permettere la porta 443). Se qualcos’altro usa già la porta 4747 sul tuo IP di Tailscale (per esempio un vecchio ufficio con `--host`), fermalo prima.

**4. Inquadra il codice QR** con la fotocamera dell’iPhone, apri il link, poi Condividi → **Aggiungi alla schermata Home**. L’icona apre l’ufficio a schermo intero, anche dopo il riavvio del computer (finché Pets Office è in esecuzione).

**(Consigliato) Consenti solo il tuo telefono, solo questa porta.** Nella console di Tailscale → *Access controls*, una regola come questa:
```json
{ "action": "accept", "src": ["your-phone"], "dst": ["your-computer:4747"] }
```
La policy predefinita di Tailscale lascia raggiungere ogni porta da ogni dispositivo: questa regola limita l’accesso solo se rimuovi o restringi quella regola predefinita.

**Se il telefono va in timeout,** il computer potrebbe bloccare le connessioni in entrata ("Shields up"):
```bash
tailscale debug prefs | grep ShieldsUp
```
Se dice `true`, disattivalo con `sudo tailscale set --shields-up=false` e tieni la regola qui sopra come lucchetto.

<details><summary>Facoltativo: avvio automatico (servizio utente di systemd, Linux)</summary>

Parte spento: non si installa né si avvia nulla finché non lo chiedi. Con Pets Office installato (`npm install -g pets-office`, non con `npx`), una riga lo accende e un’altra lo spegne. `on` accetta le stesse opzioni di `phone` (come `--owner`); aggiungi `--dry-run` per vedere cosa farebbe, e `autostart status` guarda soltanto. Per ora solo Linux; su macOS e Windows lo dice e non cambia nulla.
```bash
pets-office autostart on    # lo accende: parte con il computer, a ogni accesso
pets-office autostart off   # lo spegne e lascia tutto com’era
```
Parte quando accedi.
</details>

**Senza `serve`: `--host` e una chiave fissa**
```bash
pets-office --host "$(tailscale ip -4)"
```
Il terminale stampa un link con una **chiave** (`#llave=…`). Senza la chiave l’ufficio non mostra nessun dato (`401`). La chiave è fissa (salvata in `~/.config/pets-office/llave`, leggibile solo da te), quindi un segnalibro di Safari continua a funzionare dopo i riavvii; `pets-office --rotate` la cambia. Per un’icona nella schermata Home usa `phone`: l’app della schermata Home non condivide lo spazio di archiviazione di Safari, quindi non avrebbe la chiave. `--allowed-host your-computer.your-tailnet.ts.net` con `tailscale serve --bg 4747` (una chiave dietro HTTPS sulla porta 443) continua a funzionare.

<img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/celular-pantalla.png" width="260"> <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/luz-noche-390.png" width="260"> <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/celular-ficha.png" width="260">

## Account
Trova da solo `~/.claude`, `~/.codex`, `~/.gemini` e `$CLAUDE_CONFIG_DIR`. Per aggiungere un altro account usa `--account` o `~/.config/pets-office/config.json`:
```json
{ "lang": "it", "cuentas": [ { "tipo": "claude", "carpeta": "~/.claude-b", "nombre": "Claude B", "mascota": "perro" } ] }
```
Animaletti (`mascota`): `gato` (gatto), `perro` (cane), `pinguino`, `hamster` (criceto), `conejo` (coniglio), `zorro` (volpe), `oso` (orso), `panda`, `mapache` (procione), `buho` (gufo), `pollito` (pulcino), `rana` (rana). Nella pagina, **Personalizza** apre il pannello **Scegli i tuoi personaggi**, dove ogni account e il CEO possono essere uno qualsiasi dei 12 animaletti.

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
- Pets Office non fa richieste in rete di sua iniziativa e non ha telemetria. Le tue sessioni escono dal computer solo se lo apri con `pets-office phone` (solo per il tuo login Tailscale), `--host` o `--allowed-host` (solo per chi ha la chiave).
- **Legge** soltanto i file (`open` in sola lettura); non scrive mai nelle cartelle dei tuoi agenti. L’unica cosa che scrive è la sua chiave, in `~/.config/pets-office/llave`. Con `phone` fa a Tailscale due domande in sola lettura (`tailscale status --json`, `tailscale serve status --json`) e non modifica mai Tailscale.
- Di base risponde solo su `127.0.0.1`, rifiuta intestazioni `Host` estranee (protezione dal DNS rebinding) e rifiuta ciò che arriva da un proxy (intestazioni di inoltro, HTTP/1.0 o `Connection: close`). Aprirlo a una rete richiede sempre `phone`, `--host` o `--allowed-host`. Senza di essi non c’è chiave: non metterlo mai così dietro un proxy o un tunnel (Pets Office riconosce i proxy più comuni, ma non tutti, né un semplice tunnel TCP).
- In modalità telefono si fida dell’intestazione `Tailscale-User-Login` che aggiunge `tailscale serve` (e che toglie se la manda un browser), solo su `127.0.0.1` e solo per il tuo login: tutto il resto riceve `403`. Su Linux controlla anche che la connessione l’abbia aperta `tailscaled` (root) o tu, quindi un altro utente di questo computer non può inviare quell’intestazione; su macOS e Windows non può controllarlo, quindi lì usa la modalità telefono solo su un computer a cui non accede nessun altro. Con `--host`, le intestazioni di Tailscale non aprono nulla.
- **Nascondi percorsi e comandi** serve solo per lo schermo (screenshot, condivisione dello schermo): con la casella attiva, nessuna parte dell’ufficio mostra un nome proprio. Progetti, branch, agenti e account con un nome proprio diventano alias ("Progetto 1", "Agente 2"), gli strumenti sconosciuti appaiono come "Uno strumento" o "Uno strumento MCP", i modelli strani come `•••`, e comandi, percorsi, richieste e messaggi vengono nascosti. Non protegge nessun dato: la pagina riceve tutto comunque, e chi ha la chiave vede tutto.
- La chiave è nel link stampato dal terminale, dopo il `#`: il browser non invia mai quella parte, quindi non finisce nei log di un proxy. La pagina la conserva solo per quell’indirizzo e quella porta, senza cookie (un cookie arriverebbe anche ad altri servizi dello stesso computer). La chiave è fissa: chi ottiene quel link (o il log del tuo terminale) e raggiunge la porta può aprire l’ufficio finché non esegui `pets-office --rotate`.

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
