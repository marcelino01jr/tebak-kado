import assert from 'node:assert/strict';
import test from 'node:test';
import { advance, newJourney, viewJourney } from '../server/adventure.ts';


function game() {
  const state = newJourney();
  const partner = name => name === 'Marcel' ? 'Mentari' : 'Marcel';
  const play = (name, action, data) => advance(state, name, partner(name), action, data, () => false);
  const view = name => viewJourney(state, name, partner(name), 1);
  return { state, play, view };
}

test('Love Meter uses first submissions and is shared by both accounts', () => {
  const { play, view } = game();
  const quiz = [1,2,3].map(n => ({ question: 'Q' + n + '\nA\nB\nC', answer: 'A' }));
  for (const name of ['Marcel', 'Mentari']) {
    play(name, 'prepare', { quiz, memories: quiz, phrase: 'Natal pertama kita di sini', note: 'Natal' });
  }
  assert.deepEqual(view('Marcel').love, { matches: 0, total: 0 });
  play('Marcel', 'quiz', { answers: ['B','B','B'] });
  play('Marcel', 'quiz', { answers: ['A','A','A'] });
  play('Mentari', 'quiz', { answers: ['A','A','B'] });
  assert.deepEqual(view('Marcel').love, { matches: 2, total: 6 });
  assert.deepEqual(view('Mentari').love, view('Marcel').love);
});

test('Gifts open immediately after both correct guesses, even on formerly scheduled games', () => {
  const { state, play, view } = game();
  for (const player of Object.values(state.players)) {
    player.level = 8;
    player.gift = { a: 'Hoodie', alt: [], c: ['A','B','C'] };
  }
  play('Marcel', 'guess', { guess: 'Hoodie' });
  assert.equal(view('Marcel').gift, undefined);
  play('Mentari', 'guess', { guess: 'Hoodie' });
  for (const name of ['Marcel', 'Mentari']) assert.equal(view(name).gift.a, 'Hoodie');
  state.revealAt = Date.now() + 86400000;
  assert.equal(view('Mentari').gift.a, 'Hoodie');
});

test('Compatibility is private until both lock a round and leaves progress unchanged', () => {
  const { state, play, view } = game();
  const initial = view('Marcel');
  const submit = (name, round, answers) => play(name, 'compatibility', { round, answers });
  submit('Marcel', 0, [0, 1, 2]);
  submit('Marcel', 1, [1, 2, 0]);
  assert.deepEqual(view('Mentari').compatibility[0], { sent: false, partnerSent: true });
  assert.deepEqual(view('Marcel').compatibility[0], { sent: true, partnerSent: false });
  submit('Mentari', 0, [0, 1, 1]);
  assert.deepEqual(view('Mentari').compatibility[0].result, { mine: [0, 1, 1], theirs: [0, 1, 2], matches: 2 });
  assert.equal(view('Marcel').compatibility[0].result.matches, 2);
  assert.equal(view('Mentari').compatibility[1].result, undefined);
  assert.deepEqual(view('Marcel').me, initial.me);
  assert.deepEqual(view('Marcel').love, initial.love);
  assert.equal(state.revealAt, null);
  assert.throws(() => submit('Marcel', 0, [1, 1, 1]));
  assert.equal(view('Marcel').compatibility[0].result.matches, 2);
});

test('Compatibility rejects skipped rounds and malformed answers, works after the finale', () => {
  const { state, play, view } = game();
  for (const p of Object.values(state.players)) p.level = 9;
  state.revealAt = Date.now();
  const submit = (name, round, answers) => play(name, 'compatibility', { round, answers });
  for (const i of [-1, '0', 1, 3, 1.1]) assert.throws(() => submit('Marcel', i, [0, 0, 0]));
  for (const a of [null, [], [1,2], [0,0,3], [1,-1,2], [0,'1',2], [0,1,2,0]]) {
    assert.throws(() => submit('Marcel', 0, a));
  }
  for (const i of [0,1,2]) {
    submit('Marcel', i, [1,1,1]);
    submit('Mentari', i, [i,i,i]);
  }
  assert.deepEqual(view('Marcel').compatibility.map(r => r.result.matches), [0,3,0]);
  assert.equal(view('Mentari').me.level, 10);
  assert.throws(() => submit('Mentari', 3, [0,0,0]));
});
