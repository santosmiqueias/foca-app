# Foca

**Foca** é um app mobile (Android e iPhone) para estudantes organizarem **provas, trabalhos e tarefas**, com **lembretes** na hora certa e um **modo foco (Pomodoro)**. Pensado para ser rápido: abrir, digitar uma frase e pronto.

Feito com **Expo (React Native + TypeScript)** e **Supabase** (contas, banco de dados e segurança por usuário).

## O que o app faz

- **Entrar em segundos**: Google, código por e-mail (sem senha) ou cadastro próprio com e-mail e senha.
- **Criação rápida por frase**: digite `prova de cálculo sexta` e o app entende o tipo (prova) e a data (próxima sexta). Também entende `hoje`, `amanhã`, `depois de amanhã`, `semana que vem`, dias da semana e datas como `15/12`.
- **Tela Hoje**: atrasadas, o que vence hoje e os próximos 7 dias, com contadores.
- **Tarefas**: pendentes e concluídas, agrupadas por prazo, com filtros por tipo e matéria.
- **Lembretes**: notificação às 9h da véspera e às 9h do dia da entrega (pode desligar por tarefa).
- **Modo foco**: Pomodoro de 25 ou 50 minutos com pausas, ligado a uma tarefa, que continua contando com o app em segundo plano e avisa ao terminar. Mostra minutos de hoje, da semana e a sequência de dias.
- **Desfazer** ao concluir ou excluir, tema claro/escuro automático e cache local (abre na hora, mesmo sem internet).
- **Excluir conta** dentro do app (exigência da App Store e do Google Play).

## Estrutura

```text
src/
  app/                 # telas (Expo Router)
    (auth)/            # boas-vindas, e-mail com código, cadastro/login com senha
    (tabs)/            # Hoje, Tarefas, Foco, Perfil
    task/              # criar e editar tarefa (modal)
  components/          # TaskRow, QuickAdd, TaskForm, ProgressRing, UI básica
  lib/                 # supabase, auth, datas (parser de frases), notificações
  providers/           # AuthProvider, DataProvider (dados + cache), UndoProvider
  theme/               # cores, espaçamentos e tipografia (claro/escuro)
supabase/migrations/   # tabelas, segurança (RLS) e função de exclusão de conta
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
npx tsc --noEmit        # checagem de tipos
npx expo lint           # lint
npx expo-doctor         # diagnóstico de dependências
```

## Próximos passos sugeridos

- Grade de horários das aulas e controle de faltas
- Notas e média por matéria
- Widget na tela inicial com as entregas do dia
- Sincronização em tempo real entre aparelhos (Supabase Realtime)
