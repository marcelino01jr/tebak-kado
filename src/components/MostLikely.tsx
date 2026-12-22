import { displayName } from '../utils/displayName';
import { useState } from 'react';
import { ArrowLeft, ChevronRight, Download, PartyPopper } from 'lucide-react';
import type { Play } from '../types/adventure';
import { cards, modes, reactions, roundSize, type LikelyView, type Mode } from '../types/likely';
import './likely.css';

const icons = { mix: '🎁', funny: '😂', romantic: '💌', savage: '🌶️', future: '🔮' };
const matches = (game: LikelyView) => game.votes.Marcel.filter((v,i) => v === game.votes.Mentari[i]).length;
const date = (g: LikelyView) => new Date(g.finishedAt!).toLocaleDateString('id-ID', {day:'numeric',month:'short',year:'numeric'});

export function LikelyLink({game, player, onOpen}: {game?: LikelyView; player:string; onOpen:()=>void}) {
  return <button className="compat-link likely-link" onClick={onOpen}>
    <span className="compat-icon"><PartyPopper /></span>
    <span><strong>Who’s Most Likely</strong><small>{!game ? 'Siapa yang paling…? Yuk, pilih!' :
      game.finishedAt ? 'Lihat hasil kalian' : 'Kamu ' + game.votes[player].length + '/' + roundSize + ' · ' + game.partnerCount + ' dari pasangan'}</small></span>
    <ChevronRight />
  </button>;
}

function download(game: LikelyView) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d')!;
  const pine = '#12443a', berry = '#99384a', gold = '#f3cc80';
  ctx.fillStyle = pine;
  ctx.fillRect(0,0,1080,1350);
  ctx.fillStyle = '#fff9ea';
  ctx.fillRect(48,48,984,1254);
  ctx.strokeStyle = gold;
  ctx.lineWidth = 4;
  ctx.strokeRect(70,70,940,1210);
  ctx.textAlign = 'center';
  function line(text:string, y:number, size:number, color=pine) {
    ctx.fillStyle = color;
    ctx.font = 'bold ' + size + 'px Georgia, serif';
    ctx.fillText(text,540,y,880);
  }
  const count = matches(game);
  line('✦   NATAL BERDUA   ✦',180,36,berry);
  line('Who’s Most Likely',315,94);
  line('Marcelino  ♥  Mentari',415,57,berry);
  line(Math.round(count / game.cards.length * 100) + '%',690,202);
  line(count + ' dari ' + game.cards.length + ' pilihan kompak',795,49);
  line('+' + count * 10 + ' Love Points',885,46,berry);
  line(count >= 10 ? 'Beda layar, satu pikiran!' : 'Beda pilihan, tetap sayang!',1050,50);
  line(modes[game.mode] + '  •  ' + date(game),1190,36,berry);
  const link = document.createElement('a');
  link.download = 'Marcelino-Mentari.png';
  link.href = canvas.toDataURL();
  link.click();
}

type Props = {games: LikelyView[]; player:string; partner:string; busy:boolean; play:Play; onClose?:()=>void; replayAllowed?:boolean};

export function MostLikely(props:Props) {
  const { games, busy, play, onClose } = props;
  const [selected, select] = useState('');
  const game = games.find(g => g.id === selected) ?? games[0];
  const [choosing, choose] = useState(false);
  const menu = !game || (choosing && games[0].finishedAt);
  return <div className="likely">
    {onClose && <button className="compat-back" onClick={onClose}><ArrowLeft size={17}/> Kembali ke Main</button>}
    {menu ? <div className="wl-card">
      <span className="wl-label">✦ &nbsp; Marcelino ♥ Mentari &nbsp; ✦</span>
      <h2>Who’s Most Likely</h2>
      <p>Pilih tema untuk mulai. Ada {roundSize} kartu, tinggal ketuk satu nama. Jawaban terbuka kalau kalian berdua sudah memilih.</p>
      <div className="wl-modes">{(Object.keys(modes) as Mode[]).map(mode =>
        <button key={mode} disabled={busy} onClick={async () => {
          if (await play('likely-start',{mode})) { select(''); choose(false); }
        }}>{icons[mode]} {modes[mode]}</button>)}</div>
      <small>Setiap pilihan yang sama memberi kalian masing-masing 10 Love Points.</small>
    </div> : <Round {...props} key={game.id} game={game} replay={() => { select(''); choose(true); }} />}
    {games[0] && !games[0].finishedAt && game !== games[0] &&
      <button className="game-primary" onClick={() => select('')}>Lanjut main</button>}
    {games.some(g => g.finishedAt) && <details>
      <summary>Riwayat permainan</summary>
      {games.filter(g => g.finishedAt).map(g => <button className="wl-history" key={g.id} onClick={e => {
        select(g.id); choose(false);
        e.currentTarget.closest('details')!.open = false;
        e.currentTarget.closest('.likely')?.scrollIntoView();
      }}>{icons[g.mode]} {modes[g.mode]} · {date(g)} <b>{matches(g)}/{g.cards.length} ›</b></button>)}
    </details>}
  </div>;
}

