import { displayName } from '../utils/displayName';
import { readDraft, saveDraft } from '../utils/drafts';
import { RoundEditor, draftRound, packRound } from './Choices';
import { validRound } from '../utils/choices';
import { AnswerChoices } from './Choices';
import { splitQuestion } from '../utils/choices';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Eye, EyeOff, Gift, Heart, Moon, Sun, LockKeyhole, Mail, Snowflake, Star } from 'lucide-react';
import App from '../App';
import { christmasAudio } from '../audio/christmasMusic';
import { post } from '../utils/giftApi';
import './CoupleGate.css';

function SecretAnswer({ confirm = false, busy }: {
  confirm?: boolean; busy: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const name = confirm ? 'confirm' : 'answer';
  const label = confirm ? 'Ulangi jawaban rahasia' : 'Jawaban rahasia';
  const action = (visible ? 'Sembunyikan' : 'Tampilkan') + (confirm ? ' konfirmasi jawaban' : ' jawaban rahasia');
  useEffect(() => {
    if (busy) setVisible(false);
  }, [busy]);
  return <div>
    <label htmlFor={name}>{label}</label>
    <div className="secret-answer">
      <input id={name} name={name} type={visible ? 'text' : 'password'} required
        maxLength={120} autoComplete="off" autoCapitalize="none"
        spellCheck={false} autoCorrect="off"
        placeholder={confirm ? 'Ketik sekali lagi' : 'Ketik jawabanmu'} />
      <button type="button" aria-controls={name} aria-label={action} title={action} disabled={busy}
        onMouseDown={event => event.preventDefault()} onClick={() => setVisible(value => !value)}>
        {visible ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
      </button>
    </div>
  </div>;
}

interface Challenge {
  challenge: true;
  setup: boolean;
  prompt: string | null;
}

interface QuizState {
  token: string;
  player: string;
  partner: string;
  own: { question: string; answer: string }[] | null;
  questions: string[] | null;
  revision: string | null;
  unlocked: boolean;
  score: number | null;
}

const slots = [0, 1, 2];

function QuizRound({ questions, partner, busy, onCheck }: {
  questions: string[];
  partner: string;
  busy: boolean;
  onCheck: (answers: string[]) => void;
}) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState(['', '', '']);
  const move = setStep;
  return (
    <form onSubmit={event => {
      event.preventDefault();
      if (busy) return;
      if (step < 2 || answers.includes('')) {
        christmasAudio.playClueChime();
        move(step < 2 ? step + 1 : answers.indexOf(''));
      } else {
        onCheck(answers.map(answer => answer.trim()));
      }
    }}>
      <div className="quiz-track" aria-label="Pilih pertanyaan" role="group">
        {slots.map(i => (
          <button key={i} type="button" aria-label={`Pertanyaan ${i + 1}`}
            aria-current={step === i ? 'step' : undefined}
            disabled={busy} onClick={() => move(i)}>
            <Heart size={17} fill={answers[i].trim() ? 'currentColor' : 'none'} /> {i + 1}
          </button>
        ))}
      </div>
      <div key={step} className="question-card animate-clue-pop">
        <small>Pertanyaan {step + 1} dari 3 · {displayName(partner)}</small>
        <h2 id="question-text">{splitQuestion(questions[step]).title}</h2>
      </div>
      <AnswerChoices key={'options' + step} text={questions[step]} busy={busy} answer={answers[step]}
        choose={v => setAnswers(answers.map((a, i) => i === step ? v : a))} />
      <p>Jawab 2 dari 3 dengan benar untuk membuka peta Natal.</p>
      <button className="couple-primary" disabled={busy}>
        {busy ? 'Memeriksa…' : step < 2 ? 'Lanjut' : 'Periksa jawaban'} <ArrowRight size={17} />
      </button>
    </form>
  );
}

export function CoupleGate() {
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const credentials = useRef({ player: '', code: '' });
  const [restoring, setRestoring] = useState(() => Boolean(sessionStorage.getItem('giftSession')));
  const [state, setState] = useState<QuizState | null>(null);
  const [page, setPage] = useState<'quiz' | 'edit' | 'gift'>('quiz');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [saved, setSaved] = useState(true);
  const [round, setRound] = useState(() => draftRound());
  const pending = useRef(false);
  const background = useRef<AbortController | null>(null);

  async function request(action: string, body = {}, silent = false) {
    if (pending.current) return;
    background.current?.abort();
    const controller = new AbortController();
    if (silent) {
      background.current = controller;
    } else {
      pending.current = true;
      setBusy(true);
      setMessage('');
    }
    try {
      const next = await post<QuizState | Challenge>('/api/couple/' + action, body, controller.signal);
      if (controller.signal.aborted) return;
      if (action === 'logout') return;
      if ('challenge' in next) {
        setChallenge(next);
        return;
      }
      credentials.current = { player: '', code: '' };
      setChallenge(null);
      sessionStorage.setItem('giftSession', next.token);
      setState(previous => silent && previous?.revision === next.revision && previous?.unlocked === next.unlocked
        ? { ...next, score: previous.score }
        : next);
      if (action === 'publish') {
        saveDraft('opening-' + next.player, null);
        saveDraft('editing-' + next.player, null);
        setMessage('Kuis sudah terkirim ke ' + displayName(next.partner) + '.');
        setPage('quiz');
      } else if (action === 'answer') {
        setMessage(next.unlocked ? '' : next.score + ' dari 3 benar. Coba lagi, ya!');
        if (next.unlocked) {
          christmasAudio.playWinFanfare();
          setPage('quiz');
        }
      } else if (!silent) {
        if (!next.own || readDraft('editing-' + next.player, false)) {
          setRound(readDraft('opening-' + next.player, draftRound(next.own)));
          setPage('edit');
        } else setPage(next.unlocked ? 'gift' : 'quiz');
      }
    } catch (error) {
      if (!silent) setMessage(error instanceof Error ? error.message : 'Coba lagi sebentar.');
    } finally {
      setRestoring(false);
      if (action === 'logout') {
        sessionStorage.removeItem('giftSession');
        setState(null);
        setPage('quiz');
      }
      if (!silent) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  useEffect(() => {
    const reset = () => {
      sessionStorage.removeItem('giftSession');
      setState(null);
      setPage('quiz');
      void christmasAudio.pause();
    };
    window.addEventListener('gift-access-changed', reset);
    if (sessionStorage.getItem('giftSession')) void request('status');
    return () => window.removeEventListener('gift-access-changed', reset);
  }, []);

  useEffect(() => {
    if (!state || page === 'edit') return;
    const refresh = () => {
      if (document.visibilityState === 'visible') void request('status', {}, true);
    };
    const timer = window.setInterval(refresh, 15000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      background.current?.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [state?.token, page]);

  const showGift = state?.unlocked && state.own && page === 'gift';
  useEffect(() => {
    if (!showGift) void christmasAudio.pause();
    window.scrollTo(0, 0);
  }, [showGift, page, challenge]);

  if (restoring) return <main className="couple-page">
    <p className="restoring" role="status"><Snowflake size={20} /> Memuat…</p>
  </main>;

  if (state && showGift) {
    return <App player={state.player} partner={state.partner} onQuiz={() => {
      setMessage('');
      setPage('quiz');
    }} />;
  }

  return (
    <main className="couple-page">
      <section className={state ? "couple-card quiz-shell" : "couple-card login-card" + (challenge ? " secure-step" : "")}>
        <header>
          <p><Heart size={15} fill="currentColor" /> Marcelino &amp; Mentari</p>
          <h1>{state ? 'Kuis kita' : <>Kado <em>Natal</em></>}</h1>
          {!state && <div className="login-progress" aria-label={challenge ? 'Langkah 2 dari 2' : 'Langkah 1 dari 2'}>
            <i /><i className={challenge ? 'active' : ''} />
          </div>}
        </header>
        <div className="couple-body">
          {!state && challenge ? (
            <form key="private" onSubmit={event => {
              event.preventDefault();
              const fields = new FormData(event.currentTarget);
              const answer = String(fields.get('answer') ?? '');
              if (!answer.trim()) {
                setMessage('Isi jawaban rahasiamu terlebih dahulu.');
                return;
              }
              if (challenge.setup && answer !== fields.get('confirm')) {
                setMessage('Kedua jawaban belum sama.');
                return;
              }
              void request('login', { ...credentials.current, mode: challenge.setup ? 'setup' : 'verify',
                prompt: fields.get('prompt'), answer });
            }}>
              <div className="login-heading"><LockKeyhole size={22} />
                <h2>{challenge.setup ? 'Kunci akunmu' : 'Pertanyaan pribadi'}</h2>
              </div>
              {challenge.setup ? <>
                <p>{displayName(credentials.current.player)}, buat satu pertanyaan yang hanya kamu tahu jawabannya. Ini terpisah dari kuis pasangan.</p>
                <label>Pertanyaan pribadi
                  <input name="prompt" required minLength={6} maxLength={160} autoComplete="off"
                    placeholder="Tulis pertanyaanmu sendiri" />
                </label>
              </> : <p className="question-card">{challenge.prompt}</p>}
              <SecretAnswer busy={busy} />
              {challenge.setup && <SecretAnswer confirm busy={busy} />}
              <button className="couple-primary" disabled={busy}><LockKeyhole size={16} />
                {challenge.setup ? 'Simpan dan masuk' : 'Masuk ke kuis'}</button>
              <button type="button" disabled={busy} onClick={() => {
                credentials.current = { player: '', code: '' };
                setChallenge(null);
                setMessage('');
              }}>Ganti pemain</button>
            </form>
          ) : !state ? (
            <form key="birthday" onSubmit={event => {
              event.preventDefault();
              const fields = new FormData(event.currentTarget);
              credentials.current = { player: String(fields.get('player')), code: String(fields.get('code')).trim() };
              void request('login', credentials.current);
            }}>
              <div className="login-heading"><Snowflake size={24} /><h2>Pilih namamu</h2></div>
              <small className="save-note">Tahap 1 dari 14 · Masuk</small>
              <div className="player-choice">
                {['Marcel', 'Mentari'].map(name => (
                  <label key={name}>
                    <input type="radio" name="player" value={name} required />
                    <span aria-hidden="true">{name === 'Marcel' ? <Moon size={21} /> : <Sun size={22} />}</span>{displayName(name)}
                    <Check className="choice-check" size={16} aria-hidden="true" />
                  </label>
                ))}
              </div>
              <label>Tanggal lahir
                <input type="password" name="code" inputMode="numeric" autoComplete="off"
                  pattern="[0-9]{8}" maxLength={8} required placeholder="DDMMYYYY"
                  aria-describedby="birthday-hint" title="Masukkan 8 angka, mulai dari tanggal, bulan, lalu tahun." />
              </label>
              <small id="birthday-hint">Gunakan 8 angka tanpa spasi atau tanda pemisah.</small>
              <button className="couple-primary" disabled={busy}><LockKeyhole size={16} /> Lanjut</button>
            </form>
          ) : (
            <>
              <div className="couple-row">
                <strong>Halo, {displayName(state.player)}!</strong>
                <button disabled={busy} onClick={() => void request('logout')}>Keluar</button>
              </div>
              <small className="save-note">Tahap 2 dari 14 · Kuis pembuka</small>
              {page === 'edit' ? (
                <form key="edit" onSubmit={event => {
                  event.preventDefault();
                  const items = packRound(round);
                  if (!validRound(items)) return setMessage('Periksa tiap soal. Isi tiga pilihan berbeda dan batasi soal beserta pilihannya hingga 157 karakter.');
                  void request('publish', { items });
                }}>
                  <small className="save-note">{saved ? 'Draf otomatis disimpan di tab ini' : 'Draf gagal disimpan. Jangan muat ulang dulu.'}</small>
                  <h2>Kuis untuk {displayName(state.partner)}</h2>
                  <p>{state.own ? 'Setelah dikirim, ' + displayName(state.partner) + ' perlu menjawab kuis ini lagi.' : 'Pilih satu jawaban benar untuk tiap soal, lalu kirim ke pasanganmu.'}</p>
                  <RoundEditor round={round} update={next => {
                    setRound(next);
                    setSaved(saveDraft('opening-' + state.player, next));
                  }} />
                  <button className="couple-primary" disabled={busy}><Mail size={17} /> Kirim kuis</button>
                  <button type="button" disabled={busy} onClick={() => { saveDraft('editing-' + state.player, null); setPage('quiz'); }}>Kembali</button>
                </form>
              ) : (
                <div className="quiz-content">
                  {state.unlocked && state.own ? (
                    <>
                      <div className="quiz-victory animate-clue-pop">
                        <Star size={28} fill="currentColor" />
                        <h2>{state.score === 3 ? 'Tiga dari tiga!' : 'Kuis berhasil!'}</h2>
                        <p>{state.score ? `${state.score} jawaban benar. ` : ''}Waktunya memulai petualangan dengan {displayName(state.partner)}.</p>
                      </div>
                      <button className="couple-primary" onClick={() => setPage('gift')}><Gift size={18} /> Mulai Petualangan</button>
                    </>
                  ) : state.questions && state.own ? (
                    <QuizRound key={state.revision} questions={state.questions} partner={state.partner} busy={busy}
                      onCheck={answers => void request('answer', { answers, revision: state.revision })} />
                  ) : (
                    <>
                      <h2 className="waiting-mail"><Mail size={23} /> Menunggu kuis dari {displayName(state.partner)}</h2>
                      <p>{state.own ? 'Kuismu sudah terkirim. Kuis pasangan akan muncul otomatis di sini.' : 'Siapkan tiga soal untuk pasanganmu. Kuisnya akan muncul otomatis di sini.'}</p>
                    </>
                  )}
                  <button className="couple-secondary" disabled={busy} onClick={() => {
                    setMessage('');
                    setRound(readDraft('opening-' + state.player, draftRound(state.own)));
                    setSaved(saveDraft('editing-' + state.player, true));
                    setPage('edit');
                  }}>{state.own ? 'Ubah' : 'Buat'} kuis untuk {displayName(state.partner)}</button>
                  {!state.questions && <button disabled={busy} onClick={() => void request('status')}>Cek kuis terbaru</button>}
                </div>
              )}
            </>
          )}
          {message && <p className="quiz-feedback" role="status">{message}</p>}
        </div>
      </section>
    </main>
  );
}
