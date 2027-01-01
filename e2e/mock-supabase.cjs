/**
 * Supabase simulado em memória para os testes de ponta a ponta (intercepta as requisições no navegador).
 * Guarda estado entre chamadas e permite simular falta de internet.
 */
const crypto = require('node:crypto');

function createMock({ url, user }) {
  const db = { tasks: [], focus_sessions: [], subjects: [], study_blocks: [], groups: [], group_members: [], group_tasks: [], group_task_done: [], events: [], error_logs: [] };
  const state = { offline: false, user: JSON.parse(JSON.stringify(user)), requests: [] };

  const json = (route, status, body) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
  const now = () => new Date().toISOString();
  const withDefaults = (table, row) => {
    const base = { id: row.id ?? crypto.randomUUID(), created_at: now(), updated_at: now() };
    if (['tasks', 'subjects', 'study_blocks', 'group_tasks'].includes(table)) base.deleted_at = null;
    if (table === 'tasks') Object.assign(base, { done: false, done_at: null, pinned_on: null, due_time: null, user_id: state.user.id });
    if (table === 'study_blocks') Object.assign(base, { done: false, done_at: null, user_id: state.user.id });
    if (table === 'subjects') Object.assign(base, { color: '#71717A', user_id: state.user.id });
    return { ...base, ...row };
  };
  const idFrom = (search, key = 'id') => (search.match(new RegExp(`${key}=eq\\.([^&]+)`)) || [])[1];

  async function handle(route) {
    const request = route.request();
    const u = new URL(request.url());
    const method = request.method();
    state.requests.push(`${method} ${u.pathname}`);
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    if (state.offline) return route.abort('internetdisconnected');

    if (u.pathname === '/auth/v1/user') {
      if (method === 'PUT') {
        const body = request.postDataJSON() || {};
        state.user.user_metadata = { ...state.user.user_metadata, ...(body.data || {}) };
      }
      return json(route, 200, state.user);
    }
    if (u.pathname.startsWith('/rest/v1/rpc/')) {
      const fn = u.pathname.split('/').pop();
      const body = request.postDataJSON() || {};
      if (fn === 'create_group') {
        const kind = body.group_kind || 'colaborativa';
        const group = { id: crypto.randomUUID(), name: body.group_name, code: 'K7Q2MP', owner_id: state.user.id, kind, created_at: now() };
        db.groups.push(group);
        db.group_members.push({ group_id: group.id, user_id: state.user.id, role: kind === 'aula' ? 'professor' : 'owner' });
        return json(route, 200, group);
      }
      if (fn === 'join_group') {
        const group = db.groups.find((g) => g.code === String(body.group_code).toUpperCase());
        return group ? json(route, 200, group) : json(route, 400, { message: 'codigo invalido' });
      }
      return json(route, 200, null);
    }
    const table = u.pathname.replace('/rest/v1/', '');
    if (!db[table]) return json(route, 404, { message: 'tabela desconhecida' });
    const single = (request.headers()['accept'] || '').includes('vnd.pgrst.object');
    const search = decodeURIComponent(u.search);

    if (method === 'GET') {
      let rows = db[table];
      if ('deleted_at' in (rows[0] || {}) && search.includes('deleted_at=is.null')) rows = rows.filter((r) => !r.deleted_at);
      const gt = search.match(/updated_at=gt\.([^&]+)/);
      if (gt) rows = rows.filter((r) => r.updated_at > gt[1]);
      return json(route, 200, rows);
    }
    if (method === 'POST') {
      const body = request.postDataJSON();
      const rows = (Array.isArray(body) ? body : [body]).map((row) => {
        if (table === 'group_task_done') { const r = { ...row, done_at: now() }; db[table].push(r); return r; }
        const existing = db[table].find((r) => r.id === row.id);
        if (existing) { Object.assign(existing, row, { updated_at: now() }); return existing; }
        const created = withDefaults(table, row);
        db[table].push(created);
        return created;
      });
      return json(route, 201, single ? rows[0] : rows);
    }
    if (method === 'PATCH') {
      const id = idFrom(search);
      const changes = request.postDataJSON() || {};
      const rows = db[table].filter((r) => r.id === id);
      rows.forEach((r) => Object.assign(r, changes, { updated_at: now() }));
      return json(route, 200, single ? rows[0] : rows);
    }
    if (method === 'DELETE') {
      const id = idFrom(search) || idFrom(search, 'group_task_id');
      db[table] = db[table].filter((r) => r.id !== id && r.group_task_id !== id);
      return json(route, 204, null);
    }
    return json(route, 405, {});
  }

  return { db, state, handle, pattern: `${url}/**` };
}

function fakeSession(user) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return { access_token: `${b64({ alg: 'HS256' })}.${b64({ sub: user.id, exp, role: 'authenticated' })}.sig`, refresh_token: 'r', expires_in: 3600, expires_at: exp, token_type: 'bearer', user };
}

module.exports = { createMock, fakeSession };
