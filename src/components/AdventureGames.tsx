import { displayName } from '../utils/displayName';
import { AnswerChoices } from './Choices';
import { splitQuestion } from '../utils/choices';
import { useEffect, useState } from 'react';
import { Check, Heart, Lock, RotateCcw, Sparkles, Star } from 'lucide-react';
import type { Adventure, Play } from '../types/adventure';
import { ornaments, symbols, tasks } from '../types/adventure';
import { christmasAudio } from '../audio/christmasMusic';

export interface GameProps {
  state: Adventure;
  partner: string;
  play: Play;
  busy: boolean;
  photo: string;
}

function Questions({ state, partner, play, busy, photo }: GameProps) {
  const memory = state.me.level === 5;
  const questions = state.questions!;
  const storageKey = 'adventure-replies-' + partner + '-' + state.me.level;
  const [answers, setAnswers] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
      if (Array.isArray(saved) && saved.length === questions.length && saved.every(v => typeof v === 'string')) return saved;
    } catch { /* Private browsing can disable storage. */ }
    return questions.map(() => '');
  });
  const [index, setIndex] = useState(() => Math.max(0, answers.findIndex(answer => !answer.trim())));
  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(answers)); }
    catch { /* The current round can still be played in memory. */ }
  }, [answers, storageKey]);
  return <form className="adventure-form" onSubmit={event => {
    event.preventDefault();
    if (index < questions.length - 1) {
      setIndex(index + 1);
      christmasAudio.playClueChime();
    } else if (answers.includes('')) {
      setIndex(answers.indexOf(''));
    } else {
      void play(memory ? 'memories' : 'quiz', { answers });
    }
  }}>
    {memory && photo && <img className="memory-photo" src={photo} alt={'Kenangan dari ' + displayName(partner)} />}
    <p>{memory ? 'Ingat kembali momen di foto. Jawab ketiganya dengan benar.' : 'Kenali ' + displayName(partner) + ' lebih dekat. Minimal 2 dari 3 jawaban benar.'}</p>
    <div className="question-numbers">
      {questions.map((_, i) => <button key={i} type="button" aria-current={index === i ? 'step' : undefined}
        className={answers[i].trim() ? 'filled' : ''} onClick={() => setIndex(i)}>{i + 1}</button>)}
    </div>
    <h3 id="question-text" className="question-card animate-clue-pop" key={index}>{splitQuestion(questions[index]).title}</h3>
    <AnswerChoices key={'options' + index} text={questions[index]} busy={busy} answer={answers[index]}
      choose={v => setAnswers(answers.map((a, i) => i === index ? v : a))} />
    <div className="game-actions">
      {index > 0 && <button type="button" onClick={() => setIndex(index - 1)}>Sebelumnya</button>}
      <button className="game-primary" disabled={busy}>{index + 1 === questions.length ? 'Periksa jawaban' : 'Lanjut'}</button>
    </div>
  </form>;
}

function Puzzle({ state, photo, play, busy }: GameProps) {
  const [selected, select] = useState<number | null>(null);
  const [preview, setPreview] = useState(false);
  if (!photo) return <p>Memuat foto…</p>;
  return <>
    <p>Ketuk dua keping untuk menukar posisinya. {state.tiles!.filter((v, i) => i === v).length} dari 16 keping sudah pas.</p>
    {preview ? <img src={photo} className="puzzle-grid" alt="Foto utuh" /> :
      <div className="puzzle-grid">{state.tiles!.map((value, i) => (
        <button key={i} aria-label={'Keping ' + (i + 1)} aria-pressed={selected === i} disabled={busy}
          style={{ backgroundImage: 'url(' + photo + ')', backgroundPosition: (value % 4) * 100 / 3 + '% ' + Math.floor(value / 4) * 100 / 3 + '%' }}
          onClick={() => {
            if (selected === null) return select(i);
            if (selected !== i) void play('swap', { first: selected, second: i });
            select(null);
          }}>
          {i === value && <Check size={16} />}
        </button>
      ))}</div>}
    <button className="game-secondary" onClick={() => setPreview(!preview)}>{preview ? 'Kembali menyusun' : 'Intip foto utuh'}</button>
  </>;
}

function Words({ state, play, busy, partner }: GameProps) {
  const words = state.words!;
  const key = 'adventure-order-' + partner;
  const [order, setOrder] = useState<number[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? 'null');
      if (Array.isArray(saved) && new Set(saved).size === saved.length &&
          saved.every(i => Number.isInteger(i) && i >= 0 && i < words.length)) return saved;
    } catch { /* Private browsing can disable storage. */ }
    return [];
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(order)); }
    catch { /* Continue without a local draft. */ }
  }, [order, key]);
  return <>
    <blockquote className="love-letter"><Heart size={17} /> {state.note}<cite>— {displayName(partner)}</cite></blockquote>
    <p>Rangkai kalimat cinta dari {displayName(partner)}. Ketuk kata yang sudah dipilih untuk mengembalikannya.</p>
    <div className="word-bank answer-bank">{order.length ? order.map(i =>
      <button key={i} onClick={() => setOrder(order.filter(n => n !== i))}>{words[i]}</button>) : 'Susun kalimat di sini…'}</div>
    <div className="word-bank">{words.map((word, i) =>
      <button key={i} disabled={order.includes(i)} onClick={() => setOrder([...order, i])}>{word}</button>)}</div>
    <div className="game-actions">
      <button onClick={() => setOrder([])}><RotateCcw size={15} /> Susun ulang</button>
      <button disabled={busy || order.length !== words.length} className="game-primary" onClick={() => void play('words', { order })}>Cek kalimat</button>
    </div>
  </>;
}

