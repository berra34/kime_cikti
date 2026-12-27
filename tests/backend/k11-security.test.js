import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { after, before, test } from 'node:test';
import { anonClient, createGroup, db, joinGroup, newUser, repoRoot } from './helpers.js';

const TABLES = [
  'groups', 'group_members', 'wishlists', 'exclusions',
  'assignments', 'messages', 'gift_status', 'guesses',
];
const SECRET = ['assignments', 'messages', 'gift_status', 'guesses'];

let owner, member, third, stranger;
let drawn; // owner, member, third: çekiliş yapılmış, mesaj ve tahmin içeren grup
let other; // stranger'ın ayrı grubu

before(async () => {
  [owner, member, third, stranger] = await Promise.all([newUser(), newUser(), newUser(), newUser()]);
  drawn = await createGroup(owner);
  await Promise.all([joinGroup(member, drawn), joinGroup(third, drawn)]);
  await member.client.from('wishlists').insert({ group_id: drawn.id, kind: 'wanted', item: 'Gizli istek' });
  assert.equal((await draw(owner, drawn)).error, null);
  await db.query(`insert into public.messages (group_id, giver_id, question) values ($1, $2, 'Beden?')`, [drawn.id, owner.id]);
  await db.query(`insert into public.gift_status (group_id, giver_id) values ($1, $2)`, [drawn.id, owner.id]);
  await db.query(`insert into public.guesses values ($1, $2, $3)`, [drawn.id, owner.id, member.id]);
  other = await createGroup(stranger);
});
after(() => db.end());

const draw = (as, group) => as.client.rpc('draw_names', { p_group_id: group.id });
const codes = (results) => results.map((r) => r.error?.message ?? 'OK').sort();

// ---------- Yetki envanteri: yeni bir yetki açılırsa bu testler bilinçli güncelleme ister ----------

test('istemci rollerinin tablo yetkileri tam olarak beklenen listedir', async () => {
  const { rows } = await db.query(`
    select grantee || ' ' || privilege_type || ' ' || table_name ||
           case when full_table then '' else '(' || cols || ')' end as g
    from (
      select c.grantee, c.privilege_type, c.table_name,
             string_agg(c.column_name, ',' order by c.column_name) cols,
             exists (select 1 from information_schema.table_privileges t
                     where t.grantee = c.grantee and t.table_schema = 'public'
                       and t.table_name = c.table_name and t.privilege_type = c.privilege_type) full_table
      from information_schema.column_privileges c
      where c.table_schema = 'public' and c.grantee in ('anon', 'authenticated', 'PUBLIC')
      group by 1, 2, 3
      union all
      select grantee, privilege_type, table_name, '', true
      from information_schema.table_privileges
      where table_schema = 'public' and grantee in ('anon', 'authenticated', 'PUBLIC')
        and privilege_type in ('DELETE', 'TRUNCATE', 'TRIGGER')
    ) x order by 1`);
  assert.deepEqual(rows.map((r) => r.g), [
    'authenticated DELETE wishlists',
    'authenticated INSERT wishlists(group_id,item,kind,user_id)',
    'authenticated SELECT exclusions',
    'authenticated SELECT group_members',
    'authenticated SELECT groups',
    'authenticated SELECT wishlists',
    'authenticated UPDATE group_members(display_name)',
    'authenticated UPDATE groups(budget,gift_at,name)',
    'authenticated UPDATE wishlists(item,kind)',
  ]);
});

test('istemcinin çalıştırabildiği fonksiyonlar tam olarak beklenen listedir', async () => {
  const { rows } = await db.query(`
    select r.role || ' ' || p.oid::regprocedure::text f
    from pg_proc p cross join (values ('anon'), ('authenticated')) r(role)
    where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace)
      and has_function_privilege(r.role, p.oid, 'execute')
    order by 1`);
  assert.deepEqual(rows.map((r) => r.f), [
    'authenticated add_exclusion(uuid,uuid,uuid)',
    'authenticated answer_anonymous_question(uuid,text)',
    'authenticated ask_anonymous_question(uuid,text)',
    'authenticated create_group(text,text,timestamp with time zone,numeric)',
    'authenticated draw_names(uuid)',
    'authenticated get_group_gift_progress(uuid)',
    'authenticated get_guess_progress(uuid)',
    'authenticated get_my_assignment(uuid)',
    'authenticated get_my_gift_status(uuid)',
    'authenticated get_my_guess(uuid)',
    'authenticated get_my_received_questions(uuid)',
    'authenticated get_my_sent_questions(uuid)',
    'authenticated get_reveal_results(uuid)',
    'authenticated join_group(text,text)',
    'authenticated private.is_member(uuid)',
    'authenticated private.is_owner(uuid)',
    'authenticated remove_exclusion(uuid,uuid,uuid)',
    'authenticated reveal_matches(uuid)',
    'authenticated start_guessing_phase(uuid)',
    'authenticated submit_guess(uuid,uuid)',
    'authenticated update_my_gift_status(uuid,text)',
  ]);
});

