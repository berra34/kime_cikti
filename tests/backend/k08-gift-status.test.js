// K11: hediye hazırlık durumunda bireysel gizlilik ve toplu ilerlemenin doğruluğu.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createDrawnGroup, createGroup, db, newUser } from './helpers.js';

let members, outsider;
before(async () => {
  [outsider, ...members] = await Promise.all(Array.from({ length: 5 }, newUser));
});
after(() => db.end());

const mine = (as, group) => as.client.rpc('get_my_gift_status', { p_group_id: group.id });
const set = (as, group, state) =>
  as.client.rpc('update_my_gift_status', { p_group_id: group.id, p_state: state });
const progress = (as, group) => as.client.rpc('get_group_gift_progress', { p_group_id: group.id });
const ok = ({ data, error }) => {
  assert.equal(error, null);
  assert.equal(data.length, 1);
  return data[0];
};
const rowsOf = async (group) => (await db.query(
  'select giver_id, state from public.gift_status where group_id = $1', [group.id])).rows;

test('kayıt yokken durum not_selected döner, güncelleme kalıcıdır', async () => {
  const { group } = await createDrawnGroup(members);
  assert.deepEqual(ok(await mine(members[0], group)), { state: 'not_selected', updated_at: null });
  for (const state of ['selected', 'bought', 'wrapped', 'not_selected']) {
    assert.equal(ok(await set(members[0], group, state)).state, state);
    assert.equal(ok(await mine(members[0], group)).state, state);
  }
});

test('kişi yalnızca kendi durumunu görür ve değiştirir', async () => {
  const { group } = await createDrawnGroup(members);
  await set(members[1], group, 'bought');
  for (const user of members) {
    const row = ok(await mine(user, group));
    assert.deepEqual(Object.keys(row).sort(), ['state', 'updated_at']);
    assert.equal(row.state, user === members[1] ? 'bought' : 'not_selected');
  }
  assert.deepEqual(await rowsOf(group), [{ giver_id: members[1].id, state: 'bought' }]);
});

test('başkasının durumu sahip tarafından da okunamaz ve değiştirilemez', async () => {
  const { group } = await createDrawnGroup(members);
  await set(members[1], group, 'selected');
  const c = members[0].client;
  assert.equal((await c.from('gift_status').select('*').eq('group_id', group.id)).error?.code, '42501');
  assert.equal((await c.from('gift_status').update({ state: 'wrapped' }).eq('giver_id', members[1].id)).error?.code, '42501');
  for (const [name, args] of [
    ['get_my_gift_status', {}], ['update_my_gift_status', { p_state: 'wrapped' }],
  ]) {
    const { error } = await c.rpc(name, { p_group_id: group.id, p_giver_id: members[1].id, ...args });
    assert.equal(error?.code, 'PGRST202', name);
  }
  assert.deepEqual(await rowsOf(group), [{ giver_id: members[1].id, state: 'selected' }]);
});

test('toplu ilerleme yalnızca iki sayı döndürür ve yalnızca paketlenenleri sayar', async () => {
  const { group } = await createDrawnGroup(members);
  const expectWrapped = async (n) => {
    for (const user of members) {
      assert.deepEqual(ok(await progress(user, group)), { total_members: 4, wrapped_count: n });
    }
  };
  await expectWrapped(0);
  await set(members[0], group, 'selected');
  await set(members[1], group, 'bought');
  await expectWrapped(0);
  await set(members[2], group, 'wrapped');
  await expectWrapped(1);
  await set(members[2], group, 'wrapped'); // tekrar gönderim iki kez sayılmaz
  await expectWrapped(1);
  await Promise.all(members.map((m) => set(m, group, 'wrapped')));
  await expectWrapped(4);
  await set(members[3], group, 'bought'); // geri alma sayıyı düşürür
  await expectWrapped(3);
});

test('bir grubun ilerlemesi diğer grubu etkilemez', async () => {
  const a = await createDrawnGroup(members);
  const b = await createDrawnGroup(members.slice(0, 3));
  await set(members[0], a.group, 'wrapped');
  assert.deepEqual(ok(await progress(members[0], b.group)), { total_members: 3, wrapped_count: 0 });
  assert.equal(ok(await mine(members[0], b.group)).state, 'not_selected');
});

test('grup dışındaki kişi hiçbir işlem yapamaz', async () => {
  const { group } = await createDrawnGroup(members);
  for (const result of [await mine(outsider, group), await set(outsider, group, 'wrapped'), await progress(outsider, group)]) {
    assert.equal(result.data, null);
    assert.equal(result.error?.message, 'NOT_MEMBER');
  }
  assert.deepEqual(await rowsOf(group), []);
});

test('çekilişten önce veya geçersiz durumla güncelleme reddedilir', async () => {
  const lobby = await createGroup(members[0]);
  assert.equal((await set(members[0], lobby, 'wrapped')).error?.message, 'NOT_DRAWN');
  const { group } = await createDrawnGroup(members);
  for (const bad of [null, '', 'WRAPPED', 'done']) {
    const { error } = await set(members[0], group, bad);
    assert.equal(error?.message, 'INVALID_GIFT_STATE');
    assert.equal(error?.code, '23514');
  }
  assert.deepEqual(await rowsOf(group), []);
});

test('aynı kişinin eş zamanlı güncellemeleri tek kayıt bırakır', async () => {
  const { group } = await createDrawnGroup(members);
  for (let i = 0; i < 10; i++) {
    const results = await Promise.all(
      ['selected', 'bought', 'wrapped', 'wrapped'].map((s) => set(members[0], group, s)));
    assert.deepEqual(results.map((r) => r.error), [null, null, null, null]);
    const rows = await rowsOf(group);
    assert.equal(rows.length, 1);
    assert.equal(ok(await progress(members[1], group)).wrapped_count, rows[0].state === 'wrapped' ? 1 : 0);
  }
});
