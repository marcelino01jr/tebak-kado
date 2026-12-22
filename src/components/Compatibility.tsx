import { displayName } from '../utils/displayName';
import { useState } from 'react';
import { ArrowLeft, ChevronRight, Heart, HeartHandshake, LockKeyhole, MailCheck, Snowflake, Stars } from 'lucide-react';
import { rounds, type CompatibilityRound } from '../types/compatibility';
import type { Play } from '../types/adventure';
import { useDraft, saveDraft } from '../utils/drafts';
import './compatibility.css';

const icons = [Heart, Stars, Snowflake];

function score(progress: CompatibilityRound[]) {
  const total = progress.reduce((n, r) => n + (r.result?.mine.length ?? 0), 0);
  const matches = progress.reduce((n, r) => n + (r.result?.matches ?? 0), 0);
  return { total, matches, percent: total ? Math.round(100 * matches / total) : 0 };
}

function showHeading() {
  document.getElementById('compat-title')?.scrollIntoView({ block: 'start' });
}

export function CompatibilityLink({ progress, onOpen }: { progress: CompatibilityRound[]; onOpen: () => void }) {
  const done = progress.filter(r => r.result).length;
  const sent = progress.filter(r => r.sent).length;
  return <button className="compat-link" onClick={onOpen}>
    <span className="compat-icon"><HeartHandshake size={25} /></span>
    <span><strong>Love Compatibility</strong>
      <small>{done === rounds.length ? score(progress).percent + '% cocok · Lihat hasil kalian'
        : sent === rounds.length ? 'Menunggu pasangan · ' + done + ' hasil terbuka'
        : done ? done + ' hasil terbuka · Lanjut main'
        : progress.some(r => r.partnerSent) ? 'Pasanganmu sudah mulai. Giliranmu!'
        : sent ? sent + ' ronde terkirim · Lanjut main' : '3 ronde berdua · Seberapa kompak kita?'}</small>
    </span><ChevronRight size={18} />
  </button>;
}

interface Props {
  player: string;
  partner: string;
  progress: CompatibilityRound[];
  busy: boolean;
  play: Play;
  onClose?: () => void;
}

function RoundForm({ player, index, play, busy }: Pick<Props, 'player' | 'play' | 'busy'> & { index: number }) {
  const { questions } = rounds[index];
  const key = 'compatibility-' + player + '-' + index;
  const [{ answers }, patch, note] = useDraft(key, { answers: questions.map(() => -1) });
  const count = answers.filter(a => a !== -1).length;
  return <form className="compat-form" onSubmit={async event => {
    event.preventDefault();
    if (!busy && count === questions.length && await play('compatibility', { round: index, answers })) {
      saveDraft(key, null);
      requestAnimationFrame(showHeading);
    }
  }}>
    <p>Pilih yang paling kamu suka. Jawaban terkunci setelah dikirim. Hasil terbuka saat kalian berdua selesai.</p>
    {questions.map(([text, ...options], i) => <fieldset key={i} disabled={busy}>
      <legend>{i + 1}. {text}</legend>
      <div>{options.map((option, j) => <label key={j}>
        <input type="radio" name={'compat-' + i} required checked={answers[i] === j}
          onChange={() => patch({ answers: answers.map((a, k) => k === i ? j : a) })} />
        {option}
      </label>)}</div>
    </fieldset>)}
    <small>{note}</small>
    <button className="game-primary" disabled={busy || count !== questions.length}>
      <LockKeyhole size={16} /> {busy ? 'Mengirim…' : 'Kunci jawaban · ' + count + '/' + questions.length}
    </button>
  </form>;
}

export function Compatibility({ player, partner, progress, busy, play, onClose }: Props) {
  const next = progress.findIndex(r => !r.sent);
  const [index, select] = useState(() => {
    if (next >= 0) return next;
    const waiting = progress.findIndex(r => !r.result);
    return waiting >= 0 ? waiting : 0;
  });
  const { sent, partnerSent, result } = progress[index];
  const { matches, total, percent } = score(progress);
  const complete = progress.every(r => r.result);
  const move = (i: number) => {
    select(i);
    requestAnimationFrame(showHeading);
  };
  return <section className="compat" aria-labelledby="compat-title">
    {onClose && <button className="compat-back" onClick={onClose}><ArrowLeft size={16} /> Kembali ke permainan</button>}
    <div className="compat-heading">
      <div><small>{displayName(player)} &amp; {displayName(partner)}</small><h2 id="compat-title">Love Compatibility</h2>
        <p>{total ? matches + ' dari ' + total + ' pilihan sama' + (complete ? ' · Hasil akhir' : ' · Sementara') : 'Jawab sendiri, buka hasilnya berdua.'}</p>
      </div>
      {total ? <strong className="compat-score">{percent}%</strong> : <HeartHandshake size={38} />}
    </div>
    <div className="compat-tabs" role="group" aria-label="Ronde">
      {rounds.map((round, i) => {
        const Icon = icons[i];
        const status = progress[i];
        const locked = !status.sent && i !== next;
        return <button key={round.name} disabled={locked || busy} aria-pressed={i === index} onClick={() => move(i)}>
          <Icon size={18} />{round.name}
          <small>{status.result ? status.result.matches + '/3 sama' : status.sent ? 'Terkirim' : locked ? 'Terkunci' : 'Giliranmu'}</small>
        </button>;
      })}
    </div>
    {result ? <div className="compat-results">
      <h3>{result.matches === 3 ? 'Kompak banget!' : result.matches ? result.matches + ' pilihan kita sama' : 'Tiga pilihan berbeda'}</h3>
      {rounds[index].questions.map(([text, ...options], i) => {
        const same = result.mine[i] === result.theirs[i];
        return <article key={text} className={same ? 'same' : ''}>
          <strong>{text}</strong>
          {same ? <p><Heart size={16} fill="currentColor" /> Kalian berdua · {options[result.mine[i]]}</p>
            : <div><p><small>{displayName(player)}</small>{options[result.mine[i]]}</p>
              <p><small>{displayName(partner)}</small>{options[result.theirs[i]]}</p></div>}
        </article>;
      })}
      <p>{result.matches === 3 ? 'Pilih satu jawaban favorit kalian dan jadikan rencana kencan berikutnya.' :
        'Coba ceritakan ke pasanganmu alasan di balik satu pilihan yang berbeda.'}</p>
    </div> : sent ? <div className="compat-wait" role="status">
      <MailCheck size={32} /><h3>Jawabanmu terkunci</h3>
      <p>Menunggu {displayName(partner)} menyelesaikan ronde {rounds[index].name}. Hasilnya akan muncul otomatis.</p>
    </div> : <>
      {partnerSent && <p className="notice">{displayName(partner)} sudah mengirim jawaban. Sekarang giliranmu!</p>}
      <RoundForm key={index} index={index} player={player} play={play} busy={busy} />
    </>}
    {sent && next >= 0 && <button className="game-primary" disabled={busy} onClick={() => move(next)}>
      Lanjut ke {rounds[next].name} <ChevronRight size={16} /></button>}
    {onClose && sent && next < 0 && <button className="game-secondary" onClick={onClose}>Kembali ke petualangan</button>}
  </section>;
}
