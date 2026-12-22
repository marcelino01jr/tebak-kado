import { displayName } from '../utils/displayName';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Gift, Heart, Lock, PackageOpen, Sparkles, Star, TreePine } from 'lucide-react';
import { christmasAudio } from '../audio/christmasMusic';
import type { GiftGameState, GiftPackage } from '../types/gift';
import { playGiftTurn, startGiftGame } from '../utils/giftApi';
import {
  DEMO_PACKAGE,
  WRONG_MESSAGES,
  SAVED_PACKAGE_CODE,
  decodePackage,
  formatRupiah,
  generateResiNo,
  giftHint,
  isGuessMatch,
} from '../utils/packageCodec';

interface GuessGiftGameProps {
  prefillCode?: string;
  onClearPrefill?: () => void;
  onWinCelebration: () => void;
}

interface ActiveSession {
  game: GiftGameState;
  localPackage: GiftPackage | null;
  isDemo: boolean;
  feedback: string;
  newlyOpenedIndex: number;
}

export const GuessGiftGame: React.FC<GuessGiftGameProps> = ({
  prefillCode,
  onClearPrefill,
  onWinCelebration,
}) => {
  const [codeInput, setCodeInput] = useState('');
  const [joinError, setJoinError] = useState('');
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [unwrapped, setUnwrapped] = useState(false);
  const [selectedClue, setSelectedClue] = useState(0);
  const [guessText, setGuessText] = useState('');
  const [shareCopied, setShareCopied] = useState(false);
  const [shareCopyStatus, setShareCopyStatus] = useState('');

  const guessInputRef = useRef<HTMLInputElement>(null);
  const shareInputRef = useRef<HTMLInputElement>(null);

  const [isOpening, setIsOpening] = useState(false);
  const [isPlayingTurn, setIsPlayingTurn] = useState(false);
  const openRequest = useRef<AbortController | null>(null);

  const startSession = useCallback((game: GiftGameState, localPackage: GiftPackage | null, isDemo: boolean) => {
    setJoinError('');
    setGuessText('');
    setUnwrapped(false);
    setSelectedClue(0);
    setShareCopied(false);
    setShareCopyStatus('');
    setSession({ game, localPackage, isDemo, feedback: '', newlyOpenedIndex: 0 });
  }, []);

  const startLocalSession = useCallback((pkg: GiftPackage, isDemo: boolean, seed: string) => {
    startSession({
      id: '',
      resiNo: generateResiNo(seed),
      sender: displayName(pkg.f),
      recipient: displayName(pkg.t),
      totalClues: pkg.c.length,
      clues: pkg.c.slice(0, 1),
      wrongCount: 0,
      done: false,
      won: false,
      result: null,
    }, pkg, isDemo);
  }, [startSession]);

  const openCode = useCallback(async (rawCode: string, preview: boolean) => {
    const code = rawCode.replace(/\s+/g, '');
    if (!code) {
      setJoinError('Tempel kode paketnya dulu ya.');
      return;
    }

    openRequest.current?.abort();
    const request = new AbortController();
    openRequest.current = request;
    setJoinError('');
    setIsOpening(true);
    try {
      if (SAVED_PACKAGE_CODE.test(code)) {
        const game = await startGiftGame(code, request.signal);
        if (request.signal.aborted) return;
        startSession(game, null, false);
      } else {
        const pkg = decodePackage(code);
        startLocalSession(pkg, false, code);
      }
      if (!preview) christmasAudio.playClueChime();
    } catch (error) {
      if (request.signal.aborted) return;
      setJoinError(SAVED_PACKAGE_CODE.test(code) && error instanceof Error
        ? error.message
        : 'Kodenya tidak terbaca. Pastikan tersalin utuh, mulai dari PAKET-.');
    } finally {
      if (!request.signal.aborted) setIsOpening(false);
    }
  }, [startLocalSession, startSession]);

  useEffect(() => {
    if (!prefillCode) return;
    setCodeInput(prefillCode);
    void openCode(prefillCode, true);
    onClearPrefill?.();
  }, [prefillCode, onClearPrefill, openCode]);

  const handleOpenDemo = () => {
    startLocalSession(DEMO_PACKAGE, true, 'demo-natal');
    christmasAudio.playClueChime();
  };

  const playTurn = async (guess: string) => {
    if (!session || session.game.done || isOpening || isPlayingTurn) return;

    const { game, localPackage } = session;
    const opening = openRequest.current;
    setIsPlayingTurn(true);
    try {
      let nextGame: GiftGameState;
      if (localPackage) {
        const won = isGuessMatch(guess, localPackage);
        const wrongCount = game.wrongCount + Number(!won);
        const { a, p, v, m, c } = localPackage;
        nextGame = {
          ...game,
          wrongCount,
          done: won,
          bonusHint: won ? null : giftHint(a, wrongCount, c.length),
          won,
          clues: won ? c : c.slice(0, wrongCount + 1),
          result: won ? { a, p, v, m } : null,
        };
      } else {
        nextGame = await playGiftTurn(game, guess);
      }
      if (opening !== openRequest.current) return;

      setSelectedClue(nextGame.clues.length - 1);
      const newClue = nextGame.clues.length > game.clues.length;
      const feedback = newClue
        ? WRONG_MESSAGES[(nextGame.wrongCount - 1) % WRONG_MESSAGES.length]
        : 'Semua petunjuk sudah terbuka. Kamu masih bisa menebak sepuasnya!';
      setSession({
        ...session,
        game: nextGame,
        feedback: nextGame.done ? '' : feedback,
        newlyOpenedIndex: nextGame.done ? -1 : nextGame.wrongCount,
      });
      if (nextGame.won) {
        christmasAudio.playClueChime();
      } else if (!nextGame.done) {
        christmasAudio.playClueChime();
        setGuessText('');
        requestAnimationFrame(() => guessInputRef.current?.focus());
      }
    } catch (error) {
      if (opening !== openRequest.current) return;
      setSession({
        ...session,
        feedback: error instanceof Error ? error.message : 'Tebakan gagal dikirim.',
        newlyOpenedIndex: -1,
      });
    } finally {
      setIsPlayingTurn(false);
    }
  };

  const handleGuessSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || isOpening || isPlayingTurn) return;
    if (!guessText.trim()) {
      setSession({ ...session, feedback: 'Ketik tebakanmu dulu ya.', newlyOpenedIndex: -1 });
      guessInputRef.current?.focus();
      return;
    }
    void playTurn(guessText);
  };

  const handleResetToJoin = () => {
    openRequest.current?.abort();
    openRequest.current = null;
    setIsOpening(false);
    setSession(null);
    setCodeInput('');
    setJoinError('');
    setGuessText('');
  };

  if (!session) {
    return (
      <div className="space-y-5">
        <div>
          <h2 className="font-display text-2xl font-semibold m-0" style={{ color: 'var(--ink)' }}>
            Buka kado dari dia
          </h2>
          <p className="text-sm mt-1 mb-0" style={{ color: 'var(--muted)' }}>
            Tempel kode dari pasanganmu. Tebak dengan benar untuk membuka kado dan surat Natalnya.
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="codeIn" className="text-sm font-bold">
            Kode paket
          </label>
          <textarea
            id="codeIn"
            rows={2}
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            placeholder="PAKET-..."
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--line)',
              color: 'var(--ink)',
            }}
            className="w-full rounded-xl border-[1.5px] p-3.5 text-sm font-mono-resi resize-y"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void openCode(codeInput, false)}
            disabled={isOpening}
            className="inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-base font-bold cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--on-accent)',
            }}
          >
            <PackageOpen className="w-4 h-4" />
            <span>{isOpening ? 'Membuka paket…' : 'Buka paket'}</span>
          </button>

          <button
            type="button"
            onClick={handleOpenDemo}
            disabled={isOpening}
            className="inline-flex items-center gap-2 rounded-full border-2 px-5 py-2 text-sm font-bold cursor-pointer whitespace-nowrap"
            style={{
              borderColor: 'var(--pine)',
              color: 'var(--pine)',
              backgroundColor: 'transparent',
            }}
          >
            <Sparkles className="w-4 h-4" />
            <span>Coba paket contoh dulu</span>
          </button>
        </div>

        {joinError && (
          <p className="text-sm font-semibold m-0" style={{ color: 'var(--warn)' }} role="alert">
            {joinError}
          </p>
        )}
      </div>
    );
  }

  const { game, isDemo, feedback, newlyOpenedIndex } = session;
  const { resiNo, sender, recipient, clues, totalClues, wrongCount, won, result } = game;
  const points = Math.max(1, totalClues - wrongCount);
  const attempts = wrongCount + 1;
  const rank = wrongCount === 0 ? 'Sehati sekali!' : wrongCount < totalClues ? 'Jago baca kode!' : 'Pantang menyerah!';
  const shareSummary = `Kado Natal dari ${sender} berhasil kutebak dalam ${attempts} tebakan. Skorku ${points}/${totalClues} hati. ♥`;

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareSummary);
      setShareCopied(true);
      setShareCopyStatus('Tersalin.');
      setTimeout(() => setShareCopied(false), 2500);
    } catch {
      shareInputRef.current?.focus();
      shareInputRef.current?.select();
      setShareCopyStatus('Belum bisa salin otomatis. Teks sudah terpilih, salin manual ya.');
    }
  };

  return (
    <div className="space-y-5">
      {joinError && (
        <p className="text-sm font-semibold m-0" style={{ color: 'var(--warn)' }} role="alert">
          {joinError}
        </p>
      )}
      {isDemo && (
        <p
          className="text-xs font-mono-resi px-3.5 py-2 rounded-lg border m-0"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--line)',
            color: 'var(--muted)',
          }}
        >
          Ini paket contoh edisi Natal. Barangnya hanya ilustrasi.
        </p>
      )}

      <div className="gift-ticket">
        <div><span>Dari</span><strong>{sender}</strong></div>
        <Heart size={19} fill="currentColor" aria-hidden="true" />
        <div><span>Untuk</span><strong>{recipient}</strong></div>
        <small>{resiNo}</small>
      </div>

      {!won ? (
        <div className="gift-round">
          <div className="round-stats">
            <strong>Tebakan ke-{attempts}</strong>
            <span aria-label={`${points} dari ${totalClues} poin`}>
              {Array.from({ length: totalClues }, (_, i) => (
                <Heart key={i} size={18} fill={i < points ? 'currentColor' : 'none'} />
              ))}
              {points} poin
            </span>
          </div>
          <div className="clue-board">
            <div className="clue-path" role="group" aria-label="Pilih petunjuk">
              {Array.from({ length: totalClues }, (_, i) => (
                <button
                  type="button"
                  key={i}
                  aria-label={`Petunjuk ${i + 1}`}
                  aria-pressed={selectedClue === i}
                  disabled={i >= clues.length}
                  onClick={() => setSelectedClue(i)}
                >
                  {i >= clues.length ? <Lock size={16} /> : i + 1}
                </button>
              ))}
            </div>
            <article key={selectedClue} className={selectedClue === newlyOpenedIndex ? 'animate-clue-pop' : ''} aria-live="polite">
              <small><TreePine size={16} /> Petunjuk {selectedClue + 1} dari {totalClues}</small>
              <p>{clues[selectedClue]}</p>
            </article>
          </div>
          {game.bonusHint && (
            <div className="bonus-hint" aria-live="polite">
              <strong><Star size={16} fill="currentColor" /> Bonus huruf</strong>
              <span>{game.bonusHint}</span>
            </div>
          )}
          <p className="round-rule">
            {clues.length < totalClues
              ? 'Salah tebak membuka satu petunjuk dan mengurangi satu poin.'
              : 'Poin terakhir tetap milikmu. Terus tebak sampai benar!'}
          </p>
          <form onSubmit={handleGuessSubmit} className="flex flex-wrap gap-2.5">
            <input
              ref={guessInputRef}
              readOnly={isOpening || isPlayingTurn}
              type="text"
              maxLength={60}
              autoComplete="off"
              value={guessText}
              onChange={(e) => setGuessText(e.target.value)}
              placeholder="Menurutmu barang apa?"
              aria-label="Tebakanmu"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--line)',
                color: 'var(--ink)',
              }}
              className="flex-1 min-w-[200px] rounded-xl border-[1.5px] px-4 py-2.5 text-base"
            />
            <button
              type="submit"
              disabled={isOpening || isPlayingTurn}
              className="rounded-full px-6 py-2.5 text-base font-bold cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--on-accent)',
              }}
            >
              {isPlayingTurn ? 'Mengirim…' : 'Tebak'}
            </button>
          </form>

          {feedback && (
            <p className="text-sm font-semibold m-0" style={{ color: 'var(--warn)' }} role="status">
              {feedback}
            </p>
          )}

        </div>
      ) : !unwrapped ? (
        <div className="gift-victory animate-clue-pop">
          <Star size={26} fill="currentColor" aria-hidden="true" />
          <h2 role="status">Benar! {rank}</h2>
          <p>{attempts} tebakan · {points} dari {totalClues} poin</p>
          <button type="button" onClick={() => {
            setUnwrapped(true);
            christmasAudio.playWinFanfare();
            onWinCelebration();
          }}>
            <Gift size={22} /> Buka kado &amp; surat
          </button>
        </div>
      ) : result && (
        <div className="gift-result space-y-4 animate-clue-pop">
          <div>
            <h2 className="font-display font-semibold">Selamat Natal, {recipient}!</h2>
            <p className="text-sm mt-2 mb-0" style={{ color: 'var(--muted)' }}>
              Kado pilihan {sender}
            </p>
            <p className="font-display text-2xl font-semibold mt-0.5 mb-0 break-words">
              {result.a}
            </p>
          </div>

          {(result.p > 0 || result.v) && (
            <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1.5 m-0 text-sm">
              {result.p > 0 && (
                <>
                  <dt
                    className="font-mono-resi text-xs uppercase tracking-wider pt-0.5"
                    style={{ color: 'var(--muted)' }}
                  >
                    Harga
                  </dt>
                  <dd className="m-0 font-semibold font-mono-resi">{formatRupiah(result.p)}</dd>
                </>
              )}
              {result.v && (
                <>
                  <dt
                    className="font-mono-resi text-xs uppercase tracking-wider pt-0.5"
                    style={{ color: 'var(--muted)' }}
                  >
                    Pilih
                  </dt>
                  <dd className="m-0 break-words">{result.v}</dd>
                </>
              )}
            </dl>
          )}

          {result.m && (
            <div
              className="love-letter rounded-xl border p-4"
              style={{
                borderColor: 'var(--line)',
              }}
            >
              <span
                className="flex items-center gap-2 text-xs font-bold"
                style={{ color: 'var(--accent)' }}
              >
                <Heart size={14} aria-hidden="true" /> Surat Natal dari {sender}
              </span>
              <p className="mt-2 mb-0 text-base break-words" style={{ color: 'var(--ink)' }}>
                {result.m}
              </p>
            </div>
          )}

          <div className="space-y-2 pt-1">
            <input
              ref={shareInputRef}
              type="text"
              readOnly
              value={shareSummary}
              aria-label="Hasil tebakan"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--line)',
                color: 'var(--ink)',
              }}
              className="w-full rounded-xl border-[1.5px] px-3.5 py-2 text-sm"
            />
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void handleCopyShare()}
                className="inline-flex items-center gap-2 rounded-full border-2 px-4 py-2 text-sm font-bold cursor-pointer whitespace-nowrap"
                style={{
                  borderColor: 'var(--pine)',
                  color: 'var(--pine)',
                  backgroundColor: 'transparent',
                }}
              >
                {shareCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{shareCopied ? 'Tersalin' : 'Salin skor untuk dia'}</span>
              </button>

              {shareCopyStatus && (
                <span className="font-mono-resi text-xs" style={{ color: 'var(--muted)' }} role="status">
                  {shareCopyStatus}
                </span>
              )}
            </div>
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={handleResetToJoin}
              className="text-sm font-medium underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer"
              style={{ color: 'var(--muted)' }}
            >
              Buka kode paket lain
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
