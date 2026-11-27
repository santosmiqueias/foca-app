/**
 * Gera as capturas de tela do README com dados de exemplo (Supabase simulado).
 * Uso: node e2e/screenshots.cjs <url-base-do-app> [pasta]   (padrão: docs/screenshots)
 */
const { chromium, devices } = require('playwright');
const { createMock, fakeSession } = require('./mock-supabase.cjs');

const BASE = process.argv[2] || 'http://localhost:4320/foca-app/';
const OUT = process.argv[3] || 'docs/screenshots';
const SUPABASE = 'https://lymvirddtmcbfzjazfdf.supabase.co';
const STORAGE_KEY = 'sb-lymvirddtmcbfzjazfdf-auth-token';

const day = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

(async () => {
  const user = {
    id: '11111111-1111-1111-1111-111111111111', aud: 'authenticated', role: 'authenticated', email: 'aluno@exemplo.com',
    user_metadata: { full_name: 'Ana', foca_settings: { onboarded: true, notificationsExplained: true, _ts: Date.now() } },
    app_metadata: { provider: 'email' },
  };
  const mock = createMock({ url: SUPABASE, user });
  const subjects = [['Cálculo', '#2563EB'], ['Física', '#D97706'], ['Banco de Dados', '#059669'], ['Inglês', '#DB2777']];
  subjects.forEach(([name, color]) => mock.db.subjects.push({ id: `s-${name}`, user_id: user.id, name, color, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), deleted_at: null }));
  let seq = 0;
  const task = (title, kind, subject, offset, extra = {}) => ({
    id: `00000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`, user_id: user.id, title, kind, subject, due_date: day(offset), due_time: null, remind: true, notes: null,
    done: false, done_at: null, pinned_on: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), deleted_at: null, ...extra,
  });
  mock.db.tasks.push(
    task('Lista 3 de exercícios', 'tarefa', 'Física', -1),
    task('Revisar derivadas', 'tarefa', 'Cálculo', 0, { pinned_on: day(0) }),
    task('Resumo do capítulo 4', 'tarefa', 'Inglês', 0),
    task('Modelagem do projeto', 'trabalho', 'Banco de Dados', 0, { done: true, done_at: new Date().toISOString() }),
    task('Prova de Cálculo', 'prova', 'Cálculo', 3, { due_time: '14:00' }),
    task('Seminário de BD', 'trabalho', 'Banco de Dados', 5),
    task('Vocabulário unidade 6', 'tarefa', 'Inglês', 6),
  );
  const now = Date.now();
  for (let i = 0; i < 6; i++) {
    const start = new Date(now - i * 86400000 - 3600000);
    mock.db.focus_sessions.push({ id: `f-${i}`, user_id: user.id, task_id: null, minutes: 25 + (i % 2) * 25, started_at: start.toISOString(), created_at: start.toISOString() });
  }

  const browser = await chromium.launch();
  const context = await browser.newContext({ ...devices['iPhone 14'] });
  await context.addInitScript(([key, value]) => { if (!localStorage.getItem('shots-boot')) { localStorage.setItem(key, value); localStorage.setItem('shots-boot', '1'); } }, [STORAGE_KEY, JSON.stringify(fakeSession(user))]);
  await context.route(mock.pattern, (route) => mock.handle(route));
  const page = await context.newPage();
  const visible = (locator) => locator.filter({ visible: true });
  const shot = async (name) => {
    await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur()).catch(() => {});
    await page.screenshot({ path: `${OUT}/${name}.png` });
  };

  await page.goto(BASE);
  await page.getByText(/, Ana!/).waitFor({ timeout: 15000 });
  await page.waitForTimeout(1500);
  await shot('hoje');

  const input = page.getByPlaceholder('O que você precisa fazer?');
  await input.fill('prova de física sexta às 10h');
  await page.waitForTimeout(400);
  await shot('criacao-rapida');
  await input.fill('');

  await visible(page.getByRole('tab', { name: /Tarefas/ })).first().click();
  await page.waitForTimeout(800);
  await shot('tarefas');

  await visible(page.getByRole('tab', { name: /Foco/ })).first().click();
  await page.waitForTimeout(800);
  await shot('foco');

  await page.emulateMedia({ colorScheme: 'dark' });
  await visible(page.getByRole('tab', { name: /Hoje/ })).first().click();
  await page.waitForTimeout(800);
  await shot('hoje-escuro');

  if (process.env.DUMP) console.log(await page.locator('body').innerText());
  await browser.close();
  console.log(`Capturas salvas em ${OUT}`);
})().catch((err) => { console.error(err); process.exit(1); });
