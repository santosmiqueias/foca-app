# Auditoria do Foca — novembro de 2026

Análise feita lendo o código do repositório no commit `ecb4bae`.
Legenda: **✅ Confirmado** = está no código (arquivo e trecho citados). **🔎 Suposição** = depende de dados de uso, de comportamento de plataforma ou de algo que o código não mostra.

**Premissas** (corrija se não valerem): ainda não há usuários reais em volume; o app roda no Supabase gratuito; não há conta Apple Developer paga (iPhone pelo Expo Go e pela versão web); um desenvolvedor só, com poucas horas por semana.

---

## 1. Diagnóstico e pontos cegos

### 1.1 Parser de frases (`src/lib/dates.ts → parseQuickAdd`)
- ✅ **Quando não entende a data, assume "amanhã" sem avisar** (`due_date: due ?? todayISO(1)`). "Prova de cálculo dia 15" vira uma prova para amanhã. A prévia mostra a data, mas não diz que foi um palpite.
- ✅ **Não entende formatos comuns:** "dia 15", "15 de dezembro", "em 3 dias", "próxima sexta" (só "próxima semana"), "fim do mês", horários ("às 14h") e números por extenso.
- ✅ **A matéria nunca é extraída.** "Prova de cálculo" vira o título inteiro e `subject: null` (`QuickAdd.tsx → submit`). Por isso o filtro por matéria da tela Tarefas fica vazio para quem usa só a criação rápida, que é justamente o fluxo principal.
- ✅ **"Sexta" dita numa sexta vira a próxima sexta** (`(index - today + 7) % 7 || 7`). É defensável, mas a prévia não deixa isso explícito.
- ✅ **O tipo é detectado só por palavras-chave fixas** (prova/avaliação/teste/exame/p1/p2; trabalho/projeto/seminário/tcc). "Lista", "atividade" e "relatório" caem como tarefa, o que está certo. "Apresentação" e "simulado" não são reconhecidos.

### 1.2 Lembretes fixos às 9h e tarefas sem horário (`src/lib/notifications.ts`)
- ✅ **O horário é fixo** (`REMINDER_HOUR = 9`), sem preferência. Quem estuda à noite ou tem prova às 8h recebe o aviso tarde demais ou num momento inútil.
- ✅ **Os lembretes só são agendados no aparelho que criou ou editou a tarefa.** O agendamento acontece em `addTask`, `updateTask` e `toggleTask` (`DataProvider.tsx`), e não em `refresh()`. Uma tarefa criada na web, ou em outro celular, nunca toca no telefone. O mesmo acontece ao reinstalar o app ou trocar de aparelho.
- ✅ **A permissão de notificação é pedida de surpresa**, na primeira tarefa criada (`scheduleReminders → ensureNotificationPermission`), sem explicar antes. 🔎 Pedidos sem contexto costumam ter muito mais recusas.
- 🔎 **O iOS limita o número de notificações agendadas por app** (64, pelo que é documentado pela Apple). Com dois avisos por tarefa, cerca de 32 tarefas futuras já esgotam a cota, e os avisos mais distantes somem sem erro.
- ✅ **No Perfil, o botão "Ativar" aparece sempre**, mesmo com a permissão já concedida (`profile.tsx → Row`). Não existe um estado real de ligado ou desligado.

### 1.3 Cache offline × Supabase (`src/providers/DataProvider.tsx`)
- ✅ **Offline é somente leitura.** As escritas vão direto ao Supabase. Sem rede, `addTask` falha e só aparece "Não foi possível salvar". Não há fila de envio, então a criação rápida, que é a promessa do app, não funciona no metrô ou com o sinal ruim da faculdade.
- ✅ **Não há conflito hoje porque não há escrita offline.** Mas `refresh()` substitui o estado inteiro (`setTasks(sortTasks(...))`). Quando existir uma fila, isso vai apagar mudanças locais ainda não enviadas.
- ✅ **Não há sincronização ao voltar para o app.** `refresh()` roda só na montagem e no "puxar para atualizar". O `AppState` existe apenas em `supabase.ts`, para o token. Duas telas abertas (celular e web) ficam desatualizadas uma em relação à outra.
- ✅ **A tabela `tasks` não tem coluna `updated_at`** (`0001_init.sql`). Sem ela, não dá para fazer sincronização incremental nem resolver conflitos pela última alteração.
- ✅ **`refresh()` baixa todas as tarefas da história a cada vez** (`select('*')` sem limite). Com o tempo, a abertura fica mais lenta.
- ✅ **Os indicadores não viram o dia.** `stats` usa `useMemo([tasks, sessions])`. Se o app ficar aberto depois da meia-noite, "Hoje" e "Atrasadas" continuam com as datas de ontem até algum dado mudar.

