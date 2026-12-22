import { displayName } from '../src/utils/displayName.ts';
import { drawingRounds, validLines, type Drawing } from '../src/types/drawing.ts';
import { rounds } from '../src/types/compatibility.ts';
import { validRound } from '../src/utils/choices.ts';
import { cards, modes, reactions, roundSize, type LikelyGame, type Mode } from '../src/types/likely.ts';
import { randomInt, randomUUID } from 'node:crypto';
import type { GiftPackage } from '../src/types/gift.ts';
import type { Adventure, Memories, Progress, Question } from '../src/types/adventure.ts';
import { ornaments, symbols, tasks } from '../src/types/adventure.ts';
import { giftHint, isGuessMatch } from '../src/utils/packageCodec.ts';

const prompts = [
  'Pohon Natal', 'Boneka salju', 'Kado', 'Lonceng', 'Rusa', 'Topi Santa', 'Bintang', 'Lilin',
  'Kaos kaki', 'Permen tongkat', 'Keping salju', 'Syal', 'Sarung tangan', 'Kereta salju',
  'Surat cinta', 'Cincin', 'Buket bunga', 'Hati', 'Boneka beruang', 'Balon', 'Kupu-kupu',
  'Bulan sabit', 'Matahari', 'Pelangi', 'Gunung', 'Payung', 'Kamera', 'Jam tangan',
  'Kucing', 'Kelinci', 'Ikan', 'Penguin', 'Paus', 'Kura-kura', 'Bebek', 'Gajah',
  'Es krim', 'Pizza', 'Donat', 'Kue ulang tahun', 'Kopi', 'Semangka', 'Stroberi', 'Ceri',
  'Pesawat', 'Sepeda', 'Rumah', 'Gitar', 'Mahkota', 'Kacamata', 'Mobil', 'Kapal layar',
];
type SecretDrawing = Drawing & { answer: string; options: string[] };

interface Player {
  drawingPoints?: number;
  revision: number;
  level: number;
  setup?: Memories;
  gift?: GiftPackage;
  likelyPoints?: number;
  compatibility?: number[][];
  firstQuiz?: number;
  firstMemory?: number;
  quizScore?: number;
  memoryScore?: number;
  tiles: number[];
  words: string[];
  deck: number[];
  matched: number[];
  flipped: number[];
  moves: number;
  spins: number[];
  pending: boolean;
  decorations: number[];
  misses: number;
}

export interface Journey {
  drawings?: SecretDrawing[];
  likely?: LikelyGame[];
  players: Record<string, Player>;
  revealAt: number | null;
}

export class InvalidMove extends Error {}

function requireMove(valid: unknown, message = 'Langkah ini belum tersedia.'): asserts valid {
  if (!valid) throw new InvalidMove(message);
}

function shuffled<T>(source: T[]) {
  const result = [...source];
  for (let i = result.length - 1; i > 0; i--) {
    const other = randomInt(i + 1);
    [result[i], result[other]] = [result[other], result[i]];
  }
  if (result.every((v, i) => v === source[i])) result.push(result.shift()!);
  return result;
}

function newPlayer(): Player {
  const pairs = symbols.map((_, i) => i);
  return {
    revision: 0, level: 1, tiles: shuffled(Array.from({ length: 16 }, (_, i) => i)), words: [],
    deck: shuffled([...pairs, ...pairs]), matched: [], flipped: [], moves: 0,
    spins: [], pending: false, decorations: [], misses: 0,
  };
}

export function newJourney(): Journey {
  return { players: { Marcel: newPlayer(), Mentari: newPlayer() }, revealAt: null };
}

function clean(value: unknown, max: number): string {
  requireMove(typeof value === 'string' && value.trim() && value.length <= max, 'Periksa isian yang kosong atau terlalu panjang.');
  return value.trim().replace(/\s+/g, ' ');
}

function questions(value: unknown): Question[] {
  requireMove(validRound(value), 'Isi tiga soal dengan tiga pilihan berbeda per soal.');
  return value.map(({ question, answer }) => ({ question, answer }));
}

function grade(items: Question[], answers: unknown) {
  requireMove(Array.isArray(answers) && answers.length === items.length);
  const normalized = (text: string) => text.trim().toLocaleLowerCase('id').replace(/\s+/g, ' ');
  return items.filter((item, i) =>
    typeof answers[i] === 'string' && normalized(item.answer) === normalized(answers[i])
  ).length;
}

