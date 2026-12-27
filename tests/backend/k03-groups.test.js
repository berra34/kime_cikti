import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { anonClient, createGroup, db, futureDate, joinGroup, newUser } from './helpers.js';

let owner, member, outsider;
let group;

before(async () => {
  [owner, member, outsider] = await Promise.all([newUser(), newUser(), newUser()]);
  group = await createGroup(owner);
  await joinGroup(member, group);
});
after(() => db.end());

const read = async (user, table) => {
  const { data, error } = await user.client.from(table).select('*');
  assert.equal(error, null);
  return data;
};

test('kullanıcı daha sonra yeniden giriş yapıp grubuna ulaşır', async () => {
  const client = anonClient();
  const { error } = await client.auth.signInWithPassword(member);
  assert.equal(error, null);
  const { data } = await client.from('groups').select('id');
  assert.deepEqual(data, [{ id: group.id }]);
});

test('yanlış şifreyle ve kısa şifreyle giriş yapılamaz', async () => {
  const wrong = await anonClient().auth.signInWithPassword({ email: member.email, password: 'yanlis-sifre' });
  assert.ok(wrong.error);
  const short = await anonClient().auth.signUp({ email: 'kisa@example.test', password: '1234567' });
  assert.equal(short.error?.code, 'weak_password');
});

test('grup kuran kişi sahibi ve ilk üyesi olur', async () => {
  assert.equal(group.owner_id, owner.id);
  assert.equal(group.status, 'lobby');
  assert.match(group.invite_code, /^[0-9a-f]{32}$/);
  const members = await read(owner, 'group_members');
  assert.deepEqual(members.map((m) => m.user_id).sort(), [owner.id, member.id].sort());
});

test('geçersiz grup bilgileri reddedilir', async () => {
  const base = { p_name: 'Grup', p_display_name: 'Ad', p_gift_at: futureDate() };
  for (const bad of [{ p_name: '   ' }, { p_display_name: '' }, { p_budget: -1 }, { p_name: 'x'.repeat(81) }]) {
    const { error } = await owner.client.rpc('create_group', { ...base, ...bad });
    assert.equal(error?.code, '23514', JSON.stringify(bad));
  }
  assert.equal((await read(owner, 'groups')).length, 1, 'yarım kalan grup olmamalı');
});

test('geçersiz davet kodu reddedilir', async () => {
  for (const code of ['yok', '', null, group.invite_code.slice(0, 31)]) {
    const { error } = await outsider.client.rpc('join_group', { p_invite_code: code, p_display_name: 'X' });
    assert.equal(error?.message, 'INVALID_INVITE');
  }
});

test('aynı anda iki kez katılmak tek üyelik oluşturur', async () => {
  const user = await newUser();
  const g = await createGroup(owner);
  const results = await Promise.all([joinGroup(user, g), joinGroup(user, g), joinGroup(user, g)]);
  assert.ok(results.every((r) => r.id === g.id));
  const { rows } = await db.query(
    'select 1 from public.group_members where group_id = $1 and user_id = $2', [g.id, user.id]);
  assert.equal(rows.length, 1);
});

test('çekilişten sonra yeni kişi katılamaz, mevcut üye linki kullanabilir', async () => {
  const g = await createGroup(owner);
  await joinGroup(member, g);
  await db.query(`update public.groups set status = 'drawn' where id = $1`, [g.id]);
  const { error } = await outsider.client.rpc('join_group', { p_invite_code: g.invite_code, p_display_name: 'X' });
  assert.equal(error?.message, 'GROUP_LOCKED');
  assert.equal((await joinGroup(member, g)).id, g.id);
});

test('grup dışındaki kişi hiçbir grup verisini göremez', async () => {
  for (const table of ['groups', 'group_members', 'wishlists', 'exclusions']) {
    assert.deepEqual(await read(outsider, table), [], table);
  }
});