### 1.4 Primeiro uso (onboarding)
- ✅ **Não há onboarding depois do login.** O usuário cai numa tela Hoje vazia. O estado vazio ajuda (exemplo tocável e botão de foco), mas não pergunta nada que personalize: matérias, horário de estudo, data das provas.
- ✅ **O nome vem do Google ou do cadastro.** No login por código de e-mail, o nome vira a parte do e-mail antes do @ (`AuthProvider → nameFromUser`), algo como "Boa tarde, joao.silva92!", e não há como editar.
- 🔎 Sem onboarding, a primeira ação de valor (criar uma tarefa) depende de o usuário entender sozinho a criação por frase.

### 1.5 Versão web / PWA
- ✅ **Não há lembretes nenhum na web** (`notifications.ts` retorna cedo se `Platform.OS === 'web'`), e o Perfil oferece "Ativar" mesmo assim.
- ✅ **Não há service worker**, então a primeira abertura sem internet mostra tela em branco. O cache só funciona depois que o app já carregou.
- ✅ **O bundle web é pesado.** O JS tem cerca de 2,7 MB sem compressão (`__common` 1,6 MB + `entry` 1,1 MB). Além disso, `import { … } from '@expo-google-fonts/inter'` em `_layout.tsx` faz o build publicar as 18 variações da Inter (cerca de 6 MB de arquivos; 🔎 o navegador baixa só as 5 usadas, cerca de 1,7 MB em TTF). A fonte de ícones Material soma mais 956 KB.
- ✅ **A moldura de iPhone no computador** (`scripts/web-pwa.mjs` + `public/celular.html`) é ótima para demonstração, mas muda a experiência de quem quer usar o app de verdade no notebook.

### 1.6 Outros pontos cegos
- ✅ **O timer do Pomodoro mora no estado da tela** (`focus.tsx`, `endsAt` em `useState`). Se o app for fechado, a sessão em andamento se perde e o tempo não é registrado. O aviso agendado toca mesmo assim.
- ✅ **A exclusão de conta não pede confirmação forte** (só um `Alert`) e não permite exportar os dados antes.
- ✅ **Não há crash reporting, analytics nem testes automatizados**, e o CI não roda `tsc`/`lint` antes de publicar (`.github/workflows/*.yml`). Um erro de digitação vai direto para o site e para o Expo Go.
- ✅ **O workflow do Expo Go roda `eas init --force` e `update:configure` a cada push** (`expo-go.yml`). O ID do projeto nunca fica salvo no `app.json`, o que é frágil.
- 🔎 **O Supabase gratuito pausa projetos inativos depois de cerca de 1 semana.** Durante a fase de testes, um período sem uso deixa o app fora do ar até alguém reativar pelo painel.
- 🔎 **O envio de e-mails padrão do Supabase tem limite baixo por hora.** O login por código e as confirmações de cadastro podem falhar num pico (por exemplo, divulgação numa turma).

---

## 2. Otimização das 8 funcionalidades

**1. Autenticação** (`src/lib/auth.ts`, `src/app/(auth)/*`)
- **Último método usado:** lembrar o método usado da última vez e destacá-lo na tela de entrada.
- **Nome no código por e-mail:** pedir o nome em um campo logo depois do primeiro login por código (resolve o "joao.silva92").
- **Proteção contra abuso:** ligar no Supabase a proteção contra senhas vazadas e um CAPTCHA (Turnstile) no cadastro.
- **E-mails:** configurar um SMTP próprio (Resend, plano gratuito) antes de divulgar.
- **Apple:** quando houver conta paga, voltar com "Entrar com Apple" (exigência da App Store quando há login com Google).

