# Tela Hoje — redesign (identidade StudyTask)

> **Janeiro de 2027:** o Foca adotou a identidade visual do **StudyTask**, o projeto irmão em React: índigo `#4F46E5` para ações com violeta de acento, títulos em Plus Jakarta Sans e texto em Inter, indicadores coloridos e uma faixa à esquerda de cada tarefa pela situação do prazo (vermelho atrasada, laranja vence logo, azul no prazo, verde concluída). Onde uma cor do StudyTask ficava abaixo de 4,5:1 em texto, o app usa um tom mais escuro e deixa a cor original para faixas e ícones. A hierarquia abaixo continua valendo.

## Hierarquia, de cima para baixo

| # | Bloco | Por quê | Telas pequenas · Escuro · Web |
|---|---|---|---|
| 1 | **Cabeçalho**: data (small, muted), saudação (hero 32 ExtraBold), frase-resumo (body, secundário) | Orienta em 1 segundo: quando, para quem e o que fazer primeiro. Hierarquia por peso e tamanho, não por cor. | Saudação quebra em 2 linhas no SE; `maxFontSizeMultiplier` 1.4 evita estourar com fonte grande. |
| 2 | **SyncBanner** (só com erro de sincronização) | Discreto (superfície alternativa + ícone de nuvem), com ação "Tentar". O app segue funcionando com o cache. | Mesma cor neutra nos dois temas. |
| 3 | **QuickAdd** (protagonista) | Maior alvo da tela: borda de 1,5 px que fica grafite com foco, botão de enviar grafite de 44 px. Enquanto digita, mostra o que entendeu (tipo + data + lembrete). Vazio, mostra exemplos tocáveis. | Exemplos rolam na horizontal; na web o foco aparece na borda do card. |
| 4 | **DaySummary**: anel de progresso do dia + Atrasadas · Hoje · 7 dias | Substitui as 3 pílulas coloridas por um card sóbrio. Só "Atrasadas" ganha cor, e só quando > 0. Números tabulares. | Contadores dividem a largura igualmente; rótulos em 1 linha. |
| 5 | **Seções** Atrasadas / Hoje / Próximos 7 dias | Título pequeno e semibold + contador. "Atrasadas" leva ícone e cor de erro. As concluídas hoje ficam riscadas no fim de "Hoje", para o progresso ficar visível. | Linhas com área de toque ≥ 44 px; títulos longos quebram em 2 linhas. |
| 6 | **FocusCard** (ou **EmptyState** quando não há pendências) | Único bloco verde-água da tela: o ponto de cor da marca. O estado vazio comemora, ensina o QuickAdd com um exemplo e leva ao Modo Foco. | No escuro, o verde-água claro (#2DD4BF) aparece sobre fundo #0F2E2B. |

**TaskRow:** checkbox redondo animado (Reanimated) · título bodyStrong · selo do tipo (prova preenchida, trabalho contornado, tarefa sem selo) · matéria · data relativa ("Amanhã", "Sex, 12/12", "Vence hoje" em alerta, "Atrasada há 2 dias" em erro com ícone) · sino quando o lembrete está ativo. Deslizar para a direita conclui; para a esquerda mostra **Amanhã** e **Excluir**. Toda ação tem "Desfazer" e também está disponível nas ações de acessibilidade (VoiceOver/TalkBack).

**Carregamento:** esqueleto que pulsa (respeita "reduzir movimento"). **Puxar para atualizar** sincroniza com o Supabase.

## Tokens (src/theme/index.ts)
- `palette.light` / `palette.dark`: índigo (`primary`, `primaryText`, `accent`), verde do foco, `upcoming`, semânticas, `due*` (faixa pela situação do prazo), `kind*` por tipo, `overlay` (toast) e `skeleton`.
- `fonts`: Inter 400/500/600/700/800 (expo-font). Sempre `fontFamily`, nunca `fontWeight`, para funcionar no Android.
- `type`: hero 32 · title 24 · heading 18 · body 16 · bodyStrong 16 · small 14 · smallStrong 14 · caption 12, com lineHeight e letterSpacing.
- `tabular`: `fontVariant: ['tabular-nums']`.
- `spacing` 4/8/12/16/24/32 · `radius` 10/14/20/28/pill · `touchTarget` 44.
- `shadows` sm/md (leves no claro, nenhuma no escuro) · `motion` 150/220/320 ms + mola.

## Contraste (WCAG AA)
Texto muted #71717A sobre #F7F7F8 ≈ 4,6:1; #8B8B94 sobre #151518 ≈ 5,6:1. O verde-água #0D9488 é usado só em ícones e superfícies; texto sobre o fundo suave do foco usa #115E59 (claro) e #5EEAD4 (escuro).
