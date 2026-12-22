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

test('Likely hides unmatched votes, locks choices, and awards both players only once', () => {
  const {play, view} = game();
  const a = 'Marcel', b = 'Mentari';
  assert.deepEqual(view(a).likely, []);
  assert.throws(() => play(a,'likely-start',{mode:'constructor'}));
  play(a,'likely-start',{mode:'funny'});
  const {id, cards} = view(a).likely[0];
  assert.equal(new Set(cards).size,15);
  assert.deepEqual(view(b).likely[0].cards,cards);
  assert.throws(() => play(b,'likely-start',{mode:'mix'}));
  const vote = (name,index,choice) => play(name,'likely-vote',{id,index,choice});
  const react = emoji => play(b,'likely-react',{id,index:0,emoji});
  assert.throws(() => vote(a,1,b));
  assert.throws(() => vote(a,0,'Santa'));
  const before = view(a).me.points;
  for(let i=0;i<15;i++) vote(a,i,a);
  assert.deepEqual(view(b).likely[0].votes[a],[]);
  assert.throws(() => react('😂'));
  vote(b,0,a);
  assert.deepEqual(view(b).likely[0].votes[a],[a]);
  assert.throws(() => vote(b,0,b));
  assert.throws(() => react('invalid'));
  react('😂');
  assert.equal(view(a).likely[0].reactions[b][0],'😂');
  for(let i=1;i<15;i++) vote(b,i,b);
  for(const name of [a,b]) assert.equal(view(name).me.points,before+10);
  assert.ok(view(b).likely[0].finishedAt);
  play(b,'likely-start',{mode:'mix'});
  assert.equal(view(a).likely[1].id,id);
  assert.throws(() => vote(a,0,a));
});

test('Draw My Love keeps prompts private, validates ink, rotates roles and scores once', () => {
  const {play, view} = game();
  let artist = 'Marcel', guesser = 'Mentari';
  let id;
  const lines = [[0,4,0,0,480,320],[1,10,100,100]];
  assert.deepEqual(view(artist).drawings,[]);
  const words = new Set();
  for (let i=0; i<6; i++) {
    play(artist,'draw-start',{id});
    const drawing = view(artist).drawings.at(-1);
    id = drawing.id;
    words.add(drawing.answer);
    const secret = view(guesser).drawings.at(-1);
    assert.equal(secret.answer,undefined);
    assert.equal(secret.options,undefined);
    assert.throws(() => play(guesser,'draw-start',{id}));
    assert.throws(() => play(guesser,'draw-send',{id,lines}));
    assert.throws(() => play(guesser,'draw-guess',{id,guess:drawing.answer}));
    for(const invalid of [[], [[7,4,2,3]], [[0,4,22]], [[1,4,2,321]], [[1,4,...Array(2802).fill(2)]]]) {
      assert.throws(() => play(artist,'draw-send',{id,lines:invalid}));
    }
    play(artist,'draw-send',{id,lines});
    assert.throws(() => play(artist,'draw-send',{id,lines}));
    const shown = view(guesser).drawings.at(-1);
    assert.deepEqual(shown.lines,lines);
    assert.equal(shown.answer,undefined);
    assert.equal(new Set(shown.options).size,4);
    assert.ok(shown.options.includes(drawing.answer));
    const guess = shown.options.find(x => x !== drawing.answer);
    assert.throws(() => play(artist,'draw-guess',{id,guess}));
    assert.throws(() => play(guesser,'draw-guess',{id:'old',guess}));
    play(guesser,'draw-guess',{id,guess});
    assert.throws(() => play(guesser,'draw-guess',{id,guess}));
    const before = view(artist).me.points;
    const correct = () => play(guesser,'draw-guess',{id,guess:drawing.answer});
    correct();
    assert.throws(correct);
    assert.equal(view(guesser).drawings.at(-1).answer,drawing.answer);
    assert.equal(view(guesser).me.points,before+20);
    assert.equal(view(artist).me.points,before+20);
    assert.throws(() => play(artist,'draw-start',{id}));
    [artist,guesser] = [guesser,artist];
  }
  assert.equal(words.size,6);
  play(artist,'draw-start',{id});
  assert.equal(view(artist).drawings.length,1);
  assert.equal(view(artist).me.level,1);
});
