# Chiaro no celular

App Android em React Native (Expo). Funciona sem internet: o quadro fica guardado no celular e as mudanças são enviadas quando a conexão volta.

## Como rodar

```bash
cd mobile
npm ci
npm start
```

Abra o [Expo Go](https://expo.dev/go) no celular e leia o QR code, com o celular e o computador na mesma rede. Sem configuração, o app usa a API publicada, que precisa ter a migração `0008`. Para usar uma API local, copie `.env.example` para `.env` e informe o endereço do computador na rede, não `localhost`; a API precisa ser iniciada com `--host 0.0.0.0`.

`npm run web` abre uma prévia no navegador, só para desenvolvimento. A API local precisa aceitar a origem: `CORS_ORIGINS=http://localhost:8081`.

Verificações:

```bash
npm run lint
npm run typecheck
npm test
npm run bundle
```

## Criar tarefas mais rápido

- **Prazo no título:** "Pagar luz sexta 10h" vira a tarefa "Pagar luz" com prazo. A leitura acontece no celular (`web/src/shared/lib/parseTask.ts`), em português, inglês e italiano.
- **Modelos de projeto:** ficam em `web/src/shared/lib/projectTemplates.ts`.
- **Compartilhar para o Chiaro:** só funciona no app instalado, não no Expo Go. Na prévia do navegador, abra `/share?text=…`.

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

## Lembretes e pomodoro

Os avisos são agendados no próprio celular, sem servidor de notificações, e funcionam sem internet. O padrão é avisar na hora do prazo; em uma tarefa sem hora, às 9h. A escolha feita em uma tarefa fica só naquele aparelho. Um prazo mudado no site só ajusta o aviso quando o app sincronizar. Sem a permissão de alarmes exatos, o Android pode atrasar o aviso alguns minutos.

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