function Round({game, games, player, partner, play, busy, replay, replayAllowed}: Props & {game:LikelyView; replay:()=>void}) {
  const {votes, id, mode, reactions: reacts} = game;
  const mine = votes[player], theirs = votes[partner], total = game.cards.length;
  const [index, go] = useState(mine.length);
  const card = cards[game.cards[index]];
  const a = mine[index], b = theirs[index];
  const score = matches(game);
  const done = !!game.finishedAt;
  const paired = theirs.length;
  return <>
    <div className="wl-stats"><b>Who’s Most Likely · {icons[mode]} {modes[mode]}</b><span>♥ +{score * 10} poin</span></div>
    <progress value={mine.length} max={total} aria-label="Jawabanmu"/>
    <small aria-live="polite">Kamu {mine.length}/{total} · {displayName(partner)} {game.partnerCount}/{total} · {paired} terbuka</small>
    <div className="wl-card" key={index}>
      {index === total ? done ? <>
        <span className="wl-label">✦ Hasil kalian ✦</span>
        <h2>{score} dari {total} kompak!</h2>
        <p>{score >= 10 ? 'Beda layar, satu pikiran. Kalian pakai telepati, ya?' : 'Beda pilihan, tetap sayang. Saatnya adu argumen sambil pelukan!'}</p>
        <div className="game-actions">
          <button className="game-secondary" onClick={() => download(game)}><Download size={17}/> Simpan gambar</button>
          {replayAllowed && games[0].finishedAt && <button className="game-primary" onClick={replay}>Main lagi</button>}
        </div>
      </> : <>
        <h2>Giliran {displayName(partner)} 🎄</h2>
        <p>Jawabanmu sudah tersimpan. Kamu boleh kembali nanti.</p>
      </> : <>
        <span className="wl-label">✦ Kartu {index+1} / {total} ✦</span>
        <h2>Siapa yang {card.text}?</h2>
        {!a ? <div className="wl-votes">{['Marcel','Mentari'].map(choice =>
          <button disabled={busy} key={choice} onClick={() => play('likely-vote',{id,index,choice})}>
            <span>{choice === 'Marcel' ? '🌙' : '☀️'}</span>{displayName(choice)}</button>)}</div>
          : !b ? <p>Kamu pilih <b>{displayName(a)}</b> 🔒<br/>Sambil menunggu {displayName(partner)}, lanjut aja!</p>
          : <div className="wl-reveal" role="status">
            <strong>{a === b ? displayName(a) + ', si ' + card.title + '! +10 ♥' :
              a === player ? 'Dua-duanya ngaku! 😂' : 'Lho, kok saling tunjuk? 😂'}</strong>
            <p>Kamu pilih {displayName(a)} · {displayName(partner)} pilih {displayName(b)}</p>
            <div className="wl-react">{reactions.map(emoji => <button key={emoji} disabled={busy}
              aria-pressed={reacts[player][index] === emoji} onClick={() => play('likely-react',{id,index,emoji})}>{emoji}</button>)}</div>
            {reacts[partner][index] && <small>Reaksi {displayName(partner)} {reacts[partner][index]}</small>}
          </div>}
      </>}
    </div>
    <div className="wl-controls">
      {index > 0 && <button className="game-secondary" onClick={() => go(index-1)}>‹ Kembali</button>}
      {index === total && paired > 0 && <button className="game-secondary" onClick={() => go(0)}>Lihat jawaban</button>}
      {a && <button className="game-primary" onClick={() => go(index+1)}>{index+1 === total ? done ? 'Lihat hasil' : 'Selesai' : 'Lanjut ›'}</button>}
    </div>
    {index < mine.length-1 && <button className="compat-back" onClick={() => go(mine.length)}>{done ? 'Ke hasil' : 'Ke progres terbaru'}</button>}
  </>;
}
