import { displayName } from '../utils/displayName';
import { readDraft, saveDraft } from '../utils/drafts';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Award, Bell, Check, ChevronRight, Camera, Gift, Heart, Lock, Mail, Map, Sparkles, Star } from 'lucide-react';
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

type Panel = 'play' | 'prepare' | 'gift' | 'map' | 'archive' | 'compatibility' | 'likely' | 'draw';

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
  const [panel, setPanel] = useState<Panel>(() => readDraft<Panel>('panel-' + player, 'play'));
  const [photo, setPhoto] = useState('');
  const [offline, setOffline] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const latest = useRef<Adventure | undefined>(undefined);
  const inFlight = useRef(false);
  const stage = useRef<HTMLElement>(null);
  const open = (target: Panel) => {
    saveDraft('panel-' + player, target === 'prepare' || target === 'gift' || target === 'compatibility' || target === 'likely' || target === 'draw' ? target : null);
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
    if (next.drawings.at(-1)?.score && !prev.drawings.at(-1)?.score) celebrate();
    if (next.likely[0]?.finishedAt && !prev.likely[0]?.finishedAt) celebrate();
    const revealed = next.compatibility.findIndex((r, i) => r.result && !prev.compatibility[i].result);
    if (revealed >= 0 && next.me.level === prev.me.level) {
      setNotice('Hasil Love Compatibility ronde ' + (revealed + 1) + ' sudah terbuka!');
      christmasAudio.playClueChime();
      if (next.compatibility.every(r => r.result)) celebrate();
    } else if (next.me.level > prev.me.level) {
      saveDraft('panel-' + player, null);
      try {
        localStorage.removeItem('adventure-replies-' + partner + '-' + prev.me.level);
        if (prev.me.level === 3) localStorage.removeItem('adventure-order-' + partner);
      } catch { /* Local drafts are optional. */ }
      celebrate();
      christmasAudio.playWinFanfare();
      setPanel('play');
      setNotice(next.feedback || 'Medali baru · ' + medals[next.me.level - 1]);
      requestAnimationFrame(() => stage.current?.scrollIntoView({ block: 'start' }));
    } else if (next.feedback) setNotice(next.feedback);
    else if (next.other.level > prev.other.level) {
      setNotice(displayName(partner) + ' menyelesaikan ' + levels[next.other.level - 1] + '!');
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
        if (!photo && next.me.level >= 2) {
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
  const nav = [
    ['play', 'Main', Sparkles], ['prepare', 'Kenangan', Mail], ['gift', 'Kado', Gift], ['map', 'Peta', Map],
  ] as const;
  return <div className="adventure">
    <section className="journey-banner">
      <div>
        <small><Heart size={14} fill="currentColor" /> Marcelino &amp; Mentari</small>
        <h1>Petualangan <em>Natal</em></h1>
        <div className="medal-count"><Award size={17} />{level} dari 10 medali terkumpul</div>
      </div>
      <div className="journey-stats">
        <LoveMeter love={state.love} />
        {([[displayName(player), me], [displayName(partner), other]] as const).map(([name, person]) => {
          return <div key={name} className="player-stat">
            <p><strong>{name}</strong> <span>{person.points} ♥ · {person.level * 10}%</span></p>
            <progress max={10} value={person.level} aria-label={'Progres ' + name} />
          </div>;
        })}
      </div>
    </section>
    <div className="board-layout">
      <aside className="journey-panel map-aside">
        <h2>Peta Natal</h2>
        <Trail level={level} />
      </aside>
      <section className="journey-panel game-panel" ref={stage}>
        <nav aria-label="Petualangan">
          {nav.map(([id, label, Icon]) => <button key={id} aria-pressed={panel === id} onClick={() => open(id)}>
            <Icon size={17} /> {label}
          </button>)}
        </nav>
        {panel === 'play' && <div className="couple-extras">
          <CompatibilityLink progress={state.compatibility} onOpen={() => open('compatibility')} />
          <LikelyLink game={state.likely[0]} player={player} onOpen={() => open('likely')} />
          <DrawingLink drawings={state.drawings} player={player} onOpen={() => open('draw')} />
        </div>}
        {panel === 'draw' && <DrawMyLove drawings={state.drawings} player={player} partner={partner}
          play={play} busy={busy} onClose={() => open('play')} />}
        {panel === 'likely' && <MostLikely games={state.likely} player={player} partner={partner}
          busy={busy} play={play} onClose={() => open('play')} />}
        {notice && <p className="notice" role="status"><Bell size={16} />{notice}</p>}
        {(error || offline) && <p role="alert" className="notice error">{error || offline}</p>}
        {other.pending && <div className="confirm-box">
          <strong>Konfirmasi tantangan {displayName(partner)}</strong>
          <ol>{other.spins.map(i => <li key={i}>{tasks[i]}</li>)}</ol>
          <button className="game-primary" disabled={busy} onClick={() => void play('confirm')}>Ya, ketiganya selesai</button>
        </div>}
        {panel === 'compatibility' && <Compatibility player={player} partner={partner} progress={state.compatibility}
          busy={busy} play={play} onClose={() => open('play')} />}
        <div hidden={panel !== 'prepare'}>
          {me.prepared ? <p>Foto dan pertanyaanmu sudah terkirim ke {displayName(partner)}.</p> :
            <AdventureSetup player={player} partner={partner} play={play} busy={busy} />}
        </div>
        <div hidden={panel !== 'gift'} className="workshop-panel">
          {me.sealed ? <p>Kado untuk {displayName(partner)} sudah disegel. Petunjuknya muncul otomatis di tahap tebak kado.</p> :
            <CreatePackageForm from={player} to={partner} onSeal={gift => play('seal', { gift })} />}
        </div>
        {panel === 'map' && <>
          <h2><Award size={23} /> {level} dari 10 medali</h2>
          <p>Setiap tahap memberi 100 poin cinta. Jawaban benar dan tebakan cepat menambah bonus.</p>
          <p>Love Meter menghitung jawaban pertama kalian yang cocok dengan kunci pasangan di kuis pengenalan dan foto. Mengulang kuis tetap bisa membuka tahap berikutnya.</p>
          <div className="compact-map"><Trail level={level} /></div>
          {level >= 7 && <Tree {...props} />}
          {level === 10 && <button className="game-secondary" onClick={() => open('archive')}>Buka kode paket lama</button>}
        </>}
        {panel === 'archive' && level === 10 && children}
        <div hidden={panel !== 'play'}>
          <div className="stage-content" key={level}>
            <small className="eyebrow">Tahap {Math.min(level + 1, 10)} dari 10</small>
            <h2>{levels[Math.min(level, 9)]}</h2>
            {!me.prepared ? <>
              <div className="memory-invite">
                <div className="postcard" aria-hidden="true"><Camera size={27} /><Heart size={18} fill="currentColor" /></div>
                <div><strong>Kenangan untuk {displayName(partner)}</strong>
                <p>Pilih jawabanmu, tambahkan satu foto, lalu selipkan pesan untuknya.</p></div>
              </div>
              <button className="game-primary" onClick={() => open('prepare')}>Siapkan kenangan <ChevronRight size={16} /></button>
            </> : !other.prepared ? <p>Menunggu kenangan dari {displayName(partner)}. Sambil menunggu, kamu bisa menyiapkan kado.</p>
              : level >= 9 ? <AdventureFinale state={state} player={player} partner={partner} photo={photo} />
              : level === 8 && !me.sealed ? <p>Segel kadomu dulu untuk mulai menebak kado dari {displayName(partner)}.</p>
              : <AdventureGames key={level} {...props} />}
            {!me.sealed && me.prepared && <button className="game-secondary" onClick={() => open('gift')}>
              <Gift size={17} /> Siapkan kado untuk {displayName(partner)}
            </button>}
          </div>
        </div>
      </section>
    </div>
  </div>;
}
