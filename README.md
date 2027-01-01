<p align="center">
  <img src="assets/images/icon.png" width="96" height="96" alt="Ícone do Foca" />
</p>

<h1 align="center">Foca</h1>

<p align="center">
  <strong>Provas, trabalhos e tarefas num lugar só. Abrir, digitar uma frase e pronto.</strong>
</p>

<p align="center">
  <a href="https://github.com/santosmiqueias/foca-app/actions/workflows/ci.yml"><img src="https://github.com/santosmiqueias/foca-app/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://santosmiqueias.github.io/foca-app/"><img src="https://img.shields.io/badge/testar-no%20navegador-18181B" alt="Testar no navegador" /></a>
  <img src="https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo" alt="Expo SDK 58" />
  <img src="https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-3ECF8E?logo=supabase&logoColor=white" alt="Supabase" />
</p>

<p align="center">
  <img src="docs/screenshots/hoje.png" width="19%" alt="Tela Hoje" />
  <img src="docs/screenshots/criacao-rapida.png" width="19%" alt="Criação rápida por frase" />
  <img src="docs/screenshots/tarefas.png" width="19%" alt="Tarefas" />
  <img src="docs/screenshots/foco.png" width="19%" alt="Modo foco" />
  <img src="docs/screenshots/hoje-escuro.png" width="19%" alt="Tema escuro" />
</p>

**Foca** é um app mobile (Android e iPhone) para estudantes organizarem **provas, trabalhos e tarefas**, com **lembretes** na hora certa e um **modo foco (Pomodoro)**. Feito com **Expo (React Native + TypeScript)** e **Supabase** (contas, banco de dados e segurança por usuário).

