import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createGroup, db, joinGroup, newUser } from './helpers.js';

let users;
before(async () => {
  users = await Promise.all(Array.from({ length: 6 }, newUser));
});
after(() => db.end());

/** İlk kullanıcının sahibi olduğu, `size` kişilik grup. */
async function groupOf(size, exclusions = []) {
  const members = users.slice(0, size);
  const group = await createGroup(members[0]);
  await Promise.all(members.slice(1).map((u) => joinGroup(u, group)));
  for (const [a, b] of exclusions) {
    const { error } = await exclude(members[0], group, members[a], members[b]);
    assert.equal(error, null);
  }
  return { group, members };
}
const exclude = (as, group, a, b) =>
  as.client.rpc('add_exclusion', { p_group_id: group.id, p_user_1: a.id, p_user_2: b.id });
const draw = (as, group) => as.client.rpc('draw_names', { p_group_id: group.id });
const mine = (as, group) => as.client.rpc('get_my_assignment', { p_group_id: group.id });
const pairs = async (id) =>
  (await db.query('select giver_id g, receiver_id r from public.assignments where group_id = $1 order by 1', [id])).rows;
const statusOf = async (id) =>
  (await db.query('select status from public.groups where id = $1', [id])).rows[0].status;

/** Üyeleri veritabanında üretilen grup: büyük grupları HTTP'ye takılmadan denemek için. */
async function bulkGroup(size, isExcluded = () => false) {
  const { rows } = await db.query(
    `insert into auth.users (id) select gen_random_uuid() from generate_series(1, $1) returning id`, [size]);
  const ids = rows.map((r) => r.id);
  const { rows: [g] } = await db.query(
    `insert into public.groups (name, owner_id, gift_at) values ('Toplu', $1, now()) returning id`, [ids[0]]);
  await db.query(
    `insert into public.group_members select $1, u, 'Üye' from unnest($2::uuid[]) u`, [g.id, ids]);
  const a = [], b = [];
  for (let i = 0; i < size; i++) for (let j = i + 1; j < size; j++) if (isExcluded(i, j)) { a.push(ids[i]); b.push(ids[j]); }
  await db.query(
    `insert into public.exclusions select $1, least(x, y), greatest(x, y) from unnest($2::uuid[], $3::uuid[]) t(x, y)`,
    [g.id, a, b]);
  return { id: g.id, ids };
}
/** draw_names'i verilen kullanıcının kimliğiyle, doğrudan veritabanında çalıştırır. */
async function drawAs(userId, groupId) {
  const c = await db.connect();
  try {
    await c.query('begin');
    await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: userId })]);
    await c.query('select public.draw_names($1)', [groupId]);
    await c.query('commit');
  } catch (e) {
    await c.query('rollback');
    throw e;
  } finally {
    c.release();
  }
}
function assertValid(ids, rows, isExcluded = () => false) {
  assert.deepEqual(rows.map((x) => x.g).sort(), [...ids].sort());
  assert.deepEqual(rows.map((x) => x.r).sort(), [...ids].sort());
  for (const { g, r } of rows) {
    const [i, j] = [ids.indexOf(g), ids.indexOf(r)].sort((x, y) => x - y);
    assert.notEqual(i, j);
    assert.ok(!isExcluded(i, j), `yasaklı eşleşme ${i}-${j}`);
  }
}

test('çekiliş herkese tek alıcı verir ve durumu drawn yapar', async () => {
  const { group, members } = await groupOf(5);
  assert.equal((await draw(members[0], group)).error, null);
  assert.equal(await statusOf(group.id), 'drawn');
  assertValid(members.map((m) => m.id), await pairs(group.id));
});

test('farklı grup büyüklükleri', async () => {
  await Promise.all([3, 4, 7, 12, 30, 80].map(async (size) => {
    const { id, ids } = await bulkGroup(size);
    await drawAs(ids[0], id);
    assertValid(ids, await pairs(id));
  }));
});

test('yasak iki yönde de uygulanır', async () => {
  const banned = (i, j) => i === 0 && j === 1;
  await Promise.all(Array.from({ length: 25 }, async () => {
    const { id, ids } = await bulkGroup(4, banned);
    await drawAs(ids[0], id);
    assertValid(ids, await pairs(id), banned);
  }));
});

test('tek geçerli yapı kaldığında bile çözüm bulunur', async () => {
  // Herkes yalnızca halkadaki iki komşusuna çıkabilir; rastgele karıştırma bunu bulamaz.
  const size = 24;
  const banned = (i, j) => j - i !== 1 && !(i === 0 && j === size - 1);
  const { id, ids } = await bulkGroup(size, banned);
  await drawAs(ids[0], id);
  assertValid(ids, await pairs(id), banned);
});

