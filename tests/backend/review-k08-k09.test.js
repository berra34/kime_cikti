import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import {
  newUser, createGroup, joinGroup, db, anonClient
} from './helpers.js';

let users;

before(async () => {
  users = await Promise.all(Array.from({ length: 5 }, newUser));
});

after(() => db.end());

async function groupWithMembers(draw = true) {
  const group = await createGroup(users[0]);
  assert.ok(group.id);

  for (let i = 1; i < 4; i++) {
    await joinGroup(users[i], group, `Uye ${i}`);
  }

  if (draw) {
    const { error } = await users[0].client.rpc('draw_names', {
      p_group_id: group.id
    });
    assert.equal(error, null);
  }

  return group;
}

const rpc = (user, name, group, extra = {}) =>
  user.client.rpc(name, { p_group_id: group.id, ...extra });

async function ok(user, name, group, extra = {}) {
  const { data, error } = await rpc(user, name, group, extra);
  assert.equal(error, null, `${name}: ${error?.message}`);
  return data;
}

async function reject(user, name, group, message, extra = {}) {
  const { error } = await rpc(user, name, group, extra);
  assert.equal(error?.message, message, name);
}

async function allowGiftDate(group) {
  await db.query(
    "update public.groups set gift_at = now() - interval '1 day' where id = $1",
    [group.id]
  );
}

test('K08: cekilis oncesinde durum guncellenemez', async () => {
  const g = await groupWithMembers(false);

  await reject(users[0], 'update_my_gift_status', g, 'NOT_DRAWN', {
    p_state: 'wrapped'
  });
});

test('K08: dort durum, kalicilik ve toplu ilerleme', async () => {
  const g = await groupWithMembers();

  const initial = await ok(users[0], 'get_my_gift_status', g);
  assert.equal(initial[0].state, 'not_selected');

  for (const state of ['not_selected', 'selected', 'bought', 'wrapped']) {
    const updated = await ok(users[0], 'update_my_gift_status', g, {
      p_state: state
    });
    assert.equal(updated[0].state, state);

    const saved = await ok(users[0], 'get_my_gift_status', g);
    assert.equal(saved[0].state, state);
  }

  const other = await ok(users[1], 'get_my_gift_status', g);
  assert.equal(other[0].state, 'not_selected');

  const progress = await ok(users[1], 'get_group_gift_progress', g);
  assert.deepEqual(progress[0], {
    total_members: 4,
    wrapped_count: 1
  });

  await ok(users[1], 'update_my_gift_status', g, {
    p_state: 'wrapped'
  });

  const latest = await ok(users[0], 'get_group_gift_progress', g);
  assert.equal(latest[0].wrapped_count, 2);

  await ok(users[1], 'update_my_gift_status', g, {
    p_state: 'bought'
  });

  assert.equal(
    (await ok(users[0], 'get_group_gift_progress', g))[0].wrapped_count,
    1
  );
});

test('K08: gecersiz durumlar ve grup disi erisim reddedilir', async () => {
  const g = await groupWithMembers();

  for (const state of [null, '', 'invalid']) {
    await reject(users[0], 'update_my_gift_status', g, 'INVALID_GIFT_STATE', {
      p_state: state
    });
  }

  await reject(users[4], 'get_my_gift_status', g, 'NOT_MEMBER');
  await reject(users[4], 'get_group_gift_progress', g, 'NOT_MEMBER');
  await reject(users[4], 'update_my_gift_status', g, 'NOT_MEMBER', {
    p_state: 'wrapped'
  });

  const result = await users[0].client.from('gift_status').select('*');
  assert.equal(result.error?.code, '42501');
});

test('K09: tarih, sahiplik ve aciklama oncesi gizlilik', async () => {
  const g = await groupWithMembers();

  await reject(users[0], 'start_guessing_phase', g, 'GIFT_DATE_NOT_REACHED');
  await reject(users[1], 'start_guessing_phase', g, 'NOT_OWNER');
  await reject(users[0], 'reveal_matches', g, 'INVALID_GROUP_STATUS');
  await reject(users[0], 'get_reveal_results', g, 'NOT_REVEALED');

  await allowGiftDate(g);

  await ok(users[0], 'start_guessing_phase', g);

  await reject(users[1], 'reveal_matches', g, 'NOT_OWNER');
  await reject(users[4], 'get_my_guess', g, 'NOT_MEMBER');
  await reject(users[4], 'get_reveal_results', g, 'NOT_MEMBER');

  await reject(users[1], 'submit_guess', g, 'CANNOT_GUESS_SELF', {
    p_guessed_giver_id: users[1].id
  });

  await reject(users[1], 'submit_guess', g, 'INVALID_GUESS_TARGET', {
    p_guessed_giver_id: users[4].id
  });

  await reject(users[0], 'get_reveal_results', g, 'NOT_REVEALED');
});