test('giriş yapmamış kişi veri okuyamaz ve fonksiyon çağıramaz', async () => {
  const anon = anonClient();
  for (const table of ['groups', 'group_members', 'wishlists', 'exclusions']) {
    assert.equal((await anon.from(table).select('*')).error?.code, '42501', table);
  }
  const create = await anon.rpc('create_group', { p_name: 'G', p_display_name: 'A', p_gift_at: futureDate() });
  const join = await anon.rpc('join_group', { p_invite_code: group.invite_code, p_display_name: 'A' });
  assert.equal(create.error?.code, '42501');
  assert.equal(join.error?.code, '42501');
});

test('ayarları yalnızca grup sahibi değiştirir', async () => {
  const update = (u) => u.client.from('groups').update({ name: 'Yeni', budget: 500 }).eq('id', group.id).select();
  assert.deepEqual((await update(member)).data, []);
  assert.deepEqual((await update(outsider)).data, []);
  const { data } = await update(owner);
  assert.equal(data[0].name, 'Yeni');
  assert.equal(data[0].budget, 500);
});

test('sahip bile durum, sahiplik ve davet kodunu doğrudan değiştiremez', async () => {
  for (const patch of [{ status: 'revealed' }, { owner_id: member.id }, { invite_code: 'a' }, { drawn_at: futureDate() }]) {
    const { error } = await owner.client.from('groups').update(patch).eq('id', group.id);
    assert.equal(error?.code, '42501', JSON.stringify(patch));
  }
});

test('tahmin aşamasında ayarlar kilitlidir', async () => {
  const g = await createGroup(owner);
  await db.query(`update public.groups set status = 'guessing' where id = $1`, [g.id]);
  const { data } = await owner.client.from('groups').update({ gift_at: futureDate() }).eq('id', g.id).select();
  assert.deepEqual(data, []);
});

test('üye yalnızca kendi adını değiştirir', async () => {
  const rename = (target) => member.client.from('group_members')
    .update({ display_name: 'Yeni Ad' }).eq('group_id', group.id).eq('user_id', target.id).select();
  assert.equal((await rename(member)).data[0].display_name, 'Yeni Ad');
  assert.deepEqual((await rename(owner)).data, []);
});

test('tabloya doğrudan üye eklenemez veya üye silinemez', async () => {
  const insert = await outsider.client.from('group_members')
    .insert({ group_id: group.id, user_id: outsider.id, display_name: 'X' });
  const remove = await owner.client.from('group_members').delete().eq('user_id', member.id);
  assert.equal(insert.error?.code, '42501');
  assert.equal(remove.error?.code, '42501');
});

test('kullanıcı kendi istek listesini yönetir, başkası göremez ve değiştiremez', async () => {
  const lists = (u) => u.client.from('wishlists');
  const { data: [row], error } = await lists(member)
    .insert({ group_id: group.id, kind: 'wanted', item: 'Kitap' }).select();
  assert.equal(error, null);
  assert.equal(row.user_id, member.id);

  const updated = await lists(member).update({ item: 'Roman' }).eq('id', row.id).select();
  assert.equal(updated.data[0].item, 'Roman');

  assert.deepEqual(await read(owner, 'wishlists'), []);
  assert.deepEqual((await lists(owner).update({ item: 'Kömür' }).eq('id', row.id).select()).data, []);
  assert.deepEqual((await lists(owner).delete().eq('id', row.id).select()).data, []);

  assert.equal((await lists(member).delete().eq('id', row.id).select()).data.length, 1);
});

test('başkası adına veya üye olunmayan gruba istek eklenemez', async () => {
  const forged = await outsider.client.from('wishlists')
    .insert({ group_id: group.id, user_id: member.id, kind: 'wanted', item: 'X' });
  const foreign = await outsider.client.from('wishlists')
    .insert({ group_id: group.id, kind: 'wanted', item: 'X' });
  assert.equal(forged.error?.code, '42501');
  assert.equal(foreign.error?.code, '23503');
});
