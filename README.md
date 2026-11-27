# StudyFlow

App mobile (Android e iPhone) para estudantes organizarem **provas, trabalhos e tarefas**, com **lembretes** na hora certa e um **modo foco (Pomodoro)**. Pensado para ser rápido: abrir, digitar uma frase e pronto.

Feito com **Expo (React Native + TypeScript)** e **Supabase** (contas, banco de dados e segurança por usuário).

## O que o app faz

- **Entrar em segundos**: Apple, Google, código por e-mail (sem senha) ou cadastro próprio com e-mail e senha.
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

### 1. Criar o projeto no Supabase (gratuito)

1. Crie uma conta em [supabase.com](https://supabase.com) e um novo projeto.
2. Abra **SQL Editor**, cole o conteúdo de `supabase/migrations/0001_init.sql` e clique em **Run**.
3. Em **Project Settings → API**, copie a **Project URL** e a chave **anon/publishable**.
4. Na pasta do projeto, crie o arquivo `.env` a partir do exemplo e preencha:

   ```bash
   cp .env.example .env
   ```

   > Nunca coloque a chave `service_role` no app.

### 2. Configurar o login

Em **Authentication → URL Configuration**, adicione em **Redirect URLs**:

- `studyflow://auth/callback` (app instalado / build de desenvolvimento)
- `exp://**` (para testar no Expo Go durante o desenvolvimento)

**E-mail com código (sem senha)**
Em **Authentication → Email Templates → Magic Link**, troque o corpo do e-mail para mostrar o código, por exemplo:

```html
<h2>Seu código do StudyFlow</h2>
<p>Use este código para entrar: <strong style="font-size:24px">{{ .Token }}</strong></p>
<p>Ele expira em alguns minutos. Se não foi você, ignore este e-mail.</p>
```

**Cadastro com e-mail e senha**
Já vem ativado. Em **Authentication → Providers → Email**, escolha se o usuário precisa confirmar o e-mail antes de entrar (recomendado). Para produção, configure um **SMTP próprio** (Resend, Postmark, SendGrid…): o envio padrão do Supabase tem limite baixo de e-mails por hora.

**Google**
1. No [Google Cloud Console](https://console.cloud.google.com), crie um projeto, configure a **tela de consentimento OAuth** e crie uma credencial **OAuth client ID** do tipo **Web application**.
2. Em **Authorized redirect URIs**, coloque a URL de callback mostrada no Supabase em **Authentication → Providers → Google** (algo como `https://SEU-PROJETO.supabase.co/auth/v1/callback`).
3. Cole o **Client ID** e o **Client Secret** no provedor Google do Supabase e ative.

**Apple** (obrigatório na App Store quando o app oferece login com Google)
1. Precisa de uma conta paga no [Apple Developer Program](https://developer.apple.com/programs/).
2. No iPhone o app usa o login nativo da Apple: ative **Sign in with Apple** no App ID `com.studyflow.app` (o EAS faz isso no primeiro build) e, no Supabase, em **Providers → Apple**, adicione `com.studyflow.app` em **Client IDs**.
3. Para o login da Apple no Android, crie também um **Services ID**, uma **chave (.p8)** e preencha **Secret Key** no Supabase, conforme o guia do Supabase para Apple. A chave da Apple expira a cada 6 meses e precisa ser renovada.

### 3. Rodar no celular

```bash
npm install
```

```bash
npx expo start
```

Escaneie o QR code com o app **Expo Go** (Android) ou com a câmera (iPhone).

> No Expo Go funcionam o e-mail com código, o cadastro com senha e o Google. O **login nativo da Apple** e as **notificações** completas exigem um **build de desenvolvimento**:
>
> ```bash
> npx eas-cli@latest build --profile development --platform ios
> ```

### 4. Publicar nas lojas

```bash
npx eas-cli@latest build --platform all
```

```bash
npx eas-cli@latest submit --platform all
```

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