test('K09: tahmin, gercek sonuclar ve aciklama sonrasi kilit', async () => {
  const g = await groupWithMembers();
  await allowGiftDate(g);
  await ok(users[0], 'start_guessing_phase', g);

  const { rows } = await db.query(
    'select giver_id, receiver_id from public.assignments where group_id = $1',
    [g.id]
  );

  const actual = new Map(rows.map(r => [r.receiver_id, r.giver_id]));

  for (const user of users.slice(0, 2)) {
    await ok(user, 'submit_guess', g, {
      p_guessed_giver_id: actual.get(user.id)
    });
  }

  const ownGuess = await ok(users[0], 'get_my_guess', g);
  assert.equal(ownGuess.length, 1);
  assert.equal('is_correct' in ownGuess[0], false);

  assert.deepEqual(await ok(users[2], 'get_my_guess', g), []);

  await ok(users[0], 'reveal_matches', g);

  const results = await ok(users[1], 'get_reveal_results', g);
  assert.equal(results.length, 4);

  for (const row of results) {
    assert.equal(row.actual_giver_id, actual.get(row.receiver_id));
  }

  assert.equal(results.filter(r => r.is_correct).length, 2);

  await reject(users[0], 'submit_guess', g, 'GUESSING_LOCKED', {
    p_guessed_giver_id: users[1].id
  });

  await reject(users[4], 'get_reveal_results', g, 'NOT_MEMBER');
});

test('K09: es zamanli baslatma, tahmin ve aciklama', async () => {
  const g = await groupWithMembers();
  await allowGiftDate(g);

  const starts = await Promise.all([
    rpc(users[0], 'start_guessing_phase', g),
    rpc(users[0], 'start_guessing_phase', g)
  ]);

  assert.equal(starts.filter(r => !r.error).length, 1);

  const [guess, reveal1, reveal2] = await Promise.all([
    rpc(users[1], 'submit_guess', g, {
      p_guessed_giver_id: users[0].id
    }),
    rpc(users[0], 'reveal_matches', g),
    rpc(users[0], 'reveal_matches', g)
  ]);

  assert.equal([reveal1, reveal2].filter(r => !r.error).length, 1);

  const results = await ok(users[0], 'get_reveal_results', g);
  const member = results.find(r => r.receiver_id === users[1].id);
  assert.ok(member);

  if (guess.error) {
    assert.equal(guess.error.message, 'GUESSING_LOCKED');
    assert.equal(member.guessed_giver_id, null);
  } else {
    assert.equal(member.guessed_giver_id, users[0].id);
  }

  await reject(users[1], 'submit_guess', g, 'GUESSING_LOCKED', {
    p_guessed_giver_id: users[0].id
  });
});

test('K07-K09: anonim istemci yeni RPC fonksiyonlarini calistiramaz', async () => {
  const g = await groupWithMembers();
  const anon = anonClient();
  const id = { p_group_id: g.id };

  const calls = [
    ['ask_anonymous_question', { ...id, p_question: 'Test' }],
    ['answer_anonymous_question', { p_message_id: g.id, p_answer: 'Test' }],
    ['get_my_sent_questions', id],
    ['get_my_received_questions', id],
    ['get_my_gift_status', id],
    ['get_group_gift_progress', id],
    ['update_my_gift_status', { ...id, p_state: 'wrapped' }],
    ['start_guessing_phase', id],
    ['get_my_guess', id],
    ['submit_guess', { ...id, p_guessed_giver_id: users[0].id }],
    ['reveal_matches', id],
    ['get_reveal_results', id]
  ];

  for (const [name, args] of calls) {
    const { error } = await anon.rpc(name, args);
    assert.equal(error?.code, '42501', name);
  }
});
