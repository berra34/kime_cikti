// K11: tahmin aşamasında tarih, yetki ve eş zamanlılık; açıklama öncesi gizlilik.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { createDrawnGroup, createGroup, db, joinGroup, newUser, whileLocked } from './helpers.js';

let members, outsider;
before(async () => {
  [outsider, ...members] = await Promise.all(Array.from({ length: 5 }, newUser));
});
after(() => db.end());

const start = (as, group) => as.client.rpc('start_guessing_phase', { p_group_id: group.id });
const guess = (as, group, target) =>
  as.client.rpc('submit_guess', { p_group_id: group.id, p_guessed_giver_id: target?.id ?? null });
const myGuess = (as, group) => as.client.rpc('get_my_guess', { p_group_id: group.id });
const reveal = (as, group) => as.client.rpc('reveal_matches', { p_group_id: group.id });
const results = (as, group) => as.client.rpc('get_reveal_results', { p_group_id: group.id });
const codes = (list) => list.map((r) => r.error?.message ?? 'OK').sort();

const statusOf = async (group) =>
  (await db.query('select status from public.groups where id = $1', [group.id])).rows[0].status;
const guessRows = async (group) => (await db.query(
  'select guesser_id, guessed_giver_id from public.guesses where group_id = $1', [group.id])).rows;
const setGiftDate = (group, offset) => db.query(
  'update public.groups set gift_at = now() + $2::interval where id = $1', [group.id, offset]);

/** Hediye günü gelmiş, çekilişi yapılmış grup. */
async function dueGroup() {
  const drawn = await createDrawnGroup(members);
  await setGiftDate(drawn.group, '-1 minute');
  return drawn;
}
async function guessingGroup() {
  const drawn = await dueGroup();
  assert.equal((await start(members[0], drawn.group)).error, null);
  return drawn;
}

// ---------- Tarih ve aşama ----------

test('hediye tarihi gelmeden tahmin aşaması başlatılamaz', async () => {
  const { group } = await createDrawnGroup(members);
  for (const offset of ['7 days', '1 minute']) {
    await setGiftDate(group, offset);
    assert.equal((await start(members[0], group)).error?.message, 'GIFT_DATE_NOT_REACHED');
    assert.equal(await statusOf(group), 'drawn');
  }
  await setGiftDate(group, '-1 second');
  assert.equal((await start(members[0], group)).data[0].status, 'guessing');
  assert.equal(await statusOf(group), 'guessing');
});

test('istemci saat veya durum göndererek tarih kontrolünü aşamaz', async () => {
  const { group } = await createDrawnGroup(members);
  const c = members[0].client;
  const forged = await c.rpc('start_guessing_phase', { p_group_id: group.id, p_now: '2099-01-01T00:00:00Z' });
  assert.equal(forged.error?.code, 'PGRST202');
  for (const status of ['guessing', 'revealed']) {
    assert.equal((await c.from('groups').update({ status }).eq('id', group.id)).error?.code, '42501');
  }
  assert.equal(await statusOf(group), 'drawn');
});

test('aşamalar atlanamaz ve geri alınamaz', async () => {
  const lobby = await createGroup(members[0]);
  await setGiftDate(lobby, '-1 minute');
  assert.equal((await start(members[0], lobby)).error?.message, 'INVALID_GROUP_STATUS');

  const { group } = await dueGroup();
  assert.equal((await reveal(members[0], group)).error?.message, 'INVALID_GROUP_STATUS');
  assert.equal((await guess(members[1], group, members[2])).error?.message, 'GUESSING_NOT_STARTED');
  await start(members[0], group);
  assert.equal((await start(members[0], group)).error?.message, 'INVALID_GROUP_STATUS');
  await reveal(members[0], group);
  assert.equal((await start(members[0], group)).error?.message, 'INVALID_GROUP_STATUS');
  assert.equal((await reveal(members[0], group)).error?.message, 'INVALID_GROUP_STATUS');
  assert.equal(await statusOf(group), 'revealed');
});

test('tahmin aşaması başladıktan sonra hediye tarihi değiştirilemez', async () => {
  const { group } = await guessingGroup();
  const { data } = await members[0].client.from('groups')
    .update({ gift_at: '2099-01-01T00:00:00Z' }).eq('id', group.id).select();
  assert.deepEqual(data, []);
});

