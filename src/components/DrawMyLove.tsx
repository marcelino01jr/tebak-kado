import { useRef, useState, type PointerEvent } from 'react';
import { ArrowLeft, ChevronRight, Paintbrush, Send, Trash2, Undo2 } from 'lucide-react';
import type { Play } from '../types/adventure';
import { brushes, drawingRounds, maxLines, maxPoints, palette, paperHeight, paperWidth,
  type Drawing, type Stroke } from '../types/drawing';
import { displayName } from '../utils/displayName';
import { useDraft, saveDraft } from '../utils/drafts';
import './draw.css';

const colors = ['Biru malam', 'Merah beri', 'Hijau pinus', 'Jingga', 'Biru langit', 'Ungu'];
const viewBox = '0 0 ' + paperWidth + ' ' + paperHeight;
type Props = { drawings: Drawing[]; player: string; partner: string; busy: boolean; play: Play; onClose?: () => void; replayAllowed?:boolean };

export function DrawingLink({drawings, player, onOpen}: Pick<Props,'drawings'|'player'> & {onOpen:()=>void}) {
  const last = drawings.at(-1);
  const mine = last?.artist === player;
  const label = !last ? 'Kamu gambar, dia tebak. Lalu tukar peran!' :
    last.score ? (drawings.length === drawingRounds ? 'Lihat galeri kalian' : 'Tebakan benar! Buka ronde berikutnya') :
    last.lines ? (mine ? 'Menunggu tebakan' : 'Ada gambar untukmu!') :
    mine ? 'Lanjut menggambar' : displayName(last.artist) + ' sedang menggambar';
  return <button className="compat-link draw-link" onClick={onOpen}>
    <span className="compat-icon"><Paintbrush /></span>
    <span><strong>Draw My Love</strong><small>{label}</small></span><ChevronRight />
  </button>;
}

function Ink({lines}: {lines: Stroke[]}) {
  return <>{lines.map(([color, width, ...points], i) =>
    points.length === 2 ? <circle key={i} cx={points[0]} cy={points[1]} r={width/2} fill={palette[color]} /> :
    <polyline key={i} points={points.join(' ')} stroke={palette[color]} strokeWidth={width}
      strokeLinecap="round" strokeLinejoin="round" fill="none" />)}</>;
}

function Picture({drawing}: {drawing: Drawing}) {
  return <svg className="draw-paper" viewBox={viewBox} role="img" aria-label={'Gambar dari ' + displayName(drawing.artist)}>
    <Ink lines={drawing.lines ?? []} />
  </svg>;
}

function Sketch({drawing, play, busy}: Pick<Props,'play'|'busy'> & {drawing: Drawing}) {
  const key = 'sketch-' + drawing.id;
  const [{lines}, patch, status] = useDraft(key, {lines: [] as Stroke[]});
  const [color, setColor] = useState(0);
  const [width, setWidth] = useState(brushes[1]);
  const active = useRef<{pointer:number; stroke:Stroke} | null>(null);
  const [preview, setPreview] = useState<Stroke>();
  const [backup, setBackup] = useState<Stroke[]>([]);
  const count = lines.reduce((n,line) => n + line.length/2 - 1, 0);
  const full = count >= maxPoints || lines.length >= maxLines;
  function move(e:PointerEvent<SVGSVGElement>) {
    const current = active.current;
    if (!current || current.pointer !== e.pointerId) return;
    const line = current.stroke;
    if (count + line.length/2 - 1 >= maxPoints) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(paperWidth, Math.max(0, Math.round((e.clientX-rect.left)*paperWidth/rect.width)));
    const y = Math.min(paperHeight, Math.max(0, Math.round((e.clientY-rect.top)*paperHeight/rect.height)));
    if (line.length > 2 && Math.hypot(x-line.at(-2)!, y-line.at(-1)!) < 3) return;
    line.push(x,y);
    setPreview([...line]);
  }
  function finish(e:PointerEvent<SVGSVGElement>) {
    if (active.current?.pointer !== e.pointerId) return;
    patch({lines: [...lines, active.current.stroke]});
    active.current = null;
    setBackup([]);
    setPreview(undefined);
  }
  return <>
    <div className="draw-tools">
      <div>{palette.map((hex,i) => <button key={hex} aria-label={colors[i]} title={colors[i]}
        aria-pressed={color===i} onClick={() => setColor(i)}><i style={{background:hex}} /></button>)}</div>
      <div>{brushes.map(size => <button key={size} aria-label={'Kuas ' + size} aria-pressed={width===size}
        onClick={() => setWidth(size)}><i style={{width:size,height:size}} /></button>)}</div>
    </div>
    <svg className="draw-paper draw-edit" aria-label="Kanvas gambar" viewBox={viewBox}
      onPointerDown={e => {
        if (active.current || busy || full || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        active.current = {pointer:e.pointerId, stroke:[color,width]};
        move(e);
      }} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}>
      <Ink lines={lines} />{preview && <Ink lines={[preview]} />}
    </svg>
    <div className="draw-tools">
      <button disabled={busy || !!preview || (!lines.length && !backup.length)}
        onClick={() => { patch({lines:backup.length ? backup : lines.slice(0,-1)}); setBackup([]); }}>
        <Undo2 size={17}/> {backup.length ? 'Pulihkan' : 'Urungkan'}</button>
      <button disabled={busy || !!preview || !lines.length} onClick={() => { setBackup(lines); patch({lines:[]}); }}>
        <Trash2 size={17}/> Bersihkan</button>
    </div>
    <small role="status">{full ? 'Kanvas penuh. Urungkan satu goresan atau kirim gambarmu.' : status}</small>
    <button className="game-primary" disabled={busy || !!preview || !lines.length} onClick={async () => {
      if (await play('draw-send',{id:drawing.id,lines})) saveDraft(key,null);
    }}><Send size={17}/> Kirim gambar</button>
  </>;
}

