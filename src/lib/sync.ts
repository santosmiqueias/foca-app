/**
 * Lógica pura da sincronização offline-first (sem React nem rede), para ser testada.
 * - Mudanças locais entram numa fila (outbox) e são aplicadas na tela na hora.
 * - Ao baixar do servidor, registros com operação pendente na fila mantêm a versão local.
 * - Conflito entre aparelhos: vence a alteração mais recente (updated_at).
 */
export type SyncTable = 'tasks' | 'subjects' | 'study_blocks' | 'focus_sessions' | 'group_task_done';

export type OutboxOp =
  | { opId: string; table: SyncTable; type: 'upsert'; id: string; row: Record<string, unknown>; attempts: number }
  | { opId: string; table: SyncTable; type: 'patch'; id: string; changes: Record<string, unknown>; attempts: number }
  | { opId: string; table: SyncTable; type: 'remove'; id: string; attempts: number };

/** Operação nova (sem opId/attempts), preservando a união discriminada. */
export type NewOutboxOp = OutboxOp extends infer T ? (T extends OutboxOp ? Omit<T, 'opId' | 'attempts'> : never) : never;

export interface Versioned {
  id: string;
  updated_at?: string;
  deleted_at?: string | null;
}

/** Junta operações sobre o mesmo registro para a fila não crescer à toa. */
export function enqueue(outbox: OutboxOp[], op: OutboxOp): OutboxOp[] {
  const index = outbox.findIndex((item) => item.table === op.table && item.id === op.id);
  if (index === -1) return [...outbox, op];
  const previous = outbox[index];
  let merged: OutboxOp;
  if (op.type === 'remove') {
    merged = { ...op, attempts: 0 };
  } else if (op.type === 'patch' && previous.type === 'upsert') {
    merged = { ...previous, row: { ...previous.row, ...op.changes }, attempts: 0 };
  } else if (op.type === 'patch' && previous.type === 'patch') {
    merged = { ...previous, changes: { ...previous.changes, ...op.changes }, attempts: 0 };
  } else {
    merged = op;
  }
  const next = [...outbox];
  next[index] = merged;
  return next;
}

/** Mescla registros vindos do servidor com a lista local, respeitando a fila pendente. */
export function mergeRemote<T extends Versioned>(local: T[], remote: T[], outbox: OutboxOp[], table: SyncTable): T[] {
  const pending = new Set(outbox.filter((op) => op.table === table).map((op) => op.id));
  const byId = new Map(local.map((item) => [item.id, item]));
  for (const row of remote) {
    if (pending.has(row.id)) continue;
    const current = byId.get(row.id);
    if (current?.updated_at && row.updated_at && current.updated_at > row.updated_at) continue;
    if (row.deleted_at) byId.delete(row.id);
    else byId.set(row.id, row);
  }
  return Array.from(byId.values());
}

/** Maior updated_at de uma lista (ponto de partida da próxima sincronização incremental). */
export function latestUpdate(rows: Versioned[], fallback: string | null): string | null {
  let max = fallback;
  for (const row of rows) if (row.updated_at && (!max || row.updated_at > max)) max = row.updated_at;
  return max;
}

/** Erro de rede (vale tentar de novo depois) × erro definitivo (dado inválido, permissão). */
export function isNetworkError(error: unknown): boolean {
  const message = String((error as { message?: string })?.message ?? error ?? '').toLowerCase();
  return message.includes('network') || message.includes('fetch') || message.includes('timeout') || message.includes('failed to fetch') || message === '';
}