test('çekilişten sonra sahip hediye tarihini öne çekip eşleşmeleri erken açamaz', async () => {
  const { group } = await createDrawnGroup(members);
  const c = members[0].client;
  const move = (values) => c.from('groups').update(values).eq('id', group.id).select('name, gift_at');
  const current = new Date(group.gift_at).getTime();
  for (const time of [0, Date.now() - 1000, current - 1000]) {
    const { error } = await move({ name: 'Yeni', gift_at: new Date(time).toISOString() });
    assert.equal(error?.message, 'GIFT_DATE_ONLY_FORWARD');
  }
  assert.equal((await start(members[0], group)).error?.message, 'GIFT_DATE_NOT_REACHED');

  // Aynı tarih, ileri tarih ve diğer ayarlar hâlâ değiştirilebilir.
  for (const values of [{ gift_at: group.gift_at }, { gift_at: new Date(current + 86_400_000).toISOString() }, { name: 'Yeni' }]) {
    const { data, error } = await move(values);
    assert.equal(error, null);
    assert.equal(data.length, 1);
  }
  assert.equal((await move({ gift_at: group.gift_at })).error?.message, 'GIFT_DATE_ONLY_FORWARD');
});

test('çekilişten önce hediye tarihi iki yöne de değiştirilebilir', async () => {
  const lobby = await createGroup(members[0]);
  for (const days of [10, 2]) {
    const gift_at = new Date(Date.now() + days * 86_400_000).toISOString();
    const { data, error } = await members[0].client.from('groups').update({ gift_at }).eq('id', lobby.id).select('gift_at');
    assert.equal(error, null);
    assert.equal(new Date(data[0].gift_at).toISOString(), gift_at);
  }
});

test('çekiliş sürerken tarihi öne çekme isteği bekler ve reddedilir', async () => {
  const group = await createGroup(members[0]);
  await Promise.all(members.slice(1).map((m) => joinGroup(m, group)));
  const { blocked, result } = await whileLocked(
    members[0], 'select public.draw_names($1)', [group.id],
    () => members[0].client.from('groups').update({ gift_at: new Date(0).toISOString() }).eq('id', group.id).select());
  assert.ok(blocked);
  assert.equal(result.error?.message, 'GIFT_DATE_ONLY_FORWARD');
});

// ---------- Yetki ----------

test('aşamayı yalnızca grup sahibi başlatır ve açıklar', async () => {
  const { group } = await dueGroup();
  for (const user of [members[1], outsider]) {
    assert.equal((await start(user, group)).error?.message, 'NOT_OWNER');
  }
  assert.equal(await statusOf(group), 'drawn');
  await start(members[0], group);
  for (const user of [members[1], outsider]) {
    assert.equal((await reveal(user, group)).error?.message, 'NOT_OWNER');
  }
  assert.equal(await statusOf(group), 'guessing');
  // Var olmayan grup aynı hatayı verir; grup kimliği yoklanamaz.
  const missing = { id: randomUUID() };
  for (const call of [start, reveal]) {
    assert.equal((await call(outsider, missing)).error?.message, 'NOT_OWNER');
  }
});

test('grup dışındaki kişi tahmin yapamaz ve hiçbir tahmini okuyamaz', async () => {
  const { group } = await guessingGroup();
  assert.equal((await guess(outsider, group, members[0])).error?.message, 'NOT_MEMBER');
  assert.equal((await myGuess(outsider, group)).error?.message, 'NOT_MEMBER');
  assert.equal((await results(outsider, group)).error?.message, 'NOT_MEMBER');
  assert.deepEqual(await guessRows(group), []);
});

test('geçersiz tahminler reddedilir', async () => {
  const { group } = await guessingGroup();
  assert.equal((await guess(members[1], group, members[1])).error?.message, 'CANNOT_GUESS_SELF');
  for (const target of [outsider, null]) {
    assert.equal((await guess(members[1], group, target)).error?.message, 'INVALID_GUESS_TARGET');
  }
  assert.deepEqual(await guessRows(group), []);
});

test('başkasının adına tahmin yapılamaz', async () => {
  const { group } = await guessingGroup();
  const { error } = await members[0].client.rpc('submit_guess', {
    p_group_id: group.id, p_guessed_giver_id: members[1].id, p_guesser_id: members[2].id });
  assert.equal(error?.code, 'PGRST202');
  assert.deepEqual(await guessRows(group), []);
});

// ---------- Açıklama öncesi gizlilik ----------

test('açıklamadan önce sahip dahil kimse eşleşmelere ve sonuçlara ulaşamaz', async () => {
  const { group } = await dueGroup();
  for (const next of [() => start(members[0], group), null]) {
    for (const user of members) {
      const { data, error } = await results(user, group);
      assert.equal(data, null);
      assert.equal(error?.message, 'NOT_REVEALED');
      for (const table of ['assignments', 'guesses']) {
        assert.equal((await user.client.from(table).select('*').eq('group_id', group.id)).error?.code, '42501');
      }
    }
    await next?.();
  }
  assert.equal(await statusOf(group), 'guessing');
});

