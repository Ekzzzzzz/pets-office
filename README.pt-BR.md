<p align="center">
  <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/logo.png" alt="" width="96" height="96">
</p>
<h1 align="center">Pets Office</h1>
<p align="center">Um escritório em pixel art onde seus agentes de IA trabalham como mascotinhos.</p>
<p align="center">
  <a href="https://www.npmjs.com/package/pets-office"><img src="https://img.shields.io/npm/v/pets-office?label=npm&amp;color=cb3837" alt="npm"></a>
  <img src="https://img.shields.io/badge/license-MIT-64748b" alt="MIT">
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A520-417e38" alt="Node.js ≥ 20">
  <a href="#plataformas"><img src="https://img.shields.io/badge/Linux%20testado-2765a4" alt="Linux testado"></a>
</p>
<p align="center">
  <a href="https://www.npmjs.com/package/pets-office">npm</a> · <a href="#capturas-de-tela">Capturas de tela</a> · <a href="#use-no-celular">Use no celular</a> · <a href="#idiomas">Idiomas</a>
</p>

O Pets Office observa suas sessões do **Claude Code** (uma ou várias contas), do **Codex CLI** e do **Gemini CLI** e mostra quem está trabalhando, quem está pensando, quem espera por você, quem terminou e quem ficou sem cota.

**Só observa, nunca mexe.** Não instala hooks, não muda sua configuração e não inicia nem para agentes. Só lê os arquivos de sessão que seus agentes já escrevem.

## Conheça os mascotes

![Os 12 mascotes, cada um com uma amostra do gorro e do cachecol do pacote de Natal.](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/mascotas.png)

## Plataformas

| Sistema | Aplicativo web local com Node.js 20+ | `autostart` |
| --- | --- | --- |
| **Linux** | Desenvolvido e testado no Fedora | Disponível com `systemd --user` |
| **macOS** | Deve funcionar · ainda não testado | Informa que o recurso está indisponível e não altera nada |
| **Windows** | Deve funcionar · ainda não testado | Informa que o recurso está indisponível e não altera nada |

O Pets Office aplica permissões POSIX (`0600`) à chave salva no Linux e no macOS. No Windows, o acesso depende das permissões do sistema de arquivos.