function Memory({ state, busy, play }: GameProps) {
  const cards = state.cards!;
  const matched = state.matched!;
  const open = cards.filter(card => card !== null).length - matched.length;
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    setHidden(false);
    if (open !== 2) return;
    const timer = setTimeout(() => setHidden(true), 1200);
    return () => clearTimeout(timer);
  }, [state.moves, open]);
  return <>
    <p>Temukan delapan pasang kartu. {matched.length / 2} pasangan · {state.moves} langkah</p>
    <div className="memory-grid">{cards.map((value, i) => {
      const paired = matched.includes(i);
      const visible = value !== null && (paired || open === 1 || !hidden);
      return <button key={i} className={paired ? 'paired' : visible ? 'face-up' : ''}
        disabled={busy || visible || (open === 2 && !hidden)}
        aria-label={'Kartu ' + (i + 1) + (visible ? ' ' + symbols[value!] : '')}
        onClick={() => void play('flip', { index: i })}>
        {visible ? symbols[value!] : <Heart size={24} />}</button>;
    })}</div>
  </>;
}

function Wheel({ state, partner, play, busy }: GameProps) {
  const { spins, pending } = state.me;
  const [turning, setTurning] = useState(false);
  const angle = spins.length * 1080 - (spins.at(-1) ?? 0) * 60;
  useEffect(() => {
    if (!turning || busy) return;
    const timer = setTimeout(() => setTurning(false), window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1750);
    return () => clearTimeout(timer);
  }, [turning, busy, spins.length]);
  return <>
    <p>Putar tiga kali. Lakukan tantangan lewat chat atau panggilan, lalu minta {displayName(partner)} mengonfirmasi.</p>
    <div className="wheel-frame">
      <div className="wheel-disc" style={{ transform: 'rotate(' + angle + 'deg)' }}>
        {['🎙️', '📸', '💗', '💌', '🎶', '🌹'].map((symbol, i) =>
          <span key={symbol} style={{ transform: 'rotate(' + i * 60 + 'deg) translateY(-85px)' }}>{symbol}</span>)}
      </div><Heart fill="currentColor" />
    </div>
    <ol className="tasks">{spins.slice(0, turning ? -1 : undefined).map(i => <li key={i}>{tasks[i]}</li>)}</ol>
    {pending ? <p role="status">Menunggu konfirmasi {displayName(partner)}.</p> :
      <button className="game-primary" disabled={busy || turning} onClick={() => {
        if (spins.length === 3) void play('submit');
        else {
          setTurning(true);
          void play('spin');
        }
      }}>{turning ? 'Berputar…' : spins.length === 3 ? 'Minta konfirmasi' : 'Putar roda'}</button>}
  </>;
}

export function Tree({ state, play, busy, partner }: GameProps) {
  return <>
    <p>{state.me.level === 7 ? 'Pasang tujuh ornamen dari medali yang kamu kumpulkan. ' : ''}Sisi kiri milikmu, sisi kanan milik {displayName(partner)}.</p>
    <div className="tree-scene">
      <Star size={34} fill="currentColor" />
      <div className="pine-tree" />
      {[state.me, state.other].map((person, side) => <div className={'branches side-' + side} key={side}>
        {ornaments.map((symbol, i) => {
          const placed = person.decorations.includes(i);
          return <button key={i} disabled={busy || placed || side === 1 || state.me.level !== 7}
            aria-label={(side ? displayName(partner) : 'Kamu') + ' · ornamen ' + (i + 1)} className={placed ? 'placed' : ''}
            onClick={() => void play('decorate', { slot: i })}>{placed ? symbol : side ? '·' : '+'}</button>;
        })}
      </div>)}
    </div>
  </>;
}

function FinalGuess({ state, play, busy, partner }: GameProps) {
  const [guess, setGuess] = useState('');
  if (!state.other.sealed) return <p>Menunggu {displayName(partner)} menyegel kado. Petunjuk akan muncul di sini.</p>;
  return <>
    <div className="round-stats"><strong>Tebakan ke-{state.misses + 1}</strong><span><Heart fill="currentColor" size={18} /> Bonus {Math.max(5, 50 - state.misses * 5)} poin</span></div>
    <div className="clue-board">
      {state.clues?.map((text, i) => <article key={i} className="animate-clue-pop">
        <small>Petunjuk {i + 1} dari {state.total}</small><p>{text}</p>
      </article>)}
      {state.clues?.length !== state.total && <small><Lock size={15} /> Petunjuk berikutnya terbuka kalau meleset.</small>}
    </div>
    {state.hint && <div className="bonus-hint"><Sparkles size={18} />{state.hint}</div>}
    <form className="adventure-form" onSubmit={async e => {
      e.preventDefault();
      if (await play('guess', { guess })) setGuess('');
    }}>
      <input aria-label="Tebakanmu" placeholder={'Kado apa yang ' + displayName(partner) + ' inginkan?'} maxLength={60} value={guess}
        onChange={e => setGuess(e.target.value)} readOnly={busy} />
      <button className="game-primary" disabled={busy || !guess.trim()}>Tebak kado</button>
    </form>
  </>;
}

export function AdventureGames(props: GameProps) {
  switch (props.state.me.level) {
    case 1: case 5: return <Questions {...props} />;
    case 2: return <Puzzle {...props} />;
    case 3: return <Words {...props} />;
    case 4: return <Memory {...props} />;
    case 6: return <Wheel {...props} />;
    case 7: return <Tree {...props} />;
    case 8: return <FinalGuess {...props} />;
    default: return null;
  }
}