**2. Criação rápida por frase** (`dates.ts → parseQuickAdd`, `QuickAdd.tsx`)
- **Mais formatos de data:** "dia 15", "15 de dezembro", "em N dias", "próxima/esta sexta", "fim do mês".
- **Matéria automática:** extrair a matéria de "de/da/do X", casando com as matérias que o usuário já tem ("prova de cálculo" → matéria Cálculo I).
- **Palpite visível:** quando a data for palpite, a prévia diz "Sem data, vou usar amanhã — toque para mudar" e os chips de tipo e data ficam tocáveis para corrigir na hora.
- **Histórico de frases:** sugerir as últimas matérias usadas como chips.
- **Testes do parser:** criar uma bateria de testes unitários com 50 a 100 frases reais, que sirva de contrato do parser.

**3. Tela Hoje** (`src/app/(tabs)/index.tsx`)
- **Virada do dia:** recalcular quando o dia mudar, juntando o `AppState` com um timer até a meia-noite.
- **Contadores tocáveis:** tocar em "Atrasadas" rola até a seção correspondente.
- **Foco num toque:** um botão "Começar foco nesta tarefa" na primeira pendente do dia.
- **Revisão de provas:** destacar provas dos próximos 3 dias com uma linha "Revisar hoje" (prepara a nova funcionalidade 3.1).

**4. Tela Tarefas** (`src/app/(tabs)/tasks.tsx`)
- **Busca:** campo de busca por título e matéria.
- **Ações em lote:** concluir, adiar ou excluir várias tarefas de uma vez.
- **Matérias de verdade:** cada matéria com cor e contagem (precisa da tabela `subjects`, veja 3.1).
- **Histórico de concluídas:** paginar as concluídas ou carregar só os últimos 30 dias.

**5. Lembretes** (`src/lib/notifications.ts`)
- **Preferências:** horário do lembrete diário e antecedência para provas (D-3, D-1, no dia).
- **Horário opcional na tarefa:** permite avisar "1h antes".
- **Reconciliação:** a cada `refresh()`, cancelar o que não existe mais e agendar só as próximas N notificações (respeitando o limite do iOS).
- **Permissão com contexto:** pedir a permissão numa tela explicando o benefício, depois da primeira tarefa criada.
- **Estado real no Perfil:** mostrar "Ligado/Desligado" com base na permissão de verdade.

**6. Modo Foco** (`src/app/(tabs)/focus.tsx`)
- **Timer que sobrevive ao app fechado:** guardar `endsAt`, o modo e a tarefa no AsyncStorage e restaurar ao abrir. Se o timer já tiver vencido, registrar a sessão.
- **Duração própria:** permitir escolher a duração (15/25/50) e um ciclo longo a cada 4 sessões.
- **Pós-sessão:** perguntar "Concluiu a tarefa?" com botão de concluir.
- **Meta diária:** metas de minutos e uma sequência flexível (um "descanso" por semana sem quebrar a sequência).

**7. Desfazer e offline** (`UndoProvider.tsx`, `DataProvider.tsx`)
- **Fila de envio offline (outbox):** guardar a operação no AsyncStorage, aplicar na tela na hora e enviar quando a rede voltar.
- **Indicador de sincronização:** ícone discreto de "salvo no aparelho, sincronizando…".
- **Atualizar ao voltar para o app:** `refresh()` quando o app volta para o primeiro plano.
- **Desfazer em mais ações:** cobrir também a edição feita no modal.

**8. Perfil** (`src/app/(tabs)/profile.tsx`)
- **Editar dados:** editar o nome.
- **Preferências reais:** horário dos lembretes, duração padrão do foco e tema (claro/escuro/automático).
- **Exportar dados (LGPD):** exportar em JSON/CSV.
- **Exclusão de conta com confirmação forte:** pedir para digitar "EXCLUIR".
- **Ajuda e contato:** link de ajuda ou contato e a versão do app.

---

## 3. Três novas funcionalidades de alto impacto