## Requisitos
- **Node.js 20** ou mais recente (para compilar a partir do código: 20.19+ ou 22.12+).
- Claude Code, Codex CLI ou Gemini CLI no mesmo computador (o Pets Office lê `~/.claude`, `~/.codex` e `~/.gemini`).
- Opcional, para o celular: [Tailscale](https://tailscale.com) no computador e no celular.

## Começar
```bash
npx pets-office
```
Abra <http://127.0.0.1:4747>. Por padrão, só responde neste computador.

## Instalar
```bash
npm install -g pets-office
pets-office --version   # 1.2.0
pets-office --help
```
<details><summary>A partir do código-fonte</summary>

```bash
git clone https://github.com/Ekzzzzzz/pets-office.git
cd pets-office
npm install
npm run build
npm pack
npm install -g ./pets-office-*.tgz
```
Depois de clonar, rode `npm run build` uma vez: o `npm install` não gera o `dist/`. O pacote é montado ao ser empacotado (`prepack`), então instalar pelo npm não roda nenhum script.

`npm install -g github:Ekzzzzzz/pets-office` não funciona nas versões atuais do npm: numa instalação global a partir do git, o npm não instala as ferramentas de build do pacote. Use o registro ou os passos acima.
</details>

<details>
<summary>Opções</summary>

| Opção | O que faz |
|---|---|
| `phone` | Link fixo para o seu celular via `tailscale serve`, sem chave: só o seu login do Tailscale entra ([abaixo](#use-no-celular)) |
| `--owner <login>` | Modo celular: o login do Tailscale que entra (padrão: o dono deste computador) |
| `--public-port <n>` | Modo celular: a porta HTTPS do `tailscale serve` (4747) |
| `--port, -p <n>` | Porta (4747; se estiver ocupada, tenta a próxima). No modo celular, 4748 e sempre essa |
| `--host <ip>` | Escuta **só** nesse IP (por exemplo, o do Tailscale), com uma chave fixa |
| `--rotate` | Troca a chave fixa (`~/.config/pets-office/llave`): os links antigos param de funcionar |
| `--allowed-host <name>` | Aceita também este nome de máquina (para `tailscale serve` com HTTPS) |
| `--account <type:folder[:name]>` | Adiciona uma conta, ex.: `--account "claude:~/.claude-b:Claude B"` (pode repetir) |
| `--config <file>` | Arquivo de contas (padrão `~/.config/pets-office/config.json`) |
| `--minutes <n>` | Mostra sessões com atividade nos últimos n minutos (60) |
| `--lang <en\|es\|pt-BR\|zh-CN\|it\|ja>` | Idioma do terminal e padrão da página |
| `--once` | Imprime o retrato do escritório em JSON e sai |

</details>

## Capturas de tela

![O escritório com 30 agentes em 6 projetos (dados falsos)](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/escritorio.png)

<details>
<summary>O escritório de Natal em movimento</summary>

![O escritório de Natal em movimento (dados falsos)](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/oficina-navidad.gif)

</details>

## Recursos
- **Um departamento por projeto.** Cada um tem sua aparência e mostra a branch, quantos trabalham, quem espera por você e se algo falhou.
- **Comportamentos com significado.** Fumaça no monitor é um comando que falhou; papéis voando, uma sequência de edições; canecas vazias, quanto tempo a tarefa já leva. Nada é aleatório.
- **Uma empresa de verdade:** a sala do CEO (você, o pinguim de coroa), um corredor com elevador, cozinha, refeitório e uma sala de estar com pingue-pongue e uma estação de carga com a cota de cada conta.
- **Dia e noite pelo seu horário local.** O sol se põe por volta das 18:00 e as luminárias e telas acendem; o dia volta por volta das 06:00.
- **Seis idiomas:** English, Español, Português, 中文, Italiano e 日本語. Escolha na página (fica salvo) ou use `--lang`.
- **No celular,** via Tailscale: um só link fixo e sem chave, um QR code no terminal e um ícone na Tela de Início ([tutorial](#use-no-celular)).
- **Personalize.** Cada conta, e você como CEO, pode ser qualquer um dos 12 mascotes, com 13 acessórios (a coroa e a tiara são só do CEO, seja qual for o mascote), e cada um pode ter o cargo que você escrever ("Revisor", "Meu assistente"). O pacote de Natal traz gorros de Papai Noel, cachecóis, luzinhas e uma arvorezinha. Fica salvo no seu navegador; se você não escolher nada, o escritório fica como antes.
- **Som, desligado ao abrir.** Sininhos suaves quando uma tarefa começa, termina ou falha. O botão liga e a página lembra; mesmo assim, nada toca até você tocar na página naquela visita.
- **Rápido e leve:** sem dependências em execução; cada quadro leva menos de 1 ms num notebook com 30 agentes.

## Use no celular

O jeito seguro é o [Tailscale](https://tailscale.com): uma rede privada entre seus dispositivos. O Pets Office nunca escuta em `0.0.0.0`. O jeito fácil: um link fixo, sem chave, e um ícone na tela de início.

<details>
<summary>Configurar o Tailscale, o link fixo e o ícone na tela inicial</summary>

**1. Tailscale** no computador e no celular, com a mesma conta. No console do Tailscale → *DNS*, ative **HTTPS Certificates** (o `tailscale serve` precisa disso).

**2. Inicie o modo celular**
```bash
pets-office phone
```
Escuta só em `127.0.0.1:4748`, lê do Tailscale o nome e o dono deste computador (somente leitura) e mostra o seu link, `https://your-computer.your-tailnet.ts.net:4747/`, com um código para escanear no passo 4. Só o seu login do Tailscale entra (`--owner` escolhe outro); qualquer outro recebe `403`. O link não leva chave, então é o mesmo depois de cada reinício.

**3. Uma vez: publique com `tailscale serve`.** Na primeira vez, o terminal mostra exatamente este comando. O Pets Office nunca o executa por você:
```bash
tailscale serve --bg --https=4747 http://127.0.0.1:4748
tailscale serve status   # deve mostrar https://your-computer.your-tailnet.ts.net:4747 → http://127.0.0.1:4748
```
`--bg` mantém depois de reiniciar; `tailscale serve --https=4747 off` remove. ⚠️ A porta 4747 com `--https` é menos comum que a 443: confira com `tailscale serve status` e abrindo o link. Se não abrir, use `--https=443` e `pets-office phone --public-port 443` (aí sua regra de acesso precisa permitir a porta 443). Se outra coisa já usa a porta 4747 no seu IP do Tailscale (um escritório antigo com `--host`, por exemplo), pare-a antes.

**4. Escaneie o código QR** com a câmera do iPhone, abra o link e depois Compartilhar → **Adicionar à Tela de Início**. O ícone abre o escritório em tela cheia, também depois que o computador reinicia (enquanto o Pets Office estiver rodando).

**(Recomendado) Libere só o seu celular, só esta porta.** No console do Tailscale → *Access controls*, uma regra assim:
```json
{ "action": "accept", "src": ["your-phone"], "dst": ["your-computer:4747"] }
```
A política padrão do Tailscale deixa todos os dispositivos acessarem todas as portas: esta regra só restringe o acesso se você remover ou estreitar essa regra padrão.

**Se o celular ficar carregando sem fim,** seu computador pode estar bloqueando conexões de entrada ("Shields up"):
```bash
tailscale debug prefs | grep ShieldsUp
```
Se aparecer `true`, desligue com `sudo tailscale set --shields-up=false` e mantenha a regra acima como cadeado.

<details><summary>Opcional: iniciar sozinho (serviço de usuário do systemd, Linux)</summary>

Vem desligado: nada é instalado nem iniciado até você pedir. Com o Pets Office instalado (`npm install -g pets-office`, não com `npx`), uma linha liga e outra desliga. O `on` aceita as mesmas opções do `phone` (como `--owner`); acrescente `--dry-run` para ver o que ele faria, e `autostart status` só olha. Por enquanto só no Linux; no macOS e no Windows ele avisa e não muda nada.
```bash
pets-office autostart on    # liga: inicia com o computador, toda vez que você entra na sessão
pets-office autostart off   # desliga e deixa tudo como estava
```
Ele inicia quando você faz login.
</details>

**Sem `serve`: `--host` e uma chave fixa**
```bash
pets-office --host "$(tailscale ip -4)"
```
O terminal mostra um link com uma **chave** (`#llave=…`). Sem a chave, o escritório não mostra nenhum dado (`401`). A chave é fixa (salva em `~/.config/pets-office/llave`), então um favorito do Safari continua funcionando depois de reiniciar; `pets-office --rotate` a troca. Para um ícone na tela de início use `phone`: o app da tela de início não compartilha o armazenamento do Safari, então não teria a chave. `--allowed-host your-computer.your-tailnet.ts.net` com `tailscale serve --bg 4747` (uma chave atrás de HTTPS na porta 443) continua funcionando.

</details>

<img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/celular-pantalla.png" alt="O escritório no celular" width="240"> <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/luz-noche-390.png" alt="O escritório à noite no celular" width="240"> <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/celular-ficha.png" alt="A ficha de um mascote ao tocar nele" width="240">

## Contas
Encontra `~/.claude`, `~/.codex`, `~/.gemini` e `$CLAUDE_CONFIG_DIR` sozinho. Para adicionar outra conta, use `--account` ou `~/.config/pets-office/config.json`:
```json
{ "lang": "pt-BR", "cuentas": [ { "tipo": "claude", "carpeta": "~/.claude-b", "nombre": "Claude B", "mascota": "perro" } ] }
```
Mascotes (`mascota`): `gato`, `perro` (cachorro), `pinguino`, `hamster`, `conejo` (coelho), `zorro` (raposa), `oso` (urso), `panda`, `mapache` (guaxinim), `buho` (coruja), `pollito` (pintinho), `rana` (sapo). Na página, **Personalize** abre o painel **Escolha seus personagens**, onde cada conta e o CEO podem ser qualquer um dos 12 mascotes.

## Como o Pets Office lê as sessões

| Programa | O que lê | Estados |
| --- | --- | --- |
| Claude Code | `<folder>/projects/*/*.jsonl`, `…/<session>/subagents/` | trabalhando (usando uma ferramenta), pensando, aguardando você (fim do turno), concluído, sem cota (erro `rate_limit`) |
| Codex CLI | `<folder>/sessions/YYYY/MM/DD/*.jsonl` | trabalhando (comando aberto), pensando, concluído (`task_complete`), sem cota (`rate_limits`) |
| Gemini CLI | `<folder>/tmp/<project>/chats/session-*.jsonl` (e os antigos `.json`) | trabalhando (chamada de ferramenta em andamento), pensando, aguardando você (fim do turno), concluído, sem cota (erro 429 ou `RESOURCE_EXHAUSTED`; Gemini não informa a porcentagem da cota) |

## O que os mascotes fazem
Cada comportamento vem de um dado real da sessão, nunca do acaso:

| | O que você vê | O que significa |
|---|---|---|
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-herramienta-lee.png" width="150"> | **O monitor mostra o trabalho:** terminal verde (comando), código colorido (edição), página com lupa (leitura), um globo (web), um organograma e um aviãozinho (delegando), uma ampulheta (esperando um ajudante). | A ferramenta em uso agora (`Bash`, `Edit`, `Read`, `WebSearch`, `Task`… no Claude; `exec_command`, `apply_patch`… no Codex). |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-error.png" width="150"> | **Fumaça no monitor**, tela vermelha e coçando a cabeça (`?!`). | A última ferramenta falhou (um comando com erro). Some quando a próxima der certo. |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-racha.png" width="150"> | **Papéis voando** e um contador `×N`. | 3 ou mais edições de arquivos seguidas. |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-tazas.png" width="150"> | **Canecas vazias na mesa**, uma a cada meia hora (até 4); depois de 90 minutos, boceja. | Tempo na tarefa atual. |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-cupo.png" width="150"> | **Uma bateria e uma gota de suor**; pisca em vermelho abaixo de 10 %. | Cota acima de 80 % (só o Codex informa o %). |
| <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/comportamiento-espera.png" width="150"> | **Levanta a mão e pula.** | Espera por você há mais de 3 minutos. |
|  | **Dorme na mesa, em cinza, com Zzz.** | Sem cota; acorda se espreguiçando quando ela volta. |
|  | **Uma bandeirinha no monitor**, na cor da branch. | A branch do git (mesma cor, mesma branch; `main` é cinza). |

## Privacidade
- O Pets Office não faz requisições à internet por conta própria e não tem telemetria. Suas sessões só saem do computador se você o abrir com `pets-office phone` (só para o seu login do Tailscale), `--host` ou `--allowed-host` (só para quem tiver a chave).
- Só **lê** arquivos (`open` somente leitura); nunca escreve nas pastas dos seus agentes. Ao servir o escritório, a CLI só grava sua própria chave em `~/.config/pets-office/llave`. Os comandos explícitos `autostart on/off` gerenciam a unidade de usuário do systemd do aplicativo. Com `phone`, faz ao Tailscale duas perguntas somente leitura (`tailscale status --json`, `tailscale serve status --json`) e nunca altera o Tailscale.
- Por padrão só responde em `127.0.0.1`, rejeita cabeçalhos `Host` estranhos (proteção contra DNS rebinding) e recusa o que chega por um proxy (cabeçalhos de encaminhamento, HTTP/1.0 ou `Connection: close`). Abrir para uma rede sempre exige `phone`, `--host` ou `--allowed-host`. Sem eles não há chave: nunca o coloque assim atrás de um proxy ou túnel (o Pets Office reconhece os proxies comuns, mas não todos, nem um túnel TCP simples).
- No modo celular, confia no cabeçalho `Tailscale-User-Login` que o `tailscale serve` adiciona (e remove se um navegador o enviar), só em `127.0.0.1` e só para o seu login: todo o resto recebe `403`. No Linux, além disso, confere se a conexão foi aberta pelo `tailscaled` (root) ou por você, então outro usuário deste computador não consegue enviar esse cabeçalho; no macOS e no Windows isso não dá para conferir, então lá use o modo celular só em um computador em que mais ninguém entra. Com `--host`, cabeçalhos do Tailscale não abrem nada.
- **Ocultar caminhos e comandos** é só para a tela (capturas, compartilhar a tela): com a opção ligada, nenhuma parte do escritório mostra um nome próprio. Projetos, branches, agentes e contas com nome próprio viram apelidos ("Projeto 1", "Agente 2"), ferramentas desconhecidas aparecem como "Uma ferramenta" ou "Uma ferramenta MCP", modelos estranhos como `•••`, e os comandos, os caminhos, os pedidos e as mensagens ficam escondidos. Não protege nenhum dado: a página recebe tudo igual, e quem tiver a chave vê tudo.
- A chave vai no link que o terminal mostra, depois do `#`: o navegador nunca envia essa parte, então ela não fica nos registros de um proxy. A página a guarda só para esse endereço e essa porta, sem cookie (um cookie chegaria também a outros serviços do mesmo computador). A chave é fixa: quem conseguir esse link (ou o registro do seu terminal) e alcançar a porta pode abrir o escritório até você rodar `pets-office --rotate`.

## Desenvolvimento
```bash
npm install
npm run build
npm test
npm run dev:web
node scripts/demo.mjs /tmp/fake-office && HOME=/tmp/fake-office node dist/cli.js
node scripts/capturas.mjs --tmp <folder>
```

`node scripts/capturas-mascotas.mjs` — gera a galeria de mascotes e o logo (requer ImageMagick 7 com suporte a SVG e uma fonte sem serifa).

Adicione `?hora=22:00` ao endereço da página para ver o escritório em outro horário. Para adicionar outro programa, veja `src/server/adaptadores/tipo.ts`. As regras para quem contribui estão em [AGENTS.md](AGENTS.md).

## Idiomas

[English](https://github.com/Ekzzzzzz/pets-office/blob/main/README.md) · [Español](https://github.com/Ekzzzzzz/pets-office/blob/main/README.es.md) · **Português** · [中文](https://github.com/Ekzzzzzz/pets-office/blob/main/README.zh-CN.md) · [Italiano](https://github.com/Ekzzzzzz/pets-office/blob/main/README.it.md) · [日本語](https://github.com/Ekzzzzzz/pets-office/blob/main/README.ja.md)

> Tradução do [README em inglês](https://github.com/Ekzzzzzz/pets-office/blob/main/README.md), que é o principal.

## Licença
[MIT](LICENSE)