test('her tabloda RLS açık, security definer fonksiyonlarda search_path sabit', async () => {
  const tables = await db.query(
    `select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`);
  assert.deepEqual(tables.rows, []);
  const functions = await db.query(`
    select oid::regprocedure::text f from pg_proc
    where pronamespace in ('public'::regnamespace, 'private'::regnamespace) and prosecdef
      and not coalesce(proconfig @> array['search_path=""'], false)`);
  assert.deepEqual(functions.rows, []);
});

test('gizli tablolar Realtime yayınında değil', async () => {
  const { rows } = await db.query(
    `select tablename from pg_publication_tables where schemaname = 'public' and tablename = any($1)`, [SECRET]);
  assert.deepEqual(rows, []);
});

// ---------- Gizli veriler ----------

test('eşleşme, mesaj, hazırlık ve tahmin tablolarını sahip dahil kimse okuyamaz', async () => {
  for (const user of [owner, member, stranger]) {
    for (const table of SECRET) {
      const { data, error } = await user.client.from(table).select('*');
      assert.equal(data, null);
      assert.equal(error?.code, '42501', table);
    }
  }
});

test('gizli tablolar ilişkili sorgu veya filtre üzerinden de sızmaz', async () => {
  const embedded = await owner.client.from('group_members')
    .select('user_id, assignments!assignments_group_id_giver_id_fkey(receiver_id)');
  assert.equal(embedded.error?.code, '42501');
  const filtered = await owner.client.from('assignments').select('group_id').eq('giver_id', member.id);
  assert.equal(filtered.error?.code, '42501');
});

test('gizli tablolara istemciden yazılamaz', async () => {
  const c = owner.client;
  const key = { group_id: drawn.id, giver_id: owner.id };
  const attempts = await Promise.all([
    c.from('assignments').insert({ ...key, receiver_id: member.id }),
    c.from('assignments').update({ receiver_id: member.id }).eq('giver_id', owner.id),
    c.from('assignments').delete().eq('group_id', drawn.id),
    c.from('messages').insert({ ...key, question: 'x' }),
    c.from('gift_status').update({ state: 'wrapped' }).eq('group_id', drawn.id),
    c.from('guesses').insert({ group_id: drawn.id, guesser_id: member.id, guessed_giver_id: owner.id }),
  ]);
  assert.deepEqual(attempts.map((a) => a.error?.code), attempts.map(() => '42501'));
});

test('yardımcı fonksiyonlara API üzerinden ulaşılamaz', async () => {
  const viaSchema = await owner.client.schema('private').rpc('find_matching', { p_group_id: drawn.id, p_givers: [] });
  assert.ok(viaSchema.error);
  const viaPublic = await owner.client.rpc('find_matching', { p_group_id: drawn.id, p_givers: [] });
  assert.ok(viaPublic.error);
});

// ---------- Kimlik ve gruplar arası izolasyon ----------

test('giriş yapmamış kişi hiçbir tabloya ve fonksiyona erişemez', async () => {
  const anon = anonClient();
  for (const table of TABLES) {
    assert.equal((await anon.from(table).select('*')).error?.code, '42501', table);
  }
  const id = { p_group_id: drawn.id };
  const pair = { ...id, p_user_1: owner.id, p_user_2: member.id };
  for (const [name, args] of [
    ['draw_names', id], ['get_my_assignment', id], ['add_exclusion', pair], ['remove_exclusion', pair],
    ['join_group', { p_invite_code: drawn.invite_code, p_display_name: 'X' }],
    ['ask_anonymous_question', { ...id, p_question: 'x' }],
    ['answer_anonymous_question', { p_message_id: drawn.id, p_answer: 'x' }],
    ['get_my_sent_questions', id], ['get_my_received_questions', id],
    ['get_my_gift_status', id], ['update_my_gift_status', { ...id, p_state: 'wrapped' }],
    ['get_group_gift_progress', id], ['get_guess_progress', id],
    ['start_guessing_phase', id], ['submit_guess', { ...id, p_guessed_giver_id: owner.id }],
    ['get_my_guess', id], ['reveal_matches', id], ['get_reveal_results', id],
  ]) {
    assert.equal((await anon.rpc(name, args)).error?.code, '42501', name);
  }
});