### 3.1 Plano de revisão automático para provas
- **Problema:** o universitário cadastra a prova, mas só lembra de estudar na véspera. O app avisa do prazo, mas não ajuda a se preparar, que é onde está a dor (constância).
- **Como funciona:** ao criar uma prova, o app sugere 3 a 4 blocos de revisão (por exemplo, D-7, D-4, D-2, D-1, de 25 minutos cada) que aparecem em "Hoje" como "Revisar Cálculo — 25 min". Um toque inicia o foco já ligado à prova. O plano se reorganiza se o aluno pular um dia.
- **Na stack atual:**
  - Tabela `study_blocks` (`task_id`, `day`, `minutes`, `done`) com RLS igual às outras.
  - Geração no cliente: uma função pura em `src/lib/`, fácil de testar.
  - Os blocos reaproveitam `logFocus` e `FocusCard`.
  - Lembretes pelo mesmo `notifications.ts`.
- **Como medir:** porcentagem de provas com plano aceito; porcentagem de blocos concluídos; minutos de foco por prova; retenção na semana de provas (D7/D30) de quem usa plano comparada a quem não usa.

### 3.2 Turmas: prazos compartilhados por código
- **Problema:** cada aluno digita as mesmas provas da mesma turma, e um esquece. O app é usado sozinho, sem crescimento de boca a boca.
- **Como funciona:** o aluno cria uma "Turma" (por exemplo, "ADS 3º período") e compartilha um código ou link. Prazos marcados como "da turma" aparecem para todos, e cada um conclui no seu próprio app. Há limite de moderação: só quem criou o item edita.
- **Na stack atual:**
  - Tabelas `groups`, `group_members` e `group_tasks`.
  - RLS por associação: `exists (select 1 from group_members where group_id = … and user_id = (select auth.uid()))`.
  - Uma função `join_group(code)` com `security definer` e limite de tentativas.
  - Supabase Realtime para novos prazos; o link de convite abre o app pelo esquema `foca://`.
- **Como medir:** convites enviados e aceitos (coeficiente viral); porcentagem de usuários em pelo menos uma turma; retenção D30 de membros comparada a quem não participa de turma.

### 3.3 Ritual diário de 30 segundos + resumo semanal
- **Problema:** a constância cai no meio do semestre. A sequência atual pune o primeiro deslize e ninguém revisa a semana.
- **Como funciona:**
  - **De manhã, no horário escolhido:** uma notificação diz "3 coisas para hoje" e abre uma tela que pede para escolher as 3 prioridades.
  - **À noite:** um resumo ("2 de 3 feitas, 50 min de foco").
  - **No domingo:** o resumo da semana, com as provas que vêm pela frente e um botão "planejar semana".
  - **Sequência flexível:** o aluno ganha 1 "descanso" por semana sem quebrar a sequência.
- **Na stack atual:**
  - Notificações locais repetitivas (`expo-notifications`, com o gatilho diário a confirmar nos tipos da versão instalada).
  - Coluna `pinned_on date` nas tarefas, para as prioridades do dia.
  - O resumo é calculado no cliente a partir dos dados que já existem.
  - Na web, o mesmo ritual aparece ao abrir o app.
- **Como medir:** porcentagem de dias com ritual concluído; taxa de abertura da notificação; DAU/MAU; tamanho médio da sequência; retenção da semana 4.

---

## 4. Melhorias técnicas, performance e segurança

**Segurança e Supabase**
- ✅ **RLS** em `tasks` e `focus_sessions` está correta (testei com dois usuários simulados no banco). Para cada tabela nova, crie as políticas na mesma migração e rode os advisors do Supabase.
- ✅ **A chave publishable é pública por natureza** (está em `eas.json` e `web.yml`). O que protege os dados é a RLS. Nunca use a `service_role` no cliente nem em `EXPO_PUBLIC_*`.
- **Senhas e CAPTCHA:** ligar a proteção contra senhas vazadas e o CAPTCHA no Auth.
- **Confirmação e e-mails:** manter a confirmação de e-mail ligada e configurar um SMTP próprio.
- **Validações no banco:** limitar o tamanho dos campos no Postgres (já existe nas colunas de texto) e, nas tabelas novas, validar valores (por exemplo, `minutes` entre 1 e 240, como já é feito).
- **Projeto pausado:** para evitar a pausa no plano gratuito, uma GitHub Action semanal que faz uma consulta simples cumpre o papel. 🔎 Verifique as regras atuais do plano gratuito.