**Testar agora:** [santosmiqueias.github.io/foca-app](https://santosmiqueias.github.io/foca-app/) (no computador abre dentro de uma moldura de celular; no iPhone, use "Adicionar à Tela de Início").

## O que o app faz

- **Entrar em segundos**: Google, código por e-mail (sem senha) ou cadastro com e-mail e senha. Primeiro uso em 3 passos (nome, matérias e rotina).
- **Criação rápida por frase**: `prova de cálculo sexta às 14h` vira uma prova de Cálculo para sexta, 14h. Entende hoje/amanhã, "dia 15", "15 de dezembro", "em 3 dias", "próxima terça", "fim do mês" e horários. Quando não encontra a data, avisa que usou amanhã; tipo e data podem ser corrigidos tocando nos chips.
- **Hoje**: prioridades do dia, revisões de hoje, atrasadas, hoje e próximos 7 dias, com resumo e anel de progresso (os contadores levam à seção).
- **Tarefas**: busca, filtros por tipo e matéria (com cores), ações em lote (concluir, adiar, excluir) e gestos de deslizar.
- **Lembretes no horário que você escolhe**: véspera e dia, 1h antes quando a tarefa tem horário, aviso extra antes de provas. São reconciliados a cada sincronização, então valem para tarefas criadas em qualquer aparelho.
- **Plano de revisão automático**: ao criar uma prova, blocos de estudo em D-7, D-4, D-2 e D-1 que aparecem em Hoje e iniciam o foco.
- **Modo foco**: 15/25/50 min, pausa longa a cada 4 ciclos, sobrevive ao app fechado, pergunta se você concluiu a tarefa, meta diária e sequência flexível (1 dia de descanso por semana).
- **Ritual da manhã e resumo semanal**: escolher 3 prioridades em 30 segundos; resumo de domingo com o que vem pela frente.
- **Turmas**: por código de convite, de dois tipos. **Com colegas** (colaborativa): qualquer membro cadastra prazos para todos. **De aula**: só o professor publica atividades, e quem entra pelo código é aluno. Cada um conclui no seu app. As permissões são garantidas pelo banco (RLS), não só pela tela.
- **Offline de verdade**: tudo é salvo no aparelho e entra numa fila que sincroniza quando a internet volta, sem duplicar. Na web, o app abre sem internet depois da primeira visita.
- **Perfil**: nome, preferências (lembretes, foco, meta, tema claro/escuro/automático), matérias, turmas, exportar dados (LGPD) e excluir conta com confirmação forte.

## Estrutura

```text
src/
  app/                 # telas (Expo Router)
    (auth)/            # boas-vindas, e-mail com código, cadastro/login com senha
    (tabs)/            # Hoje, Tarefas, Foco, Perfil
    task/              # criar e editar tarefa (modal)
    onboarding.tsx     # primeiro uso
    ritual.tsx         # 3 prioridades do dia
    weekly.tsx         # resumo da semana
    groups.tsx         # turmas
    subjects.tsx       # matérias
  components/          # TaskRow, QuickAdd, TaskForm, ProgressRing, cards e UI básica
  lib/
    parser.ts          # criação rápida (frase → tarefa), coberto por testes
    sync.ts            # fila offline e mescla com o servidor (puro, testado)
    stats.ts           # estatísticas, sequência flexível, plano de revisão (puro, testado)
    reminderPlan.ts    # quais lembretes agendar (puro, testado)
    notifications.ts   # agenda/cancela de acordo com o plano (reconciliação)
    monitoring.ts      # erros e eventos de uso (tabelas do Supabase)
  providers/           # Auth, Settings (preferências na conta), Data (cache + fila + sync), Undo
  theme/               # paleta Grafite, Inter, espaçamentos, sombras, animações
supabase/migrations/   # tabelas, RLS, funções (exclusão de conta, turmas, papéis)
supabase/tests/        # testes de permissão do banco (pgTAP)
e2e/                   # teste de ponta a ponta e capturas de tela (Supabase simulado)
docs/                  # auditoria, decisões de design e capturas de tela
```

---

## Como colocar para funcionar

### 1. Supabase (já configurado)

O projeto **foca** já existe na sua conta (região São Paulo, plano gratuito):

- Painel: https://supabase.com/dashboard/project/lymvirddtmcbfzjazfdf
- Tabelas, regras de segurança (RLS) e a função de exclusão de conta já foram aplicadas (`supabase/migrations/`).
- A URL e a chave **publishable** já estão no `eas.json` (builds) e no `.env` local. Essa chave é pública por natureza: quem protege os dados são as regras de segurança do banco.

Para rodar localmente em outro computador, crie o `.env` a partir do exemplo e preencha com os mesmos valores do `eas.json`:

```bash
cp .env.example .env
```

> Nunca coloque a chave `service_role` no app.

### 2. Configurar o login

Em [**Authentication → URL Configuration**](https://supabase.com/dashboard/project/lymvirddtmcbfzjazfdf/auth/url-configuration), adicione em **Redirect URLs**:

- `foca://auth/callback` (app instalado / build de desenvolvimento)
- `exp://**` (para testar no Expo Go durante o desenvolvimento)

**E-mail com código (sem senha)**
Em [**Authentication → Email Templates → Magic Link**](https://supabase.com/dashboard/project/lymvirddtmcbfzjazfdf/auth/templates), troque o corpo do e-mail para mostrar o código, por exemplo:

```html
<h2>Seu código do Foca</h2>
<p>Use este código para entrar: <strong style="font-size:24px">{{ .Token }}</strong></p>
<p>Ele expira em alguns minutos. Se não foi você, ignore este e-mail.</p>
```

**Cadastro com e-mail e senha**
Já vem ativado. Em **Authentication → Providers → Email**, escolha se o usuário precisa confirmar o e-mail antes de entrar (recomendado). Para produção, configure um **SMTP próprio** (Resend, Postmark, SendGrid…): o envio padrão do Supabase tem limite baixo de e-mails por hora.

**Google**
1. No [Google Cloud Console](https://console.cloud.google.com), crie um projeto, configure a **tela de consentimento OAuth** e crie uma credencial **OAuth client ID** do tipo **Web application**.
2. Em **Authorized redirect URIs**, coloque a URL de callback mostrada no Supabase em **Authentication → Providers → Google** (`https://lymvirddtmcbfzjazfdf.supabase.co/auth/v1/callback`).
3. Cole o **Client ID** e o **Client Secret** em [**Authentication → Providers → Google**](https://supabase.com/dashboard/project/lymvirddtmcbfzjazfdf/auth/providers) e ative.

### 3. Rodar no celular

```bash
npm install
```

```bash
npx expo start
```

Escaneie o QR code com o app **Expo Go** (Android) ou com a câmera (iPhone).

> No Expo Go funcionam o e-mail com código, o cadastro com senha e o Google. As **notificações** completas exigem um **build de desenvolvimento**:
>
> ```bash
> npx eas-cli@latest build --profile development --platform ios
> ```

### Versão web para testar pelo navegador

A cada push na `main`, o GitHub Actions publica uma versão web do Foca em:
**https://santosmiqueias.github.io/foca-app/**

Abre em qualquer navegador, inclusive no Safari do iPhone. No iPhone, use **Compartilhar → Adicionar à Tela de Início** para abrir como um app. A versão web serve para testar: lembretes por notificação e haptics só existem no app instalado.

No **computador**, o link abre automaticamente numa moldura de iPhone (`celular.html`); no **celular**, abre o app em tela cheia. Para abrir sem moldura no computador, use `?moldura=0`. Para ver o app do seu `npx expo start` na moldura: `celular.html?src=http://localhost:8081`.

Para funcionar, faça uma vez:
1. No GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. No Supabase, em [URL Configuration](https://supabase.com/dashboard/project/lymvirddtmcbfzjazfdf/auth/url-configuration): em **Site URL**, coloque `https://santosmiqueias.github.io/foca-app/` e, em **Redirect URLs**, adicione `https://santosmiqueias.github.io/foca-app/**`.

### Testar o app nativo no iPhone de graça (Expo Go + EAS Update)

A cada push na `main`, o GitHub Actions publica o app no **EAS Update** (workflow `expo-go.yml`). No celular, ele abre pelo app **Expo Go**, sem computador ligado e sem conta Apple Developer.

Configuração (uma vez):
1. Crie uma conta gratuita em [expo.dev](https://expo.dev/signup).
2. Em **Account settings → Access tokens**, crie um token (ex.: `github-actions`).
3. No GitHub, em **Settings → Secrets and variables → Actions → New repository secret**, crie `EXPO_TOKEN` com o token.
4. Rode o workflow **Publicar no Expo Go** (aba Actions → Run workflow).
5. No iPhone, instale o **Expo Go**, entre com a mesma conta Expo e abra o projeto **foca** (ou o link da página de updates mostrado no fim do workflow).

### 4. Publicar nas lojas

```bash
npx eas-cli@latest build --platform all
```

```bash
npx eas-cli@latest submit --platform all
```

> **Atenção (App Store):** pela diretriz 4.8 da Apple, um app que oferece login com Google no iPhone também precisa oferecer uma opção de login com foco em privacidade (como "Entrar com Apple"). Sem ela, a Apple pode recusar o app na revisão. O Google Play não tem essa exigência.

Antes de enviar, você vai precisar de: ícone e splash definitivos (`assets/images`), **Política de Privacidade** e **Termos de Uso** publicados num link, contas de desenvolvedor (Apple: US$ 99/ano; Google Play: US$ 25 uma vez) e o formulário de segurança de dados do Google Play.

## Comandos úteis

```bash
npm run check           # tipos + lint + testes unitários
npx supabase db start && npx supabase test db   # banco local em Docker + testes de permissão (pgTAP)
```

```bash
npx expo export --platform web && node scripts/web-pwa.mjs && node e2e/smoke.cjs   # teste de ponta a ponta
```

```bash
node e2e/screenshots.cjs http://localhost:4320/foca-app/   # refaz as capturas do README (com o site servido por scripts/serve-pages.cjs)
```

```bash
npx expo-doctor         # diagnóstico de dependências
```

## Testes, CI e monitoramento

- O workflow `.github/workflows/ci.yml` roda a cada push e PR: TypeScript, lint, testes unitários, **testes de permissão do banco** (as migrations aplicadas num Postgres local do Supabase e verificadas com pgTAP: aluno não publica em turma de aula, ninguém muda o próprio papel etc.), build web e um **teste de ponta a ponta no navegador** (`e2e/smoke.cjs`, com um Supabase simulado). Só depois de tudo passar ele publica no GitHub Pages e, se houver o segredo `EXPO_TOKEN`, no Expo Go.
- O `keepalive.yml` faz uma consulta leve por semana para o Supabase gratuito não pausar o projeto.
- Erros (com tela de "Tentar de novo") e alguns eventos de uso vão para as tabelas `error_logs` e `events` do próprio Supabase, sem o conteúdo das tarefas. Consulte no SQL Editor, por exemplo:

```sql
select name, count(*) from events where created_at > now() - interval '7 days' group by 1 order by 2 desc;
```

## Próximos passos sugeridos

- Push na web (servidor de push com VAPID + Edge Function + agendador)
- Widget na tela inicial (exige build nativo próprio)
- Entrar com Apple (exige conta Apple paga)
- Grade de horários das aulas, faltas e notas
- Sincronização em tempo real entre aparelhos (Supabase Realtime)

## Licença

Código sob a [licença MIT](LICENSE).
