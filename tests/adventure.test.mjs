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