**Offline-first e sincronização**
- **Coluna `updated_at`:** adicionar `updated_at timestamptz default now()` com trigger em `tasks`.
- **Sincronização incremental:** `select … where updated_at > último_sync`, mais uma tabela ou coluna de exclusões (`deleted_at`, para soft delete), para os outros aparelhos saberem o que sumiu.
- **Fila de envio (outbox):** no AsyncStorage, com os IDs gerados no cliente (`crypto.randomUUID`, para que um mesmo item enviado duas vezes não vire dois) e reenvio com espera crescente. Conflito: vence a última alteração, por `updated_at`. Para um app pessoal, isso basta.
- **Quando sincronizar:** ao abrir, ao voltar para o primeiro plano e quando a rede voltar. 🔎 O pacote `@react-native-community/netinfo` é o caminho comum; confirme a versão com `npx expo install`.
- **Banco local:** se o volume crescer, migrar o cache de JSON no AsyncStorage para `expo-sqlite`.

**Modelagem e índices**
- **Índice parcial para pendentes:** `create index on tasks (user_id, due_date) where not done`.
- **Índice de `updated_at`:** um índice em `(user_id, updated_at)` para a sincronização incremental.
- **Tabelas novas:** `subjects` (`id`, `user_id`, `name`, `color`), com `tasks.subject_id` no lugar de texto livre. A migração pode ser gradual: manter `subject` e preencher `subject_id`.

**Notificações confiáveis**
- **Função idempotente:** uma única função `reconcileReminders(tasks)` que lê o agendado (`getAllScheduledNotificationsAsync`), cancela o que não bate e agenda as próximas N (cerca de 40 no máximo), usando o ID da tarefa no `data` da notificação. Chamar depois de cada `refresh()` e ao abrir o app.
- **Mapa no AsyncStorage:** deixa de ser a fonte de verdade (hoje é o `studyflow`/`foca:reminders` em `notifications.ts`).
- **Web:** notificações web exigem push do servidor (Edge Function + VAPID). Fica para depois.

**Bundle e tempo de abertura**
- **Fontes:** importar só as 5 variações usadas pelos subcaminhos do pacote (por exemplo, `@expo-google-fonts/inter/400Regular`, 🔎 conferir o caminho exato na versão instalada). Na web, considere 3 variações (400/600/800).
- **Ícones:** avaliar o custo da fonte Material na web (956 KB). Uma alternativa é desenhar os poucos ícones da web em SVG.
- **Rotas:** carregar rotas raras sob demanda (modal de tarefa, Perfil) e medir com `npx expo export` antes e depois de cada mudança.
- **Medição:** registrar o tamanho do bundle no CI, falhando se crescer mais de X%.

**Erros, monitoramento e analytics**
- **Erros:** Sentry (`@sentry/react-native`, plano gratuito), com source maps no EAS Update, e um Error Boundary global com "Tentar de novo".
- **Analytics:** PostHog (plano gratuito) ou uma tabela `events` no Supabase com poucos eventos (`task_created{source: quickadd|form, parsed_date: bool}`, `focus_completed`, `reminder_opened`, `retention`). Atenção à LGPD: avise na Política de Privacidade e não envie títulos de tarefas.

**Testes e CI/CD**
- **Testes unitários:** Jest com `jest-expo` para `dates.ts` (parser e rótulos), `DataProvider` (stats) e a futura `reconcileReminders`.
- **Teste de ponta a ponta na web:** o mesmo Playwright já usado manualmente, com o Supabase simulado, cobrindo login, criação rápida e concluir com desfazer.
- **Ordem do CI:** `tsc` + `lint` + testes em cada push e PR, e só depois os jobs de web e EAS Update (`needs:`).
- **Expo Go:** gravar o `projectId` e o `owner` no `app.json` uma vez e tirar `eas init --force` do workflow. Publicar o EAS Update em canais (`preview` para PRs, `production` na `main`).

---

## 5. Priorização

