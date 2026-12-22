import { displayName } from '../utils/displayName';
import { saveDraft } from '../utils/drafts';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Award, Bell, Check, ChevronRight, Heart, Lock, Map, Sparkles, Star } from 'lucide-react';
import { levels, medals, tasks } from '../types/adventure';
import type { Adventure, Play } from '../types/adventure';
import { post } from '../utils/giftApi';
import { christmasAudio } from '../audio/christmasMusic';
import { AdventureSetup } from './AdventureSetup';
import { AdventureGames, Tree } from './AdventureGames';
import { AdventureFinale } from './AdventureFinale';
import { CreatePackageForm } from './CreatePackageForm';
import './adventure.css';
import { DrawMyLove, DrawingLink } from './DrawMyLove';
import { MostLikely, LikelyLink } from './MostLikely';
import { Compatibility, CompatibilityLink } from './Compatibility';

type Panel = 'play' | 'map' | 'archive' | 'compatibility' | 'likely' | 'draw';

function LoveMeter({ love }: { love: Adventure['love'] }) {
  const percent = love.total ? Math.round(100 * love.matches / love.total) : null;
  return <div className="love-meter">
    <p><strong><Heart size={16} fill="currentColor" /> Love Meter</strong>
      <b>{percent === null ? '♡' : percent + '%'}</b></p>
    <progress max={100} value={percent ?? 0} aria-label="Kecocokan jawaban" />
    <span>{love.total ? love.matches + ' dari ' + love.total + ' jawaban cocok' : 'Skor muncul setelah kuis pertama'}</span>
  </div>;
}

function Trail({ level }: { level: number }) {
  return <ol className="level-trail">
    {levels.map((title, i) => <li key={title} className={i < level ? 'completed' : i === level ? 'current' : ''}>
      <span>{i < level ? <Check size={15} /> : i === level ? <Star size={16} /> : <Lock size={13} />}</span>
      <div>{title}{i < level && <small>{medals[i]}</small>}</div>
    </li>)}
  </ol>;
}