export function DrawMyLove({drawings,player,partner,play,busy,onClose,replayAllowed}:Props) {
  const last = drawings.at(-1);
  const mine = last?.artist === player;
  const name = displayName(partner);
  const finished = !!last?.score && drawings.length === drawingRounds;
  const points = drawings.reduce((sum,d) => sum + (d.score ?? 0),0);
  return <div className="draw">
    {onClose && <button className="compat-back" onClick={onClose}><ArrowLeft size={17}/> Kembali ke Main</button>}
    <div className="draw-card">
      <div className="draw-title"><span>✦ Draw My Love</span><b>♥ {points} poin</b></div>
      {!last ? <>
        <svg className="draw-art" viewBox="0 0 260 130" fill="none" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M70 106L31 106 50 79H39L56 54H47L71 18 94 55H86L102 80H91L110 106Z M69 107v10" stroke="#238064"/>
          <path d="M159 109C48 54 139 4 160 54C195 1 262 58 159 109Z" stroke="#c74463" fill="#ffc5ce"/>
          <path d="M133 62q1-10 9-9M215 12v20m-10-10h20M19 40v12m-6-6h12" stroke="#e9ad44"/>
        </svg>
        <h2>Gambar dulu, ketawa nanti</h2>
        <p>Kamu dapat kata rahasia. Gambar tanpa tulisan, lalu biarkan {name} menebak. Tukar peran setiap ronde.</p>
        <button className="game-primary" disabled={busy} onClick={() => play('draw-start')}><Paintbrush size={18}/> Aku gambar dulu</button>
        <small>6 ronde · 3 gambar per orang · Bisa main bergantian kapan saja</small>
      </> : <>
        <small>Ronde {drawings.length} dari {drawingRounds}</small>
        {last.score ? <>
          <h2>{finished ? 'Galeri cinta kalian' : 'Benar! ' + last.answer + ' ♥'}</h2>
          <p role="status">{last.misses.length ? 'Akhirnya ketebak!' : 'Sekali tebak langsung pas!'} +{last.score} poin untuk masing-masing.</p>
          {!finished && <Picture drawing={last} />}
          {finished && !replayAllowed ? null : mine ? <p>Giliran {name} memulai {finished ? 'permainan baru' : 'ronde berikutnya'}.</p> :
            <button className="game-primary" disabled={busy} onClick={() => play('draw-start',{id:last.id})}>
              {finished ? 'Main lagi' : 'Sekarang aku gambar'}</button>}
          {finished && replayAllowed && <small>Permainan baru akan mengganti galeri ini.</small>}
        </> : !last.lines ? mine ? <>
          <h2>Gambar {last.answer}</h2>
          <small>Rahasia kita saja. Jangan tulis jawabannya, ya!</small>
          <Sketch key={last.id} drawing={last} play={play} busy={busy}/>
        </> : <>
          <h2>{name} lagi menggambar 🎨</h2>
          <p>Boleh kembali nanti. Gambarnya muncul di sini begitu dikirim.</p>
        </> : <>
          <h2>{mine ? 'Terkirim ke ' + name + ' 💌' : 'Ini gambar apa?'}</h2>
          <Picture drawing={last} />
          {mine ? <p>Menunggu {name} menebak {last.answer}. Kamu boleh kembali nanti.</p> :
            <>
              <div className="draw-options">{last.options?.map(guess => <button key={guess} className="game-secondary"
                disabled={busy || last.misses.includes(guess)} onClick={() => play('draw-guess',{id:last.id,guess})}>{guess}</button>)}</div>
              <p role="status">{['Pilih satu jawaban. Benar sekali tebak dapat 30 poin!', 'Belum pas, coba lagi! Masih ada 20 poin.', 'Tinggal dua pilihan. Yuk, kejar 10 poin!', 'Satu lagi! Ketuk untuk ambil 5 poin.'][last.misses.length]}</p>
            </>}
        </>}
      </>}
    </div>
    {drawings.some(d => d.score) && <div className="draw-gallery">
      {drawings.filter(d => d.score).map(d => <figure key={d.id}><Picture drawing={d}/>
        <figcaption><b>{d.answer}</b><br/>{displayName(d.artist)} · +{d.score} ♥</figcaption></figure>)}
    </div>}
  </div>;
}