test('içeriği değiştirilmiş oturum belirteci reddedilir', async () => {
  const { data } = await stranger.client.auth.getSession();
  const [head, body, signature] = data.session.access_token.split('.');
  const claims = JSON.parse(Buffer.from(body, 'base64url'));
  for (const change of [{ sub: owner.id }, { role: 'service_role' }]) {
    const forged = [head, Buffer.from(JSON.stringify({ ...claims, ...change })).toString('base64url'), signature].join('.');
    const { data: rows, error } = await anonClient().from('groups').select('*').setHeader('Authorization', `Bearer ${forged}`);
    assert.equal(rows, null);
    assert.ok(error);
  }
});

test('farklı grupların verileri birbirine kapalı', async () => {
  for (const [user, own] of [[stranger, other], [owner, drawn]]) {
    for (const [table, column] of [['groups', 'id'], ['group_members', 'group_id'], ['wishlists', 'group_id']]) {
      const { data } = await user.client.from(table).select('*');
      assert.ok(data.every((row) => row[column] === own.id), table);
    }
  }
  const id = { p_group_id: drawn.id };
  assert.equal((await stranger.client.rpc('get_my_assignment', id)).error?.message, 'NOT_MEMBER');
  assert.equal((await draw(stranger, drawn)).error?.message, 'NOT_OWNER');
  assert.equal(
    (await stranger.client.rpc('add_exclusion', { p_group_id: other.id, p_user_1: stranger.id, p_user_2: owner.id })).error?.code,
    '23503');
});

test('fonksiyonlara fazladan kimlik parametresi eklenemez', async () => {
  const { error } = await member.client.rpc('get_my_assignment', { p_group_id: drawn.id, p_user_id: owner.id });
  assert.equal(error?.code, 'PGRST202');
});

test('get_guess_progress yalnızca grup sahibine tahmin aşamasında erişilebilir ve doğru sayım döner', async () => {
  const g = await lobby(member, third);
  const id = { p_group_id: g.id };

  // lobby aşamasında sahip dahil erişilemez
  assert.equal((await owner.client.rpc('get_guess_progress', id)).error?.message, 'INVALID_GROUP_STATUS');
  assert.equal((await member.client.rpc('get_guess_progress', id)).error?.message, 'NOT_OWNER');
  assert.equal((await stranger.client.rpc('get_guess_progress', id)).error?.message, 'NOT_OWNER');

  // drawn aşamasında sahip dahil erişilemez
  assert.equal((await draw(owner, g)).error, null);
  assert.equal((await owner.client.rpc('get_guess_progress', id)).error?.message, 'INVALID_GROUP_STATUS');

  // guessing aşamasına geç
  await db.query(`update public.groups set gift_at = now() - interval '1 hour' where id = $1`, [g.id]);
  assert.equal((await owner.client.rpc('start_guessing_phase', id)).error, null);

  // guessing aşamasında sahip dışındakiler erişemez
  assert.equal((await member.client.rpc('get_guess_progress', id)).error?.message, 'NOT_OWNER');
  assert.equal((await stranger.client.rpc('get_guess_progress', id)).error?.message, 'NOT_OWNER');

  // başlangıçta 0 / 3 ve yalnızca beklenen iki alan döner
  const initial = await owner.client.rpc('get_guess_progress', id);
  assert.equal(initial.error, null);
  assert.deepEqual(initial.data, [{ submitted_count: 0, total_members: 3 }]);
  assert.deepEqual(Object.keys(initial.data[0]).sort(), ['submitted_count', 'total_members']);

  // tahmin eklendikçe sayım artar, aynı kişi güncelleyince çift sayılmaz
  assert.equal((await member.client.rpc('submit_guess', { ...id, p_guessed_giver_id: owner.id })).error, null);
  assert.deepEqual((await owner.client.rpc('get_guess_progress', id)).data, [{ submitted_count: 1, total_members: 3 }]);

  assert.equal((await member.client.rpc('submit_guess', { ...id, p_guessed_giver_id: third.id })).error, null);
  assert.deepEqual((await owner.client.rpc('get_guess_progress', id)).data, [{ submitted_count: 1, total_members: 3 }]);

  assert.equal((await owner.client.rpc('submit_guess', { ...id, p_guessed_giver_id: member.id })).error, null);
  assert.equal((await third.client.rpc('submit_guess', { ...id, p_guessed_giver_id: owner.id })).error, null);
  assert.deepEqual((await owner.client.rpc('get_guess_progress', id)).data, [{ submitted_count: 3, total_members: 3 }]);

  // revealed aşamasında tekrar kapanır
  assert.equal((await owner.client.rpc('reveal_matches', id)).error, null);
  assert.equal((await owner.client.rpc('get_guess_progress', id)).error?.message, 'INVALID_GROUP_STATUS');
});

