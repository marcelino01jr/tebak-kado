import { readDraft, saveDraft } from './utils/drafts';
import { useCallback, useEffect, useState } from 'react';
import {
  Heart, Moon, Music2, Snowflake, Sun,
} from 'lucide-react';
import { AdventureBoard } from './components/AdventureBoard';
import { GuessGiftGame } from './components/GuessGiftGame';
import { MusicPlayer } from './components/MusicPlayer';
import { SnowfallAndBurst } from './components/SnowfallAndBurst';
import type { BurstParticle } from './components/SnowfallAndBurst';
import type { TrackId } from './types/gift';

export default function App({ player, partner, onQuiz }: { player: string; partner: string; onQuiz: () => void }) {
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [trackId, setTrackId] = useState<TrackId>('silent-night');

  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return readDraft('night', window.matchMedia('(prefers-color-scheme: dark)').matches);
  });

  const [snowEnabled, setSnowEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return readDraft('snow', !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  });

  const [burstParticles, setBurstParticles] = useState<BurstParticle[]>([]);


  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveDraft('night', isDark);
  }, [isDark]);
  useEffect(() => { saveDraft('snow', snowEnabled); }, [snowEnabled]);

  const triggerWinBurst = useCallback(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const symbols = ['♥', '❄', '★', '♥', '❄'];
    const colors = ['var(--accent)', 'var(--pine)', 'var(--gold)', 'var(--accent)', 'var(--pine)'];
    const batchId = Date.now();

    const particles: BurstParticle[] = Array.from({ length: 24 }, (_, i) => ({
      id: batchId + i,
      left: `${Math.random() * 96 + 2}%`,
      delay: `${(Math.random() * 0.65).toFixed(2)}s`,
      size: `${Math.round(15 + Math.random() * 18)}px`,
      drift: `${Math.round(Math.random() * 110 - 55)}px`,
      spin: `${Math.round(Math.random() * 180 - 90)}deg`,
      symbol: symbols[i % symbols.length],
      color: colors[i % colors.length],
    }));

    setBurstParticles((prev) => [...prev, ...particles]);
    window.setTimeout(() => {
      setBurstParticles((prev) => prev.filter((p) => p.id < batchId || p.id >= batchId + 24));
    }, 3600);
  }, []);

  return (
    <div className="site-shell">
      <SnowfallAndBurst snowEnabled={snowEnabled} burstParticles={burstParticles} />

      <header className="site-header page-width">
        <a className="site-brand" href="#" aria-label="Tebak Kado LDR, beranda">
          <span className="brand-mark"><Heart size={20} strokeWidth={1.7} aria-hidden="true" /></span>
          <span className="brand-title">Tebak Kado <em>LDR</em></span>
        </a>
        <div className="site-tools">
          <button type="button" className="utility-button quiz-link" onClick={onQuiz}>Kuis kita</button>
          <a className="utility-button" href="#musik-natal" aria-label="Ke pemutar musik Natal" title="Ke pemutar musik Natal">
            <Music2 size={17} aria-hidden="true" />
            <span>Musik</span>
          </a>
          <button
            type="button"
            className="utility-button"
            onClick={() => setSnowEnabled(enabled => !enabled)}
            aria-pressed={snowEnabled}
            aria-label="Efek salju"
            title="Efek salju"
          >
            <Snowflake size={17} aria-hidden="true" />
            <span>Salju</span>
          </button>
          <button
            type="button"
            className="utility-button"
            onClick={() => setIsDark(dark => !dark)}
            aria-pressed={isDark}
            aria-label="Mode malam"
            title="Mode malam"
          >
            {isDark ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
            <span>Mode malam</span>
          </button>
        </div>
      </header>

      <main className="page-width">
        <AdventureBoard player={player} partner={partner} celebrate={triggerWinBurst}>
          <GuessGiftGame onWinCelebration={triggerWinBurst} />
        </AdventureBoard>
        <section id="musik-natal" className="music-card" aria-labelledby="music-title">
          <h2 id="music-title"><Music2 size={17} aria-hidden="true" /> Musik Natal</h2>
          <MusicPlayer
            isPlaying={isPlaying}
            setIsPlaying={setIsPlaying}
            trackId={trackId}
            setTrackId={setTrackId}
          />
        </section>
      </main>

      <footer className="site-footer page-width">
        <Heart size={15} aria-hidden="true" /> Tebak Kado LDR · Selamat Natal
      </footer>
    </div>
  );
}
