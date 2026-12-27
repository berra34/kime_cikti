import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import pg from 'pg';

export const repoRoot = fileURLToPath(new URL('../../', import.meta.url));

// Yerel Supabase'in adresleri ve anahtarları çalışma anında alınır, repoya yazılmaz.
const status = JSON.parse(
  execFileSync(
    process.execPath,
    [
      fileURLToPath(new URL('node_modules/supabase/dist/supabase.js', import.meta.url)),
      'status', '-o', 'json', '--workdir', repoRoot,
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
  ),
);

// Yönetici bağlantısı: yalnızca hazırlık yapmak ve gerçek sonucu denetlemek için.
export const db = new pg.Pool({ connectionString: status.DB_URL, max: 8 });

const options = { auth: { persistSession: false, autoRefreshToken: false } };
export const anonClient = () => createClient(status.API_URL, status.ANON_KEY, options);

/** Gerçek Auth üzerinden kayıt olmuş bir kullanıcı ve onun istemcisi. */
export async function newUser() {
  const client = anonClient();
  const email = `${randomUUID()}@example.test`;
  const password = randomUUID();
  const { data, error } = await client.auth.signUp({ email, password });
  if (error) throw error;
  return { id: data.user.id, email, password, client };
}

export const futureDate = () => new Date(Date.now() + 7 * 86_400_000).toISOString();

export async function createGroup(user) {
  const { data, error } = await user.client.rpc('create_group', {
    p_name: 'Yılbaşı', p_display_name: 'Sahip', p_gift_at: futureDate(),
  });
  if (error) throw error;
  return data;
}

export async function joinGroup(user, group, displayName = 'Üye') {
  const { data, error } = await user.client.rpc('join_group', {
    p_invite_code: group.invite_code, p_display_name: displayName,
  });
  if (error) throw error;
  return data;
}

/** Verilen kişilerle çekilişi yapılmış grup. İlk kişi sahiptir. */
export async function createDrawnGroup(members) {
  const group = await createGroup(members[0]);
  await Promise.all(members.slice(1).map((u) => joinGroup(u, group)));
  const { error } = await members[0].client.rpc('draw_names', { p_group_id: group.id });
  if (error) throw error;
  const { rows } = await db.query(
    'select giver_id, receiver_id from public.assignments where group_id = $1', [group.id]);
  const byId = new Map(members.map((m) => [m.id, m]));
  return {
    group,
    receiverOf: (giver) => byId.get(rows.find((r) => r.giver_id === giver.id).receiver_id),
    giverOf: (receiver) => byId.get(rows.find((r) => r.receiver_id === receiver.id).giver_id),
  };
}

/**
 * `sql`i verilen kullanıcının kimliğiyle açık bir işlemde çalıştırır, `during` isteğini başlatır,
 * isteğin kilitte beklediğini doğrular, sonra işlemi onaylar ve isteğin sonucunu döndürür.
 * Yarışı şansa bırakmadan, her seferinde aynı sırayla kurar.
 */
export async function whileLocked(user, sql, params, during) {
  const c = await db.connect();
  try {
    await c.query('begin');
    await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: user.id })]);
    await c.query(sql, params);
    const { rows: [{ pid }] } = await c.query('select pg_backend_pid() pid');
    let settled = false;
    const pending = Promise.resolve(during()).finally(() => { settled = true; });
    let blocked = false;
    for (let i = 0; i < 100 && !blocked && !settled; i++) {
      const { rows } = await db.query(
        'select 1 from pg_stat_activity where $1 = any(pg_blocking_pids(pid))', [pid]);
      blocked = rows.length > 0;
      if (!blocked) await new Promise((r) => setTimeout(r, 20));
    }
    await c.query('commit');
    return { blocked, result: await pending };
  } catch (e) {
    await c.query('rollback');
    throw e;
  } finally {
    c.release();
  }
}
