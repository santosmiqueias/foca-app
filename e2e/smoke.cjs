/**
 * Teste de ponta a ponta da versão web com Supabase simulado.
 * Uso: node e2e/smoke.cjs <url-base-do-app> [pasta-de-prints]
 * Ex.: node e2e/smoke.cjs http://localhost:4320/foca-app/ /tmp/prints
 */
const { chromium, devices } = require('playwright');
const { createMock, fakeSession } = require('./mock-supabase.cjs');

const BASE = process.argv[2] || 'http://localhost:4320/foca-app/';
const SHOTS = process.argv[3];
const SUPABASE = 'https://lymvirddtmcbfzjazfdf.supabase.co';
const STORAGE_KEY = 'sb-lymvirddtmcbfzjazfdf-auth-token';

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? '✅' : '❌'} ${name}${detail ? ` — ${detail}` : ''}`);
}

(async () => {
  const browser = await chromium.launch();
  const user = { id: '11111111-1111-1111-1111-111111111111', aud: 'authenticated', role: 'authenticated', email: 'aluno@exemplo.com', user_metadata: { full_name: 'aluno' }, app_metadata: { provider: 'email' } };
  const mock = createMock({ url: SUPABASE, user });
  const context = await browser.newContext({ ...devices['iPhone 14'] });
  await context.addInitScript(([key, value]) => { if (!localStorage.getItem('e2e-boot')) { localStorage.setItem(key, value); localStorage.setItem('e2e-boot', '1'); } }, [STORAGE_KEY, JSON.stringify(fakeSession(user))]);
  await context.route(mock.pattern, (route) => mock.handle(route));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
  const wait = (ms) => page.waitForTimeout(ms);
  // As abas mantêm telas anteriores montadas (ocultas): só conta o que está visível.
  const visible = (locator) => locator.filter({ visible: true });

  try {
    // 1) Onboarding
    await page.goto(BASE);
    await page.getByText('Como quer ser chamado?').waitFor({ timeout: 15000 });
    await shot('01-onboarding-nome');
    await page.getByLabel('Nome').fill('Miqueias');
    await page.getByRole('button', { name: 'Continuar' }).click();
    await page.getByRole('button', { name: 'Cálculo' }).click();
    await page.getByRole('button', { name: 'Física' }).click();
    await shot('02-onboarding-materias');
    await page.getByRole('button', { name: /Continuar com 2/ }).click();
    await page.getByRole('button', { name: '20h' }).click();
    await shot('03-onboarding-rotina');
    await page.getByRole('button', { name: 'Começar', exact: true }).click();
    await page.getByText(/, Miqueias!/).waitFor({ timeout: 10000 });
    check('Onboarding leva para Hoje com o nome', true);
    await wait(1500);
    check('Preferências salvas na conta', mock.state.user.user_metadata.foca_settings?.onboarded === true && mock.state.user.user_metadata.foca_settings?.reminderHour === 20);
    check('Nome atualizado na conta', mock.state.user.user_metadata.full_name === 'Miqueias');
    check('Matérias criadas no banco', mock.db.subjects.length === 2, mock.db.subjects.map((s) => s.name).join(', '));

    // 2) Criação rápida com matéria, horário e plano de revisão
    const input = page.getByPlaceholder('O que você precisa fazer?');
    await input.fill('prova de cálculo dia 15 às 14h');
    await wait(300);
    await shot('04-quickadd-previa');
    const preview = await page.getByLabel(/Data: .*Toque para mudar/).textContent().catch(() => '');
    check('Prévia mostra horário', /14:00/.test(preview || ''), preview);
    check('Prévia reconhece a matéria cadastrada', await page.getByText('Cálculo', { exact: true }).count() > 0);
    await page.getByRole('button', { name: 'Adicionar tarefa' }).click();
    await page.getByText(/blocos de revisão|Prova criada/).first().waitFor({ timeout: 5000 });
    await wait(1200);
    const exam = mock.db.tasks.find((t) => t.kind === 'prova');
    check('Prova salva com matéria e horário', !!exam && exam.subject === 'Cálculo' && exam.due_time === '14:00', JSON.stringify(exam && { subject: exam.subject, due_time: exam.due_time, due_date: exam.due_date }));
    check('Plano de revisão criado', mock.db.study_blocks.length >= 1, `${mock.db.study_blocks.length} blocos`);

    // 3) Palpite de data visível
    await input.fill('estudar biologia');
    await wait(300);
    check('Avisa quando a data é palpite', await page.getByText(/Não encontrei uma data/).count() > 0);
    await shot('05-quickadd-palpite');
    await page.getByRole('button', { name: /Data: .*palpite/ }).click();
    await page.getByRole('button', { name: 'Mudar data para hoje' }).click();
    await page.getByRole('button', { name: 'Adicionar tarefa' }).click();
    await wait(1200);
    const today = new Date(); const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    check('Correção da data pelo chip funciona', mock.db.tasks.some((t) => t.title === 'Estudar biologia' && t.due_date === iso));

    // 4) Concluir + desfazer
    await visible(page.getByRole('checkbox', { name: 'Concluir Estudar biologia' })).first().click();
    await page.getByText('Tarefa concluída.').waitFor({ timeout: 4000 });
    await wait(800);
    check('Concluir sincroniza', mock.db.tasks.find((t) => t.title === 'Estudar biologia')?.done === true);
    await visible(page.getByRole('button', { name: 'Desfazer' })).click();
    await wait(1200);
    check('Desfazer reabre no servidor', mock.db.tasks.find((t) => t.title === 'Estudar biologia')?.done === false);
    await shot('06-hoje');

    // 5) Offline: cria sem internet e sincroniza quando volta
    mock.state.offline = true;
    await input.fill('lista 2 de física amanhã');
    await page.getByRole('button', { name: 'Adicionar tarefa' }).click();
    await wait(800);
    const visibleOffline = await visible(page.getByText('Lista 2 de física')).count() > 0;
    check('Offline: tarefa aparece na hora', visibleOffline);
    check('Offline: ainda não foi ao servidor', !mock.db.tasks.some((t) => t.title === 'Lista 2 de física'));
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    mock.state.offline = false;
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await wait(2500);
    const synced = mock.db.tasks.find((t) => t.title === 'Lista 2 de física');
    check('Volta da internet: fila sincroniza sem duplicar', !!synced && mock.db.tasks.filter((t) => t.title === 'Lista 2 de física').length === 1);

    // 6) Tarefas: busca e ação em lote
    await page.goto(`${BASE}tasks`);
    await page.getByLabel('Buscar tarefas').waitFor({ timeout: 10000 });
    await page.getByLabel('Buscar tarefas').fill('lista');
    await wait(300);
    check('Busca filtra', await visible(page.getByText('Lista 2 de física')).count() > 0 && await visible(page.getByText('Estudar biologia')).count() === 0);
    await page.getByLabel('Buscar tarefas').fill('');
    await visible(page.getByRole('button', { name: 'Selecionar' })).click();
    await visible(page.getByRole('checkbox', { name: 'Estudar biologia' })).click();
    await shot('07-tarefas-lote');
    await visible(page.getByRole('button', { name: 'Amanhã', exact: true })).click();
    await wait(1200);
    const tomorrow = new Date(Date.now() + 86400000); const isoT = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
    check('Lote: adiar para amanhã', mock.db.tasks.find((t) => t.title === 'Estudar biologia')?.due_date === isoT);

    // 7) Turmas
    await page.goto(`${BASE}groups`);
    await page.getByLabel('Nome da nova turma').fill('ADS 3');
    await page.getByRole('button', { name: 'Criar' }).click();
    await page.getByText('K7Q2MP').first().waitFor({ timeout: 5000 });
    check('Turma criada com código', mock.db.groups.length === 1);
    check('Turma com colegas é colaborativa', mock.db.groups[0].kind === 'colaborativa');
    await page.getByRole('button', { name: 'Sou professor' }).click();
    await page.getByLabel('Nome da nova turma').fill('Banco de Dados');
    await page.getByRole('button', { name: 'Criar' }).click();
    await page.getByRole('button', { name: 'Publicar atividade' }).waitFor({ timeout: 5000 });
    check('Turma de aula criada com o professor', mock.db.groups[1]?.kind === 'aula' && mock.db.group_members.some((m) => m.group_id === mock.db.groups[1].id && m.role === 'professor'));
    await shot('08-turmas');

    // 8) Ritual e resumo semanal abrem
    await page.goto(`${BASE}ritual`);
    await page.getByText('3 coisas para hoje').waitFor({ timeout: 8000 });
    await shot('09-ritual');
    check('Ritual do dia abre', true);
    await page.goto(`${BASE}weekly`);
    await page.getByText('Sua semana').waitFor({ timeout: 8000 });
    await shot('10-semana');
    check('Resumo semanal abre', true);

    // 9) Perfil: tema escuro
    await page.goto(`${BASE}profile`);
    await visible(page.getByRole('button', { name: 'Escuro' })).click();
    await wait(800);
    const bg = await page.evaluate(() => getComputedStyle(document.querySelector('#root > div') || document.body).backgroundColor);
    await shot('11-perfil-escuro');
    check('Tema escuro aplicado', mock.state.user.user_metadata.foca_settings?.theme === 'dark', bg);

    // 10) Foco abre com atalho de tarefa
    await page.goto(`${BASE}focus?taskId=${exam.id}&minutes=25`);
    await page.getByText(/FOCO · CICLO/).waitFor({ timeout: 8000 });
    check('Foco abre ligado à prova', await visible(page.getByText(exam.title)).count() > 0);
    await shot('12-foco');
  } catch (err) {
    check('Fluxo sem exceções', false, err.message.split('\n')[0]);
    await shot('erro');
    if (mock.db.error_logs.length) console.log('error_logs:', JSON.stringify(mock.db.error_logs.slice(0, 2).map((e) => ({ message: e.message, stack: (e.stack || '').split('\n').slice(0, 4).join(' / '), context: e.context })), null, 1));
  }

  check('Sem erros de JavaScript na página', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} verificações passaram.`);
  process.exit(failed.length ? 1 : 0);
})();