| # | Sugestão | Área | Impacto | Esforço | Quadrante |
|---|---|---|---|---|---|
| 1 | CI com tsc + lint + testes do parser antes de publicar | Técnica | Alto | Baixo | Ganho rápido |
| 2 | Avisar quando a data foi palpite + chips de tipo/data tocáveis na prévia | UX | Alto | Baixo | Ganho rápido |
| 3 | `refresh()` ao voltar para o app + virada do dia | Funcionalidade | Alto | Baixo | Ganho rápido |
| 4 | Reconciliar lembretes a cada sincronização (multiaparelho, limite do iOS) | Funcionalidade | Alto | Médio | Fazer agora |
| 5 | Ampliar o parser ("dia 15", "15 de dez", "em N dias", "próxima sexta") e extrair a matéria | Funcionalidade | Alto | Médio | Fazer agora |
| 6 | Fila de envio offline com IDs do cliente + `updated_at` | Técnica | Alto | Médio | Fazer agora |
| 7 | Preferência de horário dos lembretes e antecedência para provas | Funcionalidade | Alto | Médio | Fazer agora |
| 8 | Importar só as fontes usadas (bundle web) | Técnica | Médio | Baixo | Ganho rápido |
| 9 | Perfil: editar nome, estado real dos lembretes, tema | UX | Médio | Baixo | Ganho rápido |
| 10 | Pedido de permissão de notificação com contexto | UX | Médio | Baixo | Ganho rápido |
| 11 | Timer do foco persistente (sobrevive ao app fechado) | Funcionalidade | Médio | Baixo | Ganho rápido |
| 12 | Sentry + Error Boundary | Técnica | Alto | Baixo | Ganho rápido |
| 13 | CAPTCHA, senhas vazadas e SMTP próprio | Segurança | Alto | Baixo | Ganho rápido |
| 14 | Onboarding de 3 telas (nome, matérias, horário de estudo) | UX | Alto | Médio | Fazer agora |
| 15 | Plano de revisão automático para provas | Funcionalidade | Alto | Alto | Planejar |
| 16 | Ritual diário + resumo semanal + sequência flexível | Funcionalidade | Alto | Médio | Planejar |
| 17 | Turmas com prazos compartilhados | Funcionalidade | Alto | Alto | Planejar |
| 18 | Tabela `subjects` (cores, filtros reais) | Técnica | Médio | Médio | Planejar |
| 19 | Analytics de eventos mínimos (PostHog ou tabela) | Técnica | Médio | Baixo | Ganho rápido |
| 20 | Índice parcial de pendentes + sincronização incremental | Técnica | Médio | Médio | Planejar |
| 21 | Busca e ações em lote na tela Tarefas | UX | Médio | Médio | Planejar |
| 22 | Horário opcional na tarefa ("às 14h", aviso 1h antes) | Funcionalidade | Médio | Médio | Planejar |
| 23 | Exportar dados (LGPD) + exclusão com confirmação forte | Segurança | Médio | Baixo | Ganho rápido |
| 24 | Service worker (web abre offline) | Técnica | Médio | Médio | Deixar para depois |
| 25 | Push na web (Edge Function + VAPID) | Funcionalidade | Médio | Alto | Deixar para depois |
| 26 | Widget na tela inicial (precisa de build nativo próprio) | Funcionalidade | Médio | Alto | Deixar para depois |
| 27 | Teste de ponta a ponta na web no CI (Playwright) | Técnica | Médio | Médio | Planejar |
| 28 | Workflow do Expo Go sem `eas init --force` (ID salvo no `app.json`) | Técnica | Baixo | Baixo | Ganho rápido |
| 29 | Ação semanal para evitar a pausa do Supabase gratuito | Técnica | Médio | Baixo | Ganho rápido |
| 30 | Entrar com Apple (quando houver conta paga) | Funcionalidade | Médio | Médio | Deixar para depois |

### Roteiro

**Fase 1 — próximas 2 semanas (confiança no básico)**
1, 2, 3, 8, 9, 10, 11, 12, 13, 28 e 29, e começar o 5 (parser) já com testes.
*Resultado esperado:* nada quebra em produção sem aviso, o aluno entende o que o app entendeu e o app fica atualizado entre aparelhos.

