import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createGroup, db, joinGroup, newUser } from './helpers.js';

let users;
before(async () => {
  users = await Promise.all(Array.from({ length: 5 }, newUser));
});
after(() => db.end());

async function drawnGroup(size = 4) {
  const members = users.slice(0, size);
  const group = await createGroup(members[0]);
  await Promise.all(members.slice(1).map((u) => joinGroup(u, group)));
  const { error } = await members[0].client.rpc('draw_names', { p_group_id: group.id });
  assert.equal(error, null);
  const { rows } = await db.query(
    'select giver_id, receiver_id from public.assignments where group_id = $1',
    [group.id],
  );
  const receiverOf = new Map(rows.map((r) => [r.giver_id, r.receiver_id]));
  const byId = new Map(members.map((m) => [m.id, m]));
  return { group, members, receiverOf, byId };
}

const ask = (as, groupId, question) =>
  as.client.rpc('ask_anonymous_question', { p_group_id: groupId, p_question: question });
const sent = (as, groupId) =>
  as.client.rpc('get_my_sent_questions', { p_group_id: groupId });
const received = (as, groupId) =>
  as.client.rpc('get_my_received_questions', { p_group_id: groupId });
const answer = (as, messageId, text) =>
  as.client.rpc('answer_anonymous_question', { p_message_id: messageId, p_answer: text });

test('çekiliş yapılmadan anonim soru sorulamaz', async () => {
  const members = users.slice(0, 3);
  const group = await createGroup(members[0]);
  await Promise.all(members.slice(1).map((u) => joinGroup(u, group)));

  const { error } = await ask(members[0], group.id, 'Ne seversin?');
  assert.equal(error?.message, 'NOT_DRAWN');
});

test('boş, sekme/satır sonu içeren ve 500 karakteri aşan sorular reddedilir', async () => {
  const { group, members } = await drawnGroup(3);
  const giver = members[0];

  for (const bad of ['', '   ', '\t', '\r\n', ' \t \n\r ', 'a'.repeat(501)]) {
    const { error } = await ask(giver, group.id, bad);
    assert.equal(error?.message, 'INVALID_QUESTION_LENGTH', `reddedilmeliydi: ${JSON.stringify(bad)}`);
    assert.equal(error?.code, '23514');
  }

  const { data: okData, error: okErr } = await ask(giver, group.id, 'a'.repeat(500));
  assert.equal(okErr, null);
  assert.equal(okData[0].question.length, 500);
});

test('soru alıcıya giver_id olmadan ulaşır ve kırpılarak kaydedilir', async () => {
  const { group, members, receiverOf, byId } = await drawnGroup(4);
  const giver = members[0];
  const receiver = byId.get(receiverOf.get(giver.id));
  const other = members.find((m) => m.id !== giver.id && m.id !== receiver.id);
  const outsider = users[4];

  const { data: asked, error: askErr } = await ask(giver, group.id, '  \tKahve sever misin?\r\n ');
  assert.equal(askErr, null);
  assert.equal(asked.length, 1);
  assert.equal(asked[0].question, 'Kahve sever misin?');
  assert.equal('giver_id' in asked[0], false);

  const messageId = asked[0].id;

  // Alıcı soruyu görür, dönen veride giver_id bulunmaz
  const { data: recData, error: recErr } = await received(receiver, group.id);
  assert.equal(recErr, null);
  assert.equal(recData.length, 1);
  assert.equal(recData[0].id, messageId);
  assert.equal(recData[0].question, 'Kahve sever misin?');
  assert.equal('giver_id' in recData[0], false);

  // Diğer üye bu mesajı göremez, grup dışı kullanıcı hiç erişemez
  const { data: otherRec } = await received(other, group.id);
  assert.equal(otherRec.some((m) => m.id === messageId), false);
  const { data: otherSent } = await sent(other, group.id);
  assert.equal(otherSent.some((m) => m.id === messageId), false);
  assert.equal((await received(outsider, group.id)).error?.message, 'NOT_MEMBER');
  assert.equal((await sent(outsider, group.id)).error?.message, 'NOT_MEMBER');
});

test('yetkisiz cevaplama reddedilir ve geçersiz cevap uzunluğu engellenir', async () => {
  const { group, members, receiverOf, byId } = await drawnGroup(4);
  const giver = members[0];
  const receiver = byId.get(receiverOf.get(giver.id));
  const other = members.find((m) => m.id !== giver.id && m.id !== receiver.id);
  const outsider = users[4];

  const { data: asked } = await ask(giver, group.id, 'Renk tercihin nedir?');
  const messageId = asked[0].id;

  // Gönderen, başka bir üye ve grup dışı kişi cevaplayamaz
  for (const unauthorized of [giver, other, outsider]) {
    const { error } = await answer(unauthorized, messageId, 'Yetkisiz cevap');
    assert.equal(error?.message, 'NOT_FOUND_OR_FORBIDDEN');
    assert.equal(error?.code, '42501');
  }

  // Boş, whitespace veya >500 karakter cevaplar reddedilir
  for (const bad of ['', '   ', '\t\r\n', 'x'.repeat(501)]) {
    const { error } = await answer(receiver, messageId, bad);
    assert.equal(error?.message, 'INVALID_ANSWER_LENGTH');
    assert.equal(error?.code, '23514');
  }

  // Gerçek alıcı cevaplar; gönderen cevabı görür ve giver_id yine dönmez
  const { data: ansData, error: ansErr } = await answer(receiver, messageId, ' \tKoyu yeşil\n ');
  assert.equal(ansErr, null);
  assert.equal(ansData[0].answer, 'Koyu yeşil');
  assert.equal('giver_id' in ansData[0], false);

  const { data: sentData } = await sent(giver, group.id);
  const matched = sentData.find((m) => m.id === messageId);
  assert.equal(matched?.answer, 'Koyu yeşil');
  assert.ok(matched?.answered_at);
});