export function AdventureBoard({ player, partner, celebrate, children }: {
  player: string; partner: string; celebrate: () => void; children: ReactNode;
}) {
  const [state, setState] = useState<Adventure>();
  const [panel, setPanel] = useState<Panel>('play');
  const [photo, setPhoto] = useState('');
  const [offline, setOffline] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const latest = useRef<Adventure | undefined>(undefined);
  const inFlight = useRef(false);
  const stage = useRef<HTMLElement>(null);
  const open = (target: Panel) => {
    setPanel(target);
    if (target !== 'play') setNotice('');
    setError('');
    requestAnimationFrame(() => stage.current?.scrollIntoView({ block: 'start' }));
  };

  const update = useCallback((next: Adventure) => {
    const prev = latest.current;
    if (prev && (next.version < prev.version || (next.version === prev.version && next.me.level === prev.me.level))) return;
    if (next.me.prepared && !prev?.me.prepared) saveDraft('prepare-' + player, null);
    if (next.me.sealed && !prev?.me.sealed) saveDraft('gift-' + player, null);
    latest.current = next;
    setState(next);
    if (!prev) return;
    if (next.me.completed > prev.me.completed) {
      try {
        localStorage.removeItem('adventure-replies-' + partner + '-' + prev.me.level);
        if (prev.me.level === 3) localStorage.removeItem('adventure-order-' + partner);
      } catch { /* Local drafts are optional. */ }
      celebrate();
      christmasAudio.playWinFanfare();
      setPanel('play');
      const summary = next.me.completed === 4
        ? next.compatibility.reduce((sum,r) => sum + (r.result?.matches ?? 0),0) + ' dari 9 jawaban cocok!'
        : next.me.completed === 5 ? next.likely[0].votes.Marcel.filter((v,i) => v === next.likely[0].votes.Mentari[i]).length + ' dari 15 pilihan kompak!'
        : next.me.completed === 6 ? 'Galeri lengkap! +' + next.drawings.reduce((sum,d) => sum + (d.score ?? 0),0) + ' poin per orang.'
        : '';
      setNotice(summary || next.feedback || 'Medali baru · ' + medals[next.me.completed - 1]);
      requestAnimationFrame(() => stage.current?.scrollIntoView({ block: 'start' }));
    } else if (next.drawings.at(-1)?.score && !prev.drawings.at(-1)?.score) {
      celebrate();
    } else if (next.feedback) setNotice(next.feedback);
    else if (next.other.completed > prev.other.completed) {
      setNotice(displayName(partner) + ' menyelesaikan ' + levels[next.other.completed - 1] + '!');
      christmasAudio.playClueChime();
    } else if (next.other.prepared && !prev.other.prepared) setNotice('Kenangan dari ' + displayName(partner) + ' sudah datang!');
    else if (next.other.sealed && !prev.other.sealed) setNotice(displayName(partner) + ' sudah menyegel kado.');
    else if (next.other.pending && !prev.other.pending) setNotice(displayName(partner) + ' meminta konfirmasi tantangan.');
  }, [player, partner, celebrate]);

  const refresh = useCallback(async (signal?: AbortSignal) => {
    if (inFlight.current) return;
    try {
      const next = await post<Adventure>('/api/adventure/status', {}, signal);
      if (!signal?.aborted && !inFlight.current) {
        setOffline('');
        update(next);
        if (!photo && next.me.completed >= 6) {
          const result = await post<{ photo: string }>('/api/adventure/photo', {}, signal);
          if (!signal?.aborted) setPhoto(result.photo);
        }
      }
    } catch (e) {
      if (!signal?.aborted) setOffline(e instanceof Error ? e.message : 'Gagal menyinkronkan progres.');
    }
  }, [photo, update]);

  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    const poll = async () => {
      if (document.visibilityState === 'visible') await refresh(controller.signal);
      if (controller.signal.aborted) return;
      const current = latest.current;
      if (current?.me.level === 10 && panel !== 'draw' && panel !== 'likely' && (panel !== 'compatibility' || current.compatibility.every(r => r.result))) return;
      timer = window.setTimeout(poll, current?.me.level === 9 ? 1500 : 2800);
    };
    void poll();
    const wake = () => {
      if (document.visibilityState === 'visible') void refresh(controller.signal);
    };
    document.addEventListener('visibilitychange', wake);
    return () => {
      controller.abort();
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [refresh, panel]);

  const play: Play = async (action, payload = {}) => {
    if (inFlight.current || !latest.current) return false;
    inFlight.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const next = await post<Adventure>('/api/adventure/' + action, { ...payload, revision: latest.current.revision });
      update(next);
      if (action === 'prepare' || action === 'seal') open('play');
      if (action === 'flip' || action === 'decorate') christmasAudio.playClueChime();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Coba lagi.');
      stage.current?.scrollIntoView({ block: 'start' });
      return false;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  if (!state) return <div className="journey-panel">
    <h2>Petualangan Natal</h2>
    {offline ? <><p role="alert">{offline}</p><button className="game-primary" onClick={() => void refresh()}>Coba lagi</button></>
      : <p role="status">Membuka peta…</p>}
  </div>;

  const { me, other } = state;
  const props = { state, partner, play, busy, photo };
  const level = me.level;
  const step = me.completed;
  const replayAllowed = step === levels.length;
  const current = step === 3 ? 'compatibility' : step === 4 ? 'likely' : step === 5 ? 'draw' : 'play';
  const screen = panel === 'play' ? current : panel;
  const gameProps = { player, partner, busy, play, replayAllowed,
    onClose: panel === 'play' ? undefined : () => open('play') };
  const title = !me.prepared ? 'Siapkan kenangan' : !me.sealed ? 'Siapkan kado' :
    level === 1 ? 'Seberapa kenal?' : levels[Math.min(step,levels.length-1)];
  const nav = [
    ['play', 'Main', Sparkles], ['map', 'Peta', Map],
  ] as const;
  return <div className="adventure">
    <section className="journey-banner">
      <div>
        <small><Heart size={14} fill="currentColor" /> Marcelino &amp; Mentari</small>
        <h1>Petualangan <em>Natal</em></h1>
        <div className="medal-count"><Award size={17} />{step} dari {levels.length} medali terkumpul</div>
      </div>
      <div className="journey-stats">
        <LoveMeter love={state.love} />
        {([[displayName(player), me], [displayName(partner), other]] as const).map(([name, person]) => {
          return <div key={name} className="player-stat">
            <p><strong>{name}</strong> <span>{person.points} ♥ · {Math.round(100 * person.completed / levels.length)}%</span></p>
            <progress max={levels.length} value={person.completed} aria-label={'Progres ' + name} />
          </div>;
        })}
      </div>
    </section>
    <div className="board-layout">
      <aside className="journey-panel map-aside">
        <h2>Peta Natal</h2>
        <Trail level={step} />
      </aside>
      <section className="journey-panel game-panel" ref={stage}>
        <nav aria-label="Petualangan">
          {nav.map(([id, label, Icon]) => <button key={id} aria-pressed={panel === id} onClick={() => open(id)}>
            <Icon size={17} /> {label}
          </button>)}
        </nav>
        {panel === 'play' && <div className="flow-header">
          <small className="eyebrow">{replayAllowed ? 'Selesai' : 'Tahap ' + (step+1) + ' dari ' + levels.length}</small>
          {current === 'play' && <h2>{title}</h2>}
          {step === 2 && <p>{!me.prepared ? '1 · Kenangan' : !me.sealed ? '2 · Kado' : '3 · Kuis pasangan'}</p>}
        </div>}
        {notice && <p className="notice" role="status"><Bell size={16} />{notice}</p>}
        {(error || offline) && <p role="alert" className="notice error">{error || offline}</p>}
        {other.pending && <div className="confirm-box">
          <strong>Konfirmasi tantangan {displayName(partner)}</strong>
          <ol>{other.spins.map(i => <li key={i}>{tasks[i]}</li>)}</ol>
          <button className="game-primary" disabled={busy} onClick={() => void play('confirm')}>Ya, ketiganya selesai</button>
        </div>}
        {screen === 'compatibility' && <Compatibility {...gameProps} progress={state.compatibility} />}
        {screen === 'likely' && <MostLikely {...gameProps} games={state.likely} />}
        {screen === 'draw' && <DrawMyLove {...gameProps} drawings={state.drawings} />}
        {panel === 'map' && <>
          <h2><Award size={23} /> {step} dari {levels.length} medali</h2>
          <p>Setiap tahap memberi 100 poin cinta. Jawaban benar dan tebakan cepat menambah bonus.</p>
          <p>Love Meter menghitung jawaban pertama kalian di kuis pengenalan dan foto.</p>
          <div className="compact-map"><Trail level={step} /></div>
          {level >= 7 && <Tree {...props} />}
          <button className="game-primary" onClick={() => open('play')}>Kembali ke {title} <ChevronRight size={17}/></button>
          {replayAllowed && <button className="game-secondary" onClick={() => open('archive')}>Buka kode paket lama</button>}
        </>}
        {panel === 'archive' && replayAllowed && children}
        <div hidden={panel !== 'play' || current !== 'play'}>
          {current === 'play' && <div className="stage-content" key={level}>
            {!me.prepared ? <AdventureSetup player={player} partner={partner} play={play} busy={busy} />
              : !me.sealed ? <div className="workshop-panel">
                <CreatePackageForm from={player} to={partner} onSeal={gift => play('seal', { gift })} />
              </div>
              : !other.prepared ? <p role="status">Kenangan dan kadomu sudah tersimpan. Kuis muncul otomatis saat {displayName(partner)} mengirim kenangan.</p>
              : level >= 9 ? <AdventureFinale state={state} player={player} partner={partner} photo={photo} />
              : <AdventureGames key={level} {...props} />}
          </div>}
        </div>
        {(panel === 'map' || (panel === 'play' && replayAllowed)) && step >= 4 && <>
          <h3>{replayAllowed ? 'Kenangan & main lagi' : 'Hasil kalian'}</h3>
          <div className="couple-extras">
            <CompatibilityLink progress={state.compatibility} onOpen={() => open('compatibility')} />
            {step >= 5 && <LikelyLink game={state.likely[0]} player={player} onOpen={() => open('likely')} />}
            {step >= 6 && <DrawingLink drawings={state.drawings} player={player} onOpen={() => open('draw')} />}
          </div>
        </>}
      </section>
    </div>
  </div>;
}
