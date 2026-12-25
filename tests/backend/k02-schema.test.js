import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { anonClient, db, futureDate, newUser } from './helpers.js';

const TABLES = [
  'groups', 'group_members', 'wishlists', 'exclusions',
  'assignments', 'messages', 'gift_status', 'guesses',
];

let users;
let groupId;

before(async () => {
  users = await Promise.all([newUser(), newUser(), newUser()]);
  const { rows } = await db.query(
    `insert into public.groups (name, owner_id, gift_at) values ('Test', $1, $2) returning id`,
    [users[0].id, futureDate()],
  );
  groupId = rows[0].id;
  for (const u of users) await addMember(groupId, u.id);
});
after(() => db.end());

const addMember = (group, user) =>
  db.query(`insert into public.group_members values ($1, $2, 'Üye')`, [group, user]);

test('bütün tablolar var ve RLS açık', async () => {
  const { rows } = await db.query(
    `select relname, relrowsecurity from pg_class
     where relnamespace = 'public'::regnamespace and relkind = 'r'`,
  );
  assert.deepEqual(rows.map((r) => r.relname).sort(), [...TABLES].sort());
  assert.ok(rows.every((r) => r.relrowsecurity));
});

test('grup durumları sırayla lobby, drawn, guessing, revealed', async () => {
  const { rows } = await db.query(
    `select enum_range(null::public.group_status)::text[] as values`,
  );
  assert.deepEqual(rows[0].values, ['lobby', 'drawn', 'guessing', 'revealed']);
});

test('bütün tarih sütunları zaman dilimi bilgisi taşır', async () => {
  const { rows } = await db.query(
    `select table_name, column_name from information_schema.columns
     where table_schema = 'public'
       and data_type in ('timestamp without time zone', 'date', 'time without time zone')`,
  );
  assert.deepEqual(rows, []);
});

test('bir kullanıcı aynı gruba ikinci kez eklenemez', async () => {
  await assert.rejects(addMember(groupId, users[0].id), { code: '23505' });
});

test('aynı yasak ters sırayla tekrar girilemez', async () => {
  const [a, b] = [users[0].id, users[1].id].sort();
  const insert = `insert into public.exclusions values ($1, $2, $3)`;
  await db.query(insert, [groupId, a, b]);
  await assert.rejects(db.query(insert, [groupId, b, a]), { code: '23514' });
});

test('eşleşme tablosu hatalı eşleşmeyi kabul etmez', async () => {
  const [a, b, c] = users.map((u) => u.id);
  const insert = `insert into public.assignments values ($1, $2, $3)`;
  await assert.rejects(db.query(insert, [groupId, a, a]), { code: '23514' });
  await db.query(insert, [groupId, a, b]);
  await assert.rejects(db.query(insert, [groupId, a, c]), { code: '23505' });
  await assert.rejects(db.query(insert, [groupId, c, b]), { code: '23505' });
});

test('çekilişten sonra üye eklenemez ve silinemez, ama grup silinebilir', async () => {
  const late = await newUser();
  const { rows } = await db.query(
    `insert into public.groups (name, owner_id, gift_at) values ('Kilit', $1, now()) returning id`,
    [users[0].id],
  );
  const id = rows[0].id;
  await addMember(id, users[0].id);
  await db.query(`update public.groups set status = 'drawn' where id = $1`, [id]);

  await assert.rejects(addMember(id, late.id), /GROUP_LOCKED/);
  await assert.rejects(
    db.query(`delete from public.group_members where group_id = $1`, [id]),
    /GROUP_LOCKED/,
  );
  await db.query(`delete from public.groups where id = $1`, [id]);
});

// Bu tablolar istemciye hiçbir zaman doğrudan açılmaz.
const CLOSED = ['assignments', 'messages', 'gift_status', 'guesses'];
for (const table of CLOSED) {
  test(`${table} doğrudan sorguya kapalı`, async () => {
    for (const client of [anonClient(), users[0].client]) {
      const { data, error } = await client.from(table).select('*');
      assert.equal(data, null);
      assert.equal(error?.code, '42501');
    }
  });
}
