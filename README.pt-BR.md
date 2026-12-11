# 🐾 Pets Office

[English](README.md) · [Español](README.es.md) · **Português** · [中文](README.zh-CN.md) · [Italiano](README.it.md) · [日本語](README.ja.md)

> Tradução do [README em inglês](README.md), que é o principal.

Um escritório em pixel art onde seus agentes de IA trabalham como mascotinhos.
O Pets Office observa suas sessões do **Claude Code** (uma ou várias contas) , do **Codex CLI** e do **Gemini CLI** e mostra quem está trabalhando, quem está pensando, quem espera por você, quem terminou e quem ficou sem cota.

![O escritório com 30 agentes em 6 projetos (dados falsos)](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/escritorio.png)

![O escritório de Natal em movimento (dados falsos)](https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/oficina-navidad.gif)

**Só observa, nunca mexe.** Não instala hooks, não muda sua configuração e não inicia nem para agentes. Só lê os arquivos de sessão que seus agentes já escrevem.

## Recursos
- **Um departamento por projeto.** Cada um tem sua aparência e mostra a branch, quantos trabalham, quem espera por você e se algo falhou.
- **Comportamentos com significado.** Fumaça no monitor é um comando que falhou; papéis voando, uma sequência de edições; canecas vazias, quanto tempo a tarefa já leva. Nada é aleatório.
- **Uma empresa de verdade:** a sala do CEO (você, o pinguim de coroa), um corredor com elevador, cozinha, refeitório e uma sala de estar com pingue-pongue e uma estação de carga com a cota de cada conta.
- **Dia e noite pelo seu horário local.** O sol se põe por volta das 18:00 e as luminárias e telas acendem; o dia volta por volta das 06:00.
- **Seis idiomas:** English, Español, Português, 中文, Italiano e 日本語. Escolha na página (fica salvo) ou use `--lang`.
- **No celular,** via Tailscale, com uma chave que muda a cada início.
- **Deixe do seu jeito.** Escolha o mascote de cada programa entre 4 e vista-o com 6 acessórios. O pacote de Natal traz gorros de Papai Noel, cachecóis, luzinhas e uma arvorezinha. Fica salvo no seu navegador; se você não escolher nada, o escritório fica como antes.
- **Som, desligado ao abrir.** Sininhos suaves quando uma tarefa começa, termina ou falha. O botão liga e a página lembra; mesmo assim, nada toca até você tocar na página naquela visita.
- **Rápido e leve:** sem dependências em execução; cada quadro leva menos de 1 ms num notebook com 30 agentes.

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
pets-office --version   # 1.0.0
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

### Opções
| Opção | O que faz |
|---|---|
| `--port, -p <n>` | Porta (4747; se estiver ocupada, tenta a próxima) |
| `--host <ip>` | Escuta **só** nesse IP (por exemplo, o do Tailscale), com uma chave nova a cada início |
| `--allowed-host <name>` | Aceita também este nome de máquina (para `tailscale serve` com HTTPS) |
| `--account <type:folder[:name]>` | Adiciona uma conta, ex.: `--account "claude:~/.claude-b:Claude B"` (pode repetir) |
| `--config <file>` | Arquivo de contas (padrão `~/.config/pets-office/config.json`) |
| `--minutes <n>` | Mostra sessões com atividade nos últimos n minutos (60) |
| `--lang <en\|es\|pt-BR\|zh-CN\|it\|ja>` | Idioma do terminal e padrão da página |
| `--once` | Imprime o retrato do escritório em JSON e sai |