// ---------- Eş zamanlılık: her yarış birden çok kez denenir ----------

const ROUNDS = 10;
async function lobby(...members) {
  const g = await createGroup(owner);
  await Promise.all(members.map((m) => joinGroup(m, g)));
  return g;
}

test('aynı anda gelen çekiliş isteklerinden yalnızca biri başarılı olur', async () => {
  for (let i = 0; i < ROUNDS; i++) {
    const g = await lobby(member, third);
    const results = await Promise.all(Array.from({ length: 6 }, () => draw(owner, g)));
    assert.deepEqual(codes(results), [...Array(5).fill('ALREADY_DRAWN'), 'OK']);
    const { rows } = await db.query('select count(*)::int n from public.assignments where group_id = $1', [g.id]);
    assert.equal(rows[0].n, 3);
  }
});

test('çekilişle aynı anda katılan kişi ya eşleşir ya reddedilir', async () => {
  for (let i = 0; i < ROUNDS; i++) {
    const g = await lobby(member, third);
    const [, join] = await Promise.all([
      draw(owner, g),
      stranger.client.rpc('join_group', { p_invite_code: g.invite_code, p_display_name: 'Geç' }),
    ]);
    if (join.error) assert.equal(join.error.message, 'GROUP_LOCKED');
    const { rows } = await db.query(
      `select (select count(*)::int from public.group_members where group_id = $1) members,
              (select count(*)::int from public.assignments where group_id = $1) assigned`, [g.id]);
    assert.equal(rows[0].assigned, rows[0].members);
    assert.equal(rows[0].members, join.error ? 3 : 4);
  }
});

test('çekilişle aynı anda eklenen yasak ya uygulanır ya reddedilir', async () => {
  for (let i = 0; i < ROUNDS; i++) {
    const g = await lobby(member, third, stranger);
    const [drawResult, ban] = await Promise.all([
      draw(owner, g),
      owner.client.rpc('add_exclusion', { p_group_id: g.id, p_user_1: member.id, p_user_2: third.id }),
    ]);
    assert.equal(drawResult.error, null);
    if (ban.error) assert.equal(ban.error.message, 'ALREADY_DRAWN');
    const { rows } = await db.query(
      `select 1 from public.assignments a join public.exclusions e on e.group_id = a.group_id
         and e.user_a = least(a.giver_id, a.receiver_id) and e.user_b = greatest(a.giver_id, a.receiver_id)
       where a.group_id = $1`, [g.id]);
    assert.equal(rows.length, 0);
  }
});

// ---------- Repo ----------

test('repoda ve geçmişinde gizli anahtar yok', () => {
  const pattern = [
    'sb_secret_[A-Za-z0-9_-]{10,}',
    'eyJ[A-Za-z0-9_-]{15,}\\.eyJ[A-Za-z0-9_-]{15,}',
    'postgres(ql)?://[^:/ ]+:[^@ ]+@',
    '-----BEGIN [A-Z ]*PRIVATE KEY-----',
    'sbp_[a-f0-9]{20,}',
  ].join('|');
  const git = (...args) => execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8', maxBuffer: 1 << 28 });
  const added = git('log', '--all', '-p', '--no-color', '--format=').split('\n').filter((l) => l.startsWith('+'));
  const hits = added.filter((l) => new RegExp(pattern).test(l) && !l.includes("[A-Z"));
  assert.deepEqual(hits, []);
  const envFiles = git('ls-files').split('\n').filter((f) => /(^|\/)\.env/.test(f) && !f.endsWith('.env.example'));
  assert.deepEqual(envFiles, []);
});
