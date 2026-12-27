// K11: anonim soru-cevapta gönderen gizliliği ve erişim yetkileri.
// Temel akış ve uzunluk kuralları k07-messages.test.js içindedir.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { createDrawnGroup, db, newUser } from './helpers.js';

const FIELDS = ['answer', 'answered_at', 'created_at', 'id', 'question'];
let members, outsider;
before(async () => {
  [outsider, ...members] = await Promise.all(Array.from({ length: 5 }, newUser));
});
after(() => db.end());

const ask = (as, group, question = 'Kahve sever misin?') =>
  as.client.rpc('ask_anonymous_question', { p_group_id: group.id, p_question: question });
const sent = (as, group) => as.client.rpc('get_my_sent_questions', { p_group_id: group.id });
const received = (as, group) => as.client.rpc('get_my_received_questions', { p_group_id: group.id });
const answer = (as, id, text = 'Evet') =>
  as.client.rpc('answer_anonymous_question', { p_message_id: id, p_answer: text });

test('hiçbir yanıt gönderenin kimliğini taşımaz', async () => {
  const { group, receiverOf } = await createDrawnGroup(members);
  const giver = members[1];
  const receiver = receiverOf(giver);
  const asked = await ask(giver, group);
  const responses = [
    asked, await received(receiver, group), await answer(receiver, asked.data[0].id),
    await received(receiver, group), await sent(giver, group),
  ];
  for (const { data, error } of responses) {
    assert.equal(error, null);
    assert.equal(data.length, 1);
    // Alan listesi birebir denetlenir: ileride eklenen her alan bilinçli onay ister.
    assert.deepEqual(Object.keys(data[0]).sort(), FIELDS);
    assert.ok(!JSON.stringify(data).includes(giver.id));
  }
});

test('mesajı yalnızca göndereni ve alıcısı görür, grup sahibi dahil başkası göremez', async () => {
  const { group, receiverOf } = await createDrawnGroup(members);
  // Sahibin ne gönderen ne alıcı olduğu bir eşleşme seç.
  const owner = members[0];
  const giver = members.find((m) => m !== owner && receiverOf(m) !== owner);
  const receiver = receiverOf(giver);
  const { data: [{ id }] } = await ask(giver, group);
  const sees = async (list, user) => (await list(user, group)).data.some((m) => m.id === id);
  for (const user of members) {
    assert.equal(await sees(sent, user), user === giver);
    assert.equal(await sees(received, user), user === receiver);
  }
});

test('grup dışındaki kişi soramaz, listeleyemez ve cevaplayamaz', async () => {
  const { group } = await createDrawnGroup(members);
  const { data: [{ id }] } = await ask(members[0], group);
  for (const call of [ask, sent, received]) {
    assert.equal((await call(outsider, group)).error?.message, 'NOT_MEMBER');
  }
  assert.equal((await answer(outsider, id)).error?.code, '42501');
  const { rows } = await db.query('select giver_id, answer from public.messages where group_id = $1', [group.id]);
  assert.deepEqual(rows, [{ giver_id: members[0].id, answer: null }]);
});

test('hata yanıtı mesajın varlığını veya gönderenini ele vermez', async () => {
  const { group, receiverOf } = await createDrawnGroup(members);
  const giver = members[0];
  const { data: [{ id }] } = await ask(giver, group);
  const other = members.find((m) => m !== giver && m !== receiverOf(giver));
  const existing = (await answer(other, id)).error;
  const missing = (await answer(other, randomUUID())).error;
  assert.equal(existing.message, 'NOT_FOUND_OR_FORBIDDEN');
  assert.deepEqual({ ...existing }, { ...missing });
});

test('gönderen veya alıcı kimliği parametre olarak dayatılamaz', async () => {
  const { group } = await createDrawnGroup(members);
  const base = { p_group_id: group.id, p_question: 'x' };
  for (const extra of [{ p_giver_id: members[1].id }, { p_receiver_id: members[1].id }]) {
    const { error } = await members[0].client.rpc('ask_anonymous_question', { ...base, ...extra });
    assert.equal(error?.code, 'PGRST202');
  }
});

test('mesajlar ilişkili sorguyla veya üye tablosu üzerinden okunamaz', async () => {
  const { group, receiverOf } = await createDrawnGroup(members);
  await ask(members[0], group);
  const receiver = receiverOf(members[0]);
  const direct = await receiver.client.from('messages').select('giver_id').eq('group_id', group.id);
  assert.equal(direct.error?.code, '42501');
  const embedded = await receiver.client.from('group_members')
    .select('user_id, assignments!assignments_group_id_giver_id_fkey(messages(question))');
  assert.equal(embedded.error?.code, '42501');
});

test('aynı kişilerin farklı gruplarındaki mesajlar karışmaz', async () => {
  const a = await createDrawnGroup(members);
  const b = await createDrawnGroup(members);
  const giver = members[0];
  await ask(giver, a.group, 'A grubu');
  await ask(giver, b.group, 'B grubu');
  for (const [{ group, receiverOf }, text] of [[a, 'A grubu'], [b, 'B grubu']]) {
    assert.deepEqual((await sent(giver, group)).data.map((m) => m.question), [text]);
    assert.deepEqual((await received(receiverOf(giver), group)).data.map((m) => m.question), [text]);
  }
});