## Use no celular
O jeito seguro é o [Tailscale](https://tailscale.com): uma rede privada entre seus dispositivos. O Pets Office nunca escuta em `0.0.0.0`.

**1. Inicie no seu IP do Tailscale**
```bash
pets-office --host "$(tailscale ip -4)"
```
O terminal mostra um link com uma **chave** (`#llave=…`). Abra no celular. Sem a chave, o escritório não mostra nenhum dado (`401`), e a chave muda a cada início.

**2. (Recomendado) Libere só o seu celular, só esta porta.**
No console do Tailscale → *Access controls*, uma regra assim:
```json
{ "action": "accept", "src": ["your-phone"], "dst": ["your-computer:4747"] }
```
A política padrão do Tailscale deixa todos os dispositivos acessarem todas as portas: esta regra só restringe o acesso se você remover ou estreitar essa regra padrão.

**3. Se o celular ficar carregando sem fim,**
```bash
tailscale debug prefs | grep ShieldsUp
```
seu computador pode estar bloqueando conexões de entrada ("Shields up"). Se aparecer `true`, desligue com `sudo tailscale set --shields-up=false` e mantenha a regra do passo 2 como cadeado.

**4. Opcional: HTTPS com `tailscale serve`.**
```bash
pets-office --allowed-host your-computer.your-tailnet.ts.net
tailscale serve --bg 4747
```
Alguns navegadores de celular reclamam de `http://`. O Tailscale pode servir o escritório por HTTPS com um certificado de verdade. Abra o link `https://your-computer.your-tailnet.ts.net/#llave=…` que o terminal mostra. `--host` continua funcionando.

<img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/celular-pantalla.png" width="260"> <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/luz-noche-390.png" width="260"> <img src="https://raw.githubusercontent.com/Ekzzzzzz/pets-office/main/docs/capturas/celular-ficha.png" width="260">

## Contas
Encontra `~/.claude`, `~/.codex`, `~/.gemini` e `$CLAUDE_CONFIG_DIR` sozinho. Para adicionar outra conta, use `--account` ou `~/.config/pets-office/config.json`:
```json
{ "lang": "pt-BR", "cuentas": [ { "tipo": "claude", "carpeta": "~/.claude-b", "nombre": "Claude B", "mascota": "perro" } ] }
```
Mascotes (`mascota`): `gato`, `perro` (cachorro), `pinguino`, `hamster`, `conejo` (coelho), `zorro` (raposa), `oso` (urso), `panda`, `mapache` (guaxinim), `buho` (coruja), `pollito` (pintinho), `rana` (sapo). Na página, **Deixe do seu jeito** permite escolher entre 4 para cada programa.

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
- O Pets Office não faz requisições à internet por conta própria e não tem telemetria. Suas sessões só saem do computador se você o abrir com `--host` ou `--allowed-host`, e só para quem tiver a chave.
- Só **lê** arquivos; nunca escreve nas pastas dos seus agentes.
- Por padrão só responde em `127.0.0.1`, rejeita cabeçalhos `Host` estranhos (proteção contra DNS rebinding) e recusa o que chega por um proxy (cabeçalhos de encaminhamento, HTTP/1.0 ou `Connection: close`). Abrir para uma rede sempre exige `--host` ou `--allowed-host`, e uma chave. Sem eles não há chave: nunca o coloque assim atrás de um proxy ou túnel (o Pets Office reconhece os proxies comuns, mas não todos, nem um túnel TCP simples).
- **Ocultar caminhos e comandos** é só para a tela (capturas, compartilhar a tela): com a opção ligada, nenhuma parte do escritório mostra um nome próprio. Projetos, branches, agentes e contas com nome próprio viram apelidos ("Projeto 1", "Agente 2"), ferramentas desconhecidas aparecem como "Uma ferramenta" ou "Uma ferramenta MCP", modelos estranhos como `•••`, e os comandos, os caminhos, os pedidos e as mensagens ficam escondidos. Não protege nenhum dado: a página recebe tudo igual, e quem tiver a chave vê tudo.
- A chave vai no link que o terminal mostra, depois do `#`: o navegador nunca envia essa parte, então ela não fica nos registros de um proxy. A página a guarda só para esse endereço e essa porta, sem cookie (um cookie chegaria também a outros serviços do mesmo computador). Quem conseguir esse link (ou o registro do seu terminal) pode abrir o escritório até você reiniciar o Pets Office.

## Desenvolvimento
```bash
npm install
npm run build
npm test
npm run dev:web
node scripts/demo.mjs /tmp/fake-office && HOME=/tmp/fake-office node dist/cli.js
node scripts/capturas.mjs --tmp <folder>
```
Adicione `?hora=22:00` ao endereço da página para ver o escritório em outro horário. Para adicionar outro programa, veja `src/server/adaptadores/tipo.ts`. As regras para quem contribui estão em [AGENTS.md](AGENTS.md).

## Licença
[MIT](LICENSE)
