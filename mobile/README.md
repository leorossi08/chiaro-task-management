# Chiaro no celular

App Android em React Native (Expo). Funciona sem internet: o quadro fica guardado no celular e as mudanças são enviadas quando a conexão volta.

## Como rodar

```bash
cd mobile
npm ci
npm start
```

Abra o [Expo Go](https://expo.dev/go) no celular e leia o QR code, com o celular e o computador na mesma rede. Sem configuração, o app usa a API publicada, que precisa ter a migração `0009`. Para usar uma API local, copie `.env.example` para `.env` e informe o endereço do computador na rede, não `localhost`; a API precisa ser iniciada com `--host 0.0.0.0`.

`npm run web` abre uma prévia no navegador, só para desenvolvimento. A API local precisa aceitar a origem: `CORS_ORIGINS=http://localhost:8081`.

Verificações:

```bash
npm run lint
npm run typecheck
npm test
npm run bundle
```

## Gerar o APK

O Expo compila na nuvem e devolve um link para baixar. Rode sempre dentro de `mobile/`:

```bash
npx eas-cli login
npx eas-cli init                                  # só na primeira vez
npx eas-cli build -p android --profile preview
```

O `init` cria o projeto na sua conta do Expo e grava o id dele em `app.json`; esse arquivo precisa ir para um commit. No primeiro build, aceite a criação da chave de assinatura e guarde o acesso à conta: só um APK com a mesma chave atualiza o app já instalado. Antes de gerar uma nova versão, aumente `version` e `android.versionCode` em `app.json`.

## Gerar o arquivo da Play Store

A loja não aceita APK: ela pede um AAB, que o perfil `production` gera.

```bash
npx eas-cli build -p android --profile production
```

- O `versionCode` precisa ser maior do que o de qualquer arquivo já enviado, mesmo que ele não tenha sido publicado.
- O nome do pacote, `app.chiaro.mobile`, não pode mudar depois do primeiro envio.
- A versão da loja é assinada pelo Google com outra chave. Quem instalou o APK de teste precisa desinstalar antes, depois de ver em Perfil, Sincronização, que tudo foi enviado.
- A loja usa duas páginas do site: `/privacidade/` e `/excluir-conta/` (`web/src/public.tsx`).

## Criar tarefas mais rápido

- **Prazo no título:** "Pagar luz sexta 10h" vira a tarefa "Pagar luz" com prazo. A leitura acontece no celular (`web/src/shared/lib/parseTask.ts`), em português, inglês e italiano.
- **Modelos de projeto:** ficam em `web/src/shared/lib/projectTemplates.ts`.
- **Compartilhar para o Chiaro:** só funciona no app instalado, não no Expo Go. Na prévia do navegador, abra `/share?text=…`.

## Detalhes em Markdown

Os detalhes de uma tarefa abrem formatados. **Raw** mostra o texto para editar, com botões de formatação para quem não conhece Markdown, e **Preview** volta à visualização, como no site. O app lê o texto com o mesmo interpretador do site (`remark`) e desenha com componentes nativos (`src/features/tasks/Markdown.tsx`). HTML aparece como texto, imagens viram links e só abrem endereços `http`, `https` e `mailto`. O que cada botão muda no texto fica em `web/src/shared/lib/formatMarkdown.ts`, usado também pelo site.

## Segurar e arrastar

Segurar um card e arrastar funciona em dois lugares. Segurar e soltar sem arrastar abre as ações da tarefa.

- **Calendário, em Mês:** soltar em um dia muda a data e mantém a hora. Parar no lado do mês ou em uma das setas passa para o mês vizinho. Em uma tarefa que se repete, só aquela vez muda de dia; a regra continua a mesma.
- **Quadro:** muda o lugar do card na coluna. Os outros cards abrem espaço onde ele vai ficar. Parar no lado direito da tela, ou na aba de outra coluna, abre aquela coluna; no lado esquerdo, abre a anterior. O tempo de espera é o mesmo do site em tela de celular (`web/src/shared/lib/columnTurn.ts`). Com a busca ou um filtro ligado, o quadro não deixa arrastar, porque os lugares de verdade estão escondidos.

Quem não consegue arrastar continua com a edição da data e com **Mover para**, **Subir** e **Descer** nas ações (os três pontinhos do card). O gesto fica em `src/ui/DragArea.tsx`.

## Hoje, widget e bloqueio

- **Hoje:** a aba Calendário abre nas tarefas atrasadas e nas de hoje, de todos os projetos. O mês fica ao lado.
- **Widget:** mostra a mesma lista na tela inicial do Android. O círculo conclui a tarefa sem abrir o app e o "+" abre uma tarefa nova. Atualiza a cada mudança e, com o app fechado, a cada 30 minutos (`src/background.ts`).
- **Verificação em duas etapas:** fica no Perfil. Passa a chave direto ao app autenticador do mesmo celular, ou deixa copiar. Ativar em outro lugar encerra o acesso do app: as tarefas ficam, e ele pede senha e código para voltar a sincronizar.
- **Bloqueio:** fica no Perfil e vem desligado. Pede a digital ou o PIN ao abrir e depois de 1 minuto fora do app, e tira o nome das tarefas dos avisos e do widget. Não criptografa o banco do celular, e o Android ainda pode mostrar a última tela na lista de apps recentes.

O widget, os botões dos avisos e a sincronização com o app fechado só funcionam no app instalado, não no Expo Go.

## Tarefas que se repetem

A regra (todo dia, dias da semana ou dia do mês) vale para tarefas com prazo e funciona também no site. Concluir a tarefa cria a próxima, com a mesma hora; datas perdidas não se acumulam. No quadro fica só a última concluída, e o Desempenho conta todas. Quem conclui calcula a próxima data, porque conhece o fuso da pessoa (`web/src/shared/lib/repeat.ts`). O id da próxima sai do id da atual, então concluir a mesma tarefa no app sem internet e no site cria uma só.

## Notas à mão

Na tela de uma tarefa já criada, **Adicionar nota** abre uma folha para escrever com a caneta: pressão, 4 cores, 3 espessuras, borracha, desfazer e refazer. O dedo só escreve depois de liberado, para a palma não riscar a folha. Funciona no Expo Go.

A nota é salva no celular a cada pausa de 0,8 segundo e ao sair da folha, também sem internet. Depois vai para a conta e chega aos outros celulares. No site, elas aparecem na tarefa; em tela de celular dá para escrever novas. Também saem em "Baixar meus dados".

```text
 folha ──► tabela notes no celular ──► PUT /notes/{id} ──► conta
                    ▲                                        │
                    └── GET /notes/{id} ◄── lista de versões em GET /sync
```

- As notas não passam pela fila de mudanças: só a última versão de cada uma é enviada, depois das tarefas.
- `GET /sync` traz só a versão de cada nota. O app baixa apenas as que mudaram.
- O site não guarda cópia: salva a cada pausa de 1,5 segundo e ao voltar, e avisa quando não conseguiu salvar.
- Se dois aparelhos mudam a mesma nota, fica a última a chegar, inteira.
- Excluir a tarefa de vez apaga as notas. Uma tarefa que se repete leva uma cópia delas para a próxima vez. Duplicar uma tarefa não copia as notas.
- Limites: 50 notas por conta e 30 mil pontos por nota, cerca de duas páginas cheias.
- A API precisa da migração `0012_notes`. Com uma API mais antiga, as notas ficam no celular e a tela avisa.

A folha é uma pequena página web (`web/src/features/notes/paperPage.ts`), porque o navegador entrega todos os pontos e a pressão da caneta. O site e a prévia do navegador mostram a mesma página. Uma nota escrita em uma tela mais alta encolhe para caber. O histórico fica no app; a folha só avisa o que foi escrito ou apagado.

## Como a sincronização funciona

```text
 tela ──► banco no celular ──► fila de mudanças ──► API
  ▲              ▲                                   │
  └──────────────┴────── lista completa ◄────────────┘
```

1. Cada mudança altera o banco do celular e entra na fila, na mesma transação. A tela nunca espera a internet.
2. A fila é enviada em ordem. Os ids são criados no celular, então reenviar uma mudança não duplica nada.
3. Depois o app baixa a lista completa (`GET /sync`) e repete sobre ela o que ainda não foi enviado.

Se o site e o app mudam a mesma tarefa, só os campos alterados são enviados, e no mesmo campo vale a última mudança a chegar. Uma tarefa excluída no site continua excluída. Uma mudança recusada, como a 101ª tarefa, fica na tela Sincronização para tentar de novo ou descartar.

## Acesso

O app entra com e-mail e senha uma vez e não guarda a senha. O acesso vale 1 dia e é renovado com uma chave guardada no cofre do Android, trocada a cada uso e válida por 90 dias sem uso. Se a chave for recusada, as tarefas continuam no celular por até 30 dias, à espera de um novo login. Sair apaga tudo do aparelho.

## Baixar os dados e excluir a conta

As duas opções ficam no fim do Perfil e precisam de internet.

- **Baixar meus dados:** envia antes o que estava na fila e entrega o mesmo arquivo do site. O Android pergunta onde salvar, e nenhuma cópia fica dentro do app.
- **Excluir conta:** pede a senha. Só depois da confirmação do servidor o app apaga o banco do celular, a chave do cofre, os lembretes e o conteúdo do widget. Outro celular com a mesma conta perde o acesso; a cópia dele some ao tocar em Sair ou quando o app for aberto depois de 30 dias.

## Lembretes e pomodoro

Os avisos são agendados no próprio celular, sem servidor de notificações, e funcionam sem internet. O padrão é avisar na hora do prazo; em uma tarefa sem hora, às 9h. Cada tarefa aceita até 5 lembretes, da hora do prazo até 30 dias antes. Eles ficam na conta: os padrão e os de cada tarefa valem no site e no app. O Android aceita 500 alarmes por app, então só os 400 mais próximos ficam agendados. Sem a permissão de alarmes exatos, o Android pode atrasar o aviso alguns minutos.

Com o app fechado, o Android sincroniza de tempos em tempos e refaz a agenda de avisos (`src/background.ts`). O intervalo pedido é de 15 minutos, o menor que ele aceita, mas ele pode esperar mais para poupar bateria, e só roda com internet. Uma tarefa criada no site em cima da hora pode, então, não avisar a tempo. "Forçar parada" nos ajustes do Android interrompe tudo até o app ser aberto de novo.

O aviso tem dois botões que funcionam sem abrir o app. **Concluir** leva a tarefa para Feito. **Adiar 1 hora** muda só o aviso, neste celular; o prazo continua o mesmo.

O pomodoro continua contando com o app fechado. Um foco terminado sem internet entra na fila e conta no dia em que terminou. O Desempenho vem da API; sem internet, mostra os últimos números recebidos.

## Pastas

```text
src/
  app/        telas (expo-router)
  features/   quadro, busca, calendário, pomodoro, lembretes, desempenho, projetos e conta
  data/       banco do celular e mudanças
  sync/       envio, download e renovação do acesso
  platform/   o que muda entre Android e a prévia (.web.ts)
  i18n/       textos só do app; o resto vem de web/src/shared/i18n
  ui/         componentes visuais e cores
```

O app usa arquivos de `web/src` (traduções, tipos, cronômetro e contas do desempenho) e as fontes de `web/public/fonts`. Ao mudar esses arquivos, rode também as verificações do app.