// Keep the stored puzzle levels stable, including journeys started before the guided flow.
function completedSteps(state: Journey, player: Player, other: Player) {
  if (player.level >= 9 && other.level >= 9) return 14;
  if (!player.setup || !player.gift || player.level === 1) return 2;
  // A previously unlocked finale must never be taken away.
  if (player.level < 9 && other.level < 9) {
    if ([player, other].some(p => p.compatibility?.length !== rounds.length)) return 3;
    if (!state.likely?.some(game => game.finishedAt)) return 4;
    if (state.drawings?.length !== drawingRounds || !state.drawings.at(-1)?.score) return 5;
  }
  return player.level + 4;
}

function progress(player: Player, revealed: boolean, completed: number): Progress {
  const level = revealed ? 10 : player.level;
  return {
    completed, level, prepared: !!player.setup, sealed: !!player.gift, pending: player.pending,
    decorations: player.decorations, spins: player.spins,
    points: (player.drawingPoints ?? 0) + (player.likelyPoints ?? 0) + completed * 100 + (player.quizScore ?? 0) * 5 + (player.memoryScore ?? 0) * 10
      + (level >= 9 ? Math.max(5, 50 - player.misses * 5) : 0),
  };
}


function loveMeter(players: Player[]) {
  const scores = players.flatMap(p => [p.firstQuiz ?? p.quizScore, p.firstMemory ?? p.memoryScore])
    .filter((score): score is number => score !== undefined);
  return { matches: scores.reduce((sum, score) => sum + Math.min(score, 3), 0), total: scores.length * 3 };
}

export function viewJourney(state: Journey, player: string, partner: string, version: number): Adventure {
  const me = state.players[player];
  const other = state.players[partner];
  const now = Date.now();
  const revealed = me.level >= 9 && other.level >= 9;
  const view: Adventure = {
    me: progress(me, revealed, completedSteps(state, me, other)),
    other: progress(other, revealed, completedSteps(state, other, me)), version, revision: me.revision, now,
    drawings: (state.drawings ?? []).map(({answer, options, ...drawing}) => ({
      ...drawing,
      ...(drawing.artist === player || drawing.score ? { answer } : {}),
      ...(drawing.lines && drawing.artist !== player && !drawing.score ? { options } : {}),
    })),
    likely: (state.likely ?? []).map(game => ({
      ...game,
      partnerCount: game.votes[partner].length,
      votes: {
        [player]: [...game.votes[player]],
        [partner]: game.votes[partner].slice(0, game.votes[player].length),
      },
    })),
    compatibility: rounds.map((_, i) => {
      const mine = me.compatibility?.[i];
      const theirs = other.compatibility?.[i];
      if (!mine || !theirs) return { sent: !!mine, partnerSent: !!theirs };
      const matches = mine.filter((choice, j) => choice === theirs[j]).length;
      return { sent: true, partnerSent: true, result: { mine, theirs, matches } };
    }),
    love: loveMeter([me, other]), revealAt: revealed ? Math.min(state.revealAt ?? now, now) : null, moves: me.moves, misses: me.misses,
    quizScore: me.quizScore, memoryScore: me.memoryScore,
  };
  if (me.level === 1) view.questions = other.setup?.quiz.slice(0, 3).map(item => item.question);
  if (me.level === 2 && view.me.completed === 6) view.tiles = me.tiles;
  if (me.level >= 3) view.note = other.setup?.note;
  if (me.level === 3) view.words = me.words;
  if (me.level === 4) {
    view.matched = me.matched;
    view.cards = me.deck.map((value, i) => me.matched.includes(i) || me.flipped.includes(i) ? value : null);
  }
  if (me.level === 5) view.questions = other.setup?.memories.map(item => item.question);
  if (me.level === 8 && other.gift) {
    view.total = other.gift.c.length;
    view.clues = other.gift.c.slice(0, me.misses + 1);
    view.hint = giftHint(other.gift.a, me.misses, other.gift.c.length);
  }
  if (revealed) view.gift = other.gift;
  return view;
}