test('kesin çözücü, kaba kuvvetle aynı kararı verir', async () => {
  const solvable = (n, banned) => {
    const go = (i, used) => i === n || Array.from({ length: n }, (_, r) => r).some((r) =>
      r !== i && !used.has(r) && !banned(Math.min(i, r), Math.max(i, r)) && go(i + 1, new Set([...used, r])));
    return go(0, new Set());
  };
  const seen = { true: 0, false: 0 };
  await Promise.all(Array.from({ length: 60 }, async (_, k) => {
    const n = 3 + (k % 4);
    const set = new Set();
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (Math.random() < 0.55) set.add(`${i}-${j}`);
    const banned = (i, j) => set.has(`${i}-${j}`);
    const { id, ids } = await bulkGroup(n, banned);
    const { rows: [{ m }] } = await db.query('select private.find_matching($1, $2) m', [id, ids]);
    const expected = solvable(n, banned);
    seen[expected]++;
    assert.equal(m !== null, expected, `n=${n} yasaklar=${[...set]}`);
    if (m) assertValid(ids, ids.map((g, i) => ({ g, r: m[i] })), banned);
  }));
  assert.ok(seen.true > 0 && seen.false > 0, 'iki durum da denenmiş olmalı');
});

test('imkansız çekiliş hata verir ve veri bırakmaz', async () => {
  const { group, members } = await groupOf(4, [[0, 1], [0, 2], [0, 3]]);
  assert.equal((await draw(members[0], group)).error?.message, 'DRAW_IMPOSSIBLE');
  assert.deepEqual(await pairs(group.id), []);
  assert.equal(await statusOf(group.id), 'lobby');

  // Yasak kaldırılınca aynı grup çekilebilir.
  for (const other of [1, 2]) {
    await members[0].client.rpc('remove_exclusion',
      { p_group_id: group.id, p_user_1: members[other].id, p_user_2: members[0].id });
  }
  assert.equal((await draw(members[0], group)).error, null);
});

test('üç kişiden az grupta çekiliş yapılmaz', async () => {
  const { group, members } = await groupOf(2);
  assert.equal((await draw(members[0], group)).error?.message, 'NOT_ENOUGH_MEMBERS');
});

test('çekilişi ve yasakları yalnızca grup sahibi yönetir', async () => {
  const { group, members } = await groupOf(4);
  const outsider = users[5];
  for (const user of [members[1], outsider]) {
    assert.equal((await draw(user, group)).error?.message, 'NOT_OWNER');
    assert.equal((await exclude(user, group, members[0], members[2])).error?.message, 'NOT_OWNER');
  }
  assert.equal((await exclude(members[0], group, members[1], outsider)).error?.code, '23503');
  assert.equal((await exclude(members[0], group, members[1], members[1])).error?.code, '23514');
  assert.deepEqual(await pairs(group.id), []);
});

test('ikinci çekiliş sonucu değiştirmez, yasaklar da artık değişmez', async () => {
  const { group, members } = await groupOf(5);
  await draw(members[0], group);
  const first = await pairs(group.id);
  assert.equal((await draw(members[0], group)).error?.message, 'ALREADY_DRAWN');
  assert.equal((await exclude(members[0], group, members[1], members[2])).error?.message, 'ALREADY_DRAWN');
  assert.deepEqual(await pairs(group.id), first);
});

test('herkes yalnızca kendi alıcısını ve onun listesini görür', async () => {
  const { group, members } = await groupOf(4);
  await Promise.all(members.map((m) => m.client.from('wishlists').insert([
    { group_id: group.id, kind: 'wanted', item: `istek ${m.id}` },
    { group_id: group.id, kind: 'unwanted', item: `istemez ${m.id}` },
  ])));
  assert.equal((await mine(members[1], group)).error?.message, 'NOT_DRAWN');
  await draw(members[0], group);

  const expected = new Map((await pairs(group.id)).map((x) => [x.g, x.r]));
  for (const m of members) {
    const { data } = await mine(m, group);
    const receiver = expected.get(m.id);
    assert.equal(data.length, 1);
    assert.deepEqual(data[0], {
      receiver_id: receiver,
      receiver_name: receiver === members[0].id ? 'Sahip' : 'Üye',
      wanted: [`istek ${receiver}`],
      unwanted: [`istemez ${receiver}`],
    });
    assert.deepEqual((await mine(m, group)).data, data, 'sonuç yenilemede değişmemeli');
  }
  assert.equal((await mine(users[5], group)).error?.message, 'NOT_MEMBER');
});

test('bütün geçerli dağılımlar yaklaşık eşit olasılıkla çıkar', async () => {
  // 4 kişinin 9 geçerli dağılımı vardır.
  const counts = new Map();
  const total = 900;
  const { ids } = await bulkGroup(4);
  const run = async () => {
    const { rows: [g] } = await db.query(
      `insert into public.groups (name, owner_id, gift_at) values ('Dağılım', $1, now()) returning id`, [ids[0]]);
    await db.query(`insert into public.group_members select $1, u, 'Üye' from unnest($2::uuid[]) u`, [g.id, ids]);
    await drawAs(ids[0], g.id);
    const key = (await pairs(g.id)).map((x) => ids.indexOf(x.r)).join('');
    counts.set(key, (counts.get(key) ?? 0) + 1);
  };
  for (let i = 0; i < total; i += 30) await Promise.all(Array.from({ length: 30 }, run));
  assert.equal(counts.size, 9);
  const e = total / 9;
  const chi2 = [...counts.values()].reduce((s, c) => s + (c - e) ** 2 / e, 0);
  // Serbestlik derecesi 8: 39,1 sınırı adil bir çekilişte milyonda birkaç kez aşılır.
  assert.ok(chi2 < 39.1, `ki-kare ${chi2}`);
});