test('tahmin yanıtı doğru olup olmadığını söylemez, kişi yalnızca kendi tahminini görür', async () => {
  const { group, giverOf } = await guessingGroup();
  const [, a, b] = members;
  const right = giverOf(a);
  const wrong = members.find((m) => m !== a && m !== right);
  for (const target of [right, wrong]) {
    const { data } = await guess(a, group, target);
    assert.equal(data.length, 1);
    assert.deepEqual(Object.keys(data[0]).sort(), ['created_at', 'guessed_giver_id']);
    assert.equal(data[0].guessed_giver_id, target.id);
  }
  const own = await myGuess(a, group);
  assert.deepEqual(Object.keys(own.data[0]).sort(), ['created_at', 'guessed_giver_id']);
  assert.equal(own.data[0].guessed_giver_id, wrong.id);
  for (const user of [members[0], b]) assert.deepEqual((await myGuess(user, group)).data, []);
});

test('açıklama sonrası herkes aynı ve doğru sonucu görür, tahminler kilitlenir', async () => {
  const { group, giverOf } = await guessingGroup();
  const [, right, wrong, silent] = members;
  await guess(right, group, giverOf(right));
  const wrongTarget = members.find((m) => m !== wrong && m !== giverOf(wrong));
  await guess(wrong, group, wrongTarget);
  assert.equal((await reveal(members[0], group)).error, null);

  const { data } = await results(members[0], group);
  assert.equal(data.length, members.length);
  for (const user of members) {
    const row = data.find((r) => r.receiver_id === user.id);
    assert.equal(row.actual_giver_id, giverOf(user).id);
    assert.equal(row.is_correct, user === right);
  }
  assert.equal(data.find((r) => r.receiver_id === wrong.id).guessed_giver_id, wrongTarget.id);
  assert.equal(data.find((r) => r.receiver_id === silent.id).guessed_giver_id, null);
  const byReceiver = (rows) => [...rows].sort((x, y) => x.receiver_id.localeCompare(y.receiver_id));
  for (const user of members) assert.deepEqual(byReceiver((await results(user, group)).data), byReceiver(data));

  const before = await guessRows(group);
  assert.equal((await guess(wrong, group, giverOf(wrong))).error?.message, 'GUESSING_LOCKED');
  assert.deepEqual(await guessRows(group), before);
  assert.equal((await results(outsider, group)).error?.message, 'NOT_MEMBER');
});

// ---------- Eş zamanlılık ----------

test('aynı anda gelen başlatma ve açıklama isteklerinden yalnızca biri başarılı olur', async () => {
  for (let i = 0; i < 5; i++) {
    const { group } = await dueGroup();
    for (const [call, status] of [[start, 'guessing'], [reveal, 'revealed']]) {
      const list = await Promise.all(Array.from({ length: 6 }, () => call(members[0], group)));
      assert.deepEqual(codes(list), [...Array(5).fill('INVALID_GROUP_STATUS'), 'OK']);
      assert.equal(await statusOf(group), status);
    }
  }
});

test('aynı kişinin eş zamanlı tahminleri tek kayıt bırakır', async () => {
  const { group } = await guessingGroup();
  for (let i = 0; i < 10; i++) {
    const list = await Promise.all([0, 2, 3, 0].map((t) => guess(members[1], group, members[t])));
    assert.deepEqual(codes(list), ['OK', 'OK', 'OK', 'OK']);
    assert.equal((await guessRows(group)).length, 1);
  }
});

test('açıklama sürerken gelen tahmin bekler ve reddedilir', async () => {
  const { group } = await guessingGroup();
  await guess(members[1], group, members[2]);
  const { blocked, result } = await whileLocked(
    members[0], 'select public.reveal_matches($1)', [group.id], () => guess(members[1], group, members[3]));
  assert.ok(blocked, 'tahmin, açıklamanın bitmesini beklemeli');
  assert.equal(result.error?.message, 'GUESSING_LOCKED');
  assert.deepEqual(await guessRows(group), [{ guesser_id: members[1].id, guessed_giver_id: members[2].id }]);
});

test('tarih ertelenirken gelen başlatma isteği yeni tarihe göre değerlendirilir', async () => {
  const { group } = await dueGroup();
  const { blocked, result } = await whileLocked(
    members[0], `update public.groups set gift_at = now() + interval '1 day' where id = $1`, [group.id],
    () => start(members[0], group));
  assert.ok(blocked);
  assert.equal(result.error?.message, 'GIFT_DATE_NOT_REACHED');
  assert.equal(await statusOf(group), 'drawn');
});