**Fase 2 — próximo mês (o app aguenta o dia a dia real)**
4, 5, 6, 7, 14, 19 e 23.
*Resultado esperado:* criar tarefa offline, lembretes no horário certo em qualquer aparelho, primeiro uso guiado e métricas para decidir a fase 3.

**Fase 3 — futuro (retenção e crescimento)**
16 (ritual), depois 15 (plano de revisão) e 18 (matérias), depois 17 (turmas), 20, 21, 22 e 27. Quando houver orçamento e público: 24, 25, 26 e 30.
*Por que nessa ordem:* o ritual é o mais barato e mede constância; o plano de revisão usa os dados de matérias; turmas é o maior esforço e depende de o app já reter bem.

---

## Status da implementação (27/11/2026)

| # | Sugestão | Status |
|---|---|---|
| 1 | CI com tsc + lint + testes antes de publicar | ✅ `ci.yml` (checks → web + e2e → deploy) |
| 2 | Avisar palpite de data + chips tocáveis | ✅ `QuickAdd.tsx` |
| 3 | Sincronizar ao voltar para o app + virada do dia | ✅ `DataProvider.tsx` (AppState, online, timer da meia-noite) |
| 4 | Reconciliar lembretes (multiaparelho, limite do iOS) | ✅ `reminderPlan.ts` + `notifications.ts` |
| 5 | Parser ampliado + matéria automática | ✅ `parser.ts` (46 testes) |
| 6 | Fila offline com IDs do cliente + `updated_at` | ✅ `sync.ts` + migração 0003 |
| 7 | Horário dos lembretes e antecedência para provas | ✅ Perfil e onboarding |
| 8 | Importar só as fontes usadas | ✅ 18 → 5 arquivos da Inter |
| 9 | Perfil: nome, estado real dos lembretes, tema | ✅ |
| 10 | Permissão de notificação com contexto | ✅ `NotificationPrompt` + onboarding |
| 11 | Timer do foco persistente | ✅ |
| 12 | Monitoramento de erros + Error Boundary | ✅ tabela `error_logs` (Sentry fica opcional: exige conta) |
| 13 | CAPTCHA, senhas vazadas e SMTP próprio | ⏳ Depende de configuração no painel (abaixo) |
| 14 | Onboarding de 3 telas | ✅ `onboarding.tsx` |
| 15 | Plano de revisão automático | ✅ `study_blocks` + Hoje + Foco |
| 16 | Ritual diário + resumo semanal + sequência flexível | ✅ `ritual.tsx`, `weekly.tsx`, `stats.ts` |
| 17 | Turmas | ✅ `groups.tsx` + RLS testada |
| 18 | Tabela `subjects` | ✅ `subjects.tsx` |
| 19 | Analytics de eventos mínimos | ✅ tabela `events` |
| 20 | Índice parcial + sync incremental | ✅ migração 0003 |
| 21 | Busca e ações em lote | ✅ `tasks.tsx` |
| 22 | Horário opcional na tarefa | ✅ parser, formulário e lembrete 1h antes |
| 23 | Exportar dados + exclusão forte | ✅ Perfil |
| 24 | Service worker (web offline) | ✅ `public/sw.js` |
| 25 | Push na web | ⏸️ Adiado: exige servidor de push (VAPID + Edge Function + agendador) |
| 26 | Widget na tela inicial | ⏸️ Adiado: exige build nativo próprio e conta Apple paga para testar no iPhone |
| 27 | Teste de ponta a ponta no CI | ✅ `e2e/smoke.cjs` (23 verificações) |
| 28 | Workflow do Expo Go sem `--force` | ✅ |
| 29 | Evitar pausa do Supabase gratuito | ✅ `keepalive.yml` |
| 30 | Entrar com Apple | ⏸️ Adiado: exige conta Apple paga (botão removido a pedido) |

### O que depende do dono do projeto
- **Supabase → Authentication → Attack Protection**: ligar CAPTCHA (Cloudflare Turnstile, gratuito) e a proteção contra senhas vazadas (pode exigir plano pago).
- **Supabase → Authentication → SMTP Settings**: configurar um envio próprio (ex.: Resend) antes de divulgar o app.
- **GitHub → Settings → Secrets → `EXPO_TOKEN`**: para publicar no Expo Go automaticamente.