export function advance(state: Journey, player: string, partner: string, action: string,
  data: Record<string, unknown>, validGift: (value: unknown) => value is GiftPackage) {
  const me = state.players[player];
  const other = state.players[partner];
  const setup = other.setup;
  const completed = completedSteps(state, me, other);
  if (completed < 14 && action !== 'confirm' && action !== 'likely-react') {
    const allowed = [
      [], [], ['prepare', 'seal', 'quiz'], ['compatibility'], ['likely-start', 'likely-vote'],
      ['draw-start', 'draw-send', 'draw-guess'], ['swap'], ['words'], ['flip'], ['memories'],
      ['spin', 'submit'], ['decorate'], ['guess'], [],
    ][completed];
    requireMove(allowed?.includes(action), 'Selesaikan tahap yang sedang terbuka dulu.');
  }
  me.revision++;
  switch (action) {
    case 'draw-start': {
      const last = state.drawings?.at(-1);
      requireMove(!last || (last.score && data.id === last.id && last.artist !== player),
        'Tunggu giliranmu menggambar.');
      const history = !last || state.drawings!.length === drawingRounds ? [] : state.drawings!;
      const pool = prompts.filter(word => !history.some(d => d.answer === word));
      const answer = pool[randomInt(pool.length)];
      const options = shuffled(prompts.filter(word => word !== answer)).slice(0, 3);
      options.splice(randomInt(4), 0, answer);
      state.drawings = [...history, {
        id: randomUUID(), artist: player, answer, options, misses: [],
      }];
      return '';
    }
    case 'draw-send':
    case 'draw-guess': {
      const drawing = state.drawings?.at(-1);
      requireMove(drawing && drawing.id === data.id && !drawing.score);
      if (action === 'draw-send') {
        requireMove(player === drawing.artist && !drawing.lines && validLines(data.lines),
          'Buat gambar dulu sebelum mengirim.');
        drawing.lines = data.lines;
        return '';
      }
      const guess = data.guess;
      requireMove(drawing.lines && player !== drawing.artist && typeof guess === 'string'
        && drawing.options.includes(guess) && !drawing.misses.includes(guess));
      if (guess !== drawing.answer) {
        drawing.misses.push(guess);
        return '';
      }
      drawing.score = [30, 20, 10, 5][drawing.misses.length];
      for (const person of [me, other]) person.drawingPoints = (person.drawingPoints ?? 0) + drawing.score;
      return '';
    }
    case 'likely-start': {
      requireMove(!state.likely?.length || state.likely[0].finishedAt, 'Lanjutkan dulu permainan yang sedang berjalan.');
      requireMove(typeof data.mode === 'string' && Object.hasOwn(modes, data.mode));
      const mode = data.mode as Mode;
      const pool = cards.flatMap((card, i) => mode === 'mix' || mode === card.mode ? [i] : []);
      state.likely = [{
        id: randomUUID(), mode, cards: shuffled(pool).slice(0, roundSize),
        votes: { [player]: [], [partner]: [] }, reactions: { [player]: {}, [partner]: {} },
      }, ...(state.likely ?? []).slice(0, 10)];
      return '';
    }
    case 'likely-vote':
    case 'likely-react': {
      const game = state.likely?.find(g => g.id === data.id);
      const { index, choice, emoji } = data;
      requireMove(game && typeof index === 'number' && Number.isInteger(index) && index >= 0 && index < game.cards.length);
      const mine = game.votes[player];
      const theirs = game.votes[partner];
      if (action === 'likely-react') {
        requireMove(mine[index] && theirs[index] && typeof emoji === 'string' && reactions.includes(emoji));
        game.reactions[player][index] = emoji;
        return '';
      }
      requireMove(!game.finishedAt && index === mine.length && (choice === player || choice === partner));
      mine.push(choice);
      if (theirs[index] === choice) {
        for (const person of [me, other]) person.likelyPoints = (person.likelyPoints ?? 0) + 10;
      }
      if (mine.length === game.cards.length && theirs.length === game.cards.length) game.finishedAt = Date.now();
      return '';
    }
    case 'compatibility': {
      const { round, answers } = data;
      requireMove(typeof round === 'number' && Number.isInteger(round) && round >= 0 && round < rounds.length);
      requireMove(round === (me.compatibility?.length ?? 0), 'Ronde sudah dikunci atau belum tersedia.');
      const questions = rounds[round].questions;
      requireMove(Array.isArray(answers) && answers.length === questions.length &&
        questions.every((row, i) => Number.isInteger(answers[i]) && answers[i] >= 0 && answers[i] < row.length - 1),
        'Pilih satu jawaban di setiap soal.');
      (me.compatibility ??= []).push([...answers]);
      return '';
    }
    case 'prepare': {
      requireMove(!me.setup, 'Kenanganmu sudah dikirim.');
      const phrase = clean(data.phrase, 160);
      const words = phrase.split(' ');
      requireMove(words.length >= 5 && words.length <= 16 && new Set(words).size > 1, 'Gunakan 5 sampai 16 kata yang bervariasi.');
      me.setup = {
        quiz: questions(data.quiz), memories: questions(data.memories),
        note: clean(data.note, 300), phrase,
      };
      other.words = shuffled(words);
      return 'Kenanganmu sudah siap dimainkan oleh ' + displayName(partner) + '.';
    }
    case 'seal':
      requireMove(me.setup && !me.gift && validGift(data.gift), 'Periksa isi kado atau cek apakah sudah dikirim.');
      me.gift = { ...data.gift, f: player, t: partner };
      return 'Kado sudah disegel untuk ' + displayName(partner) + '.';
    case 'quiz':
      requireMove(me.level === 1 && me.setup && me.gift && setup);
      me.quizScore = grade(setup.quiz.slice(0, 3), data.answers);
      me.firstQuiz ??= me.quizScore;
      if (me.quizScore < 2) return me.quizScore + ' dari 3 benar. Periksa lagi jawabanmu, ya.';
      me.level++;
      return me.quizScore + ' dari 3 benar! Lanjut ke permainan berikutnya.';
    case 'swap': {
      const { first, second } = data;
      requireMove(me.level === 2 && typeof first === 'number' && typeof second === 'number'
        && me.tiles[first] !== undefined && me.tiles[second] !== undefined && first !== second);
      [me.tiles[first], me.tiles[second]] = [me.tiles[second], me.tiles[first]];
      if (me.tiles.every((tile, i) => tile === i)) me.level++;
      return '';
    }
    case 'words': {
      requireMove(me.level === 3 && setup && Array.isArray(data.order) && data.order.length === me.words.length);
      requireMove(new Set(data.order).size === me.words.length &&
        data.order.every(i => Number.isInteger(i) && i >= 0 && i < me.words.length));
      if (data.order.map(i => me.words[i]).join(' ') !== setup.phrase) return 'Urutannya belum pas. Coba susun lagi!';
      me.level++;
      return 'Kalimatnya pas! Sekarang cari pasangan kartu.';
    }
    case 'flip': {
      const i = data.index;
      requireMove(me.level === 4 && typeof i === 'number' && me.deck[i] !== undefined && !me.matched.includes(i));
      if (me.flipped.length === 2) me.flipped = [];
      requireMove(!me.flipped.includes(i));
      me.flipped.push(i);
      if (me.flipped.length === 2) {
        me.moves++;
        if (me.deck[me.flipped[0]] === me.deck[i]) {
          me.matched.push(...me.flipped);
          me.flipped = [];
          if (me.matched.length === me.deck.length) me.level++;
          return 'Sepasang lagi ditemukan!';
        }
      }
      return '';
    }
    case 'memories':
      requireMove(me.level === 5 && setup);
      me.memoryScore = grade(setup.memories, data.answers);
      me.firstMemory ??= me.memoryScore;
      if (me.memoryScore < 3) return me.memoryScore + ' dari 3 benar. Ingat lagi momen di foto itu.';
      me.level++;
      return 'Kamu ingat semuanya!';
    case 'spin': {
      requireMove(me.level === 6 && !me.pending && me.spins.length < 3);
      const available = tasks.map((_, i) => i).filter(i => !me.spins.includes(i));
      me.spins.push(available[randomInt(available.length)]);
      return '';
    }
    case 'submit':
      requireMove(me.level === 6 && !me.pending && me.spins.length === 3);
      me.pending = true;
      return 'Menunggu konfirmasi ' + displayName(partner) + '.';
    case 'confirm':
      requireMove(other.level === 6 && other.pending);
      other.revision++;
      other.pending = false;
      other.level++;
      return 'Tantangan ' + displayName(partner) + ' sudah kamu konfirmasi!';
    case 'decorate': {
      const slot = data.slot;
      requireMove(me.level === 7 && typeof slot === 'number' && ornaments[slot] && !me.decorations.includes(slot));
      me.decorations.push(slot);
      if (me.decorations.length === ornaments.length) me.level++;
      return '';
    }
    case 'guess':
      requireMove(me.level === 8 && me.gift && other.gift);
      if (!isGuessMatch(clean(data.guess, 60), other.gift)) {
        me.misses++;
        return me.misses < other.gift.c.length ? 'Coba baca petunjuk baru!' : 'Belum tepat. Kamu bisa terus menebak.';
      }
      me.level++;
      if (other.level === 9) state.revealAt = Date.now();
      return 'Benar! Kunci kadomu terbuka.';
    default:
      throw new InvalidMove('Langkah tidak dikenali.');
  }
}
