import { displayName } from '../utils/displayName';
import { useDraft } from '../utils/drafts';
import { RoundEditor, draftRound, packRound } from './Choices';
import { validRound } from '../utils/choices';
import { useState } from 'react';
import type { Play } from '../types/adventure';

async function squarePhoto(file: File) {
  const image = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 640;
  const side = Math.min(image.width, image.height);
  const context = canvas.getContext('2d')!;
  context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 640, 640);
  image.close();
  for (const quality of [.8, .65, .5, .35]) {
    const jpeg = canvas.toDataURL('image/jpeg', quality);
    if (jpeg.length <= 350000) return jpeg;
  }
  throw new Error('Foto terlalu besar.');
}

export function AdventureSetup({ player, partner, play, busy }: { player: string; partner: string; play: Play; busy: boolean }) {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [{ photo, step, quiz, memories, ...draft }, patch, autosave] = useDraft('prepare-' + player, {
    step: 0, photo: '', quiz: draftRound(null, 'personal'), memories: draftRound(null, 'photo'),
    note: 'Jarak mungkin bikin kita jarang bertemu, tapi senyummu selalu terasa dekat. Selamat Natal, ' + displayName(partner) + '!',
    phrase: partner === 'Mentari' ? 'Natal paling hangat adalah saat bersamamu' : 'Sejauh apa pun aku selalu rindu kamu',
  });
  function field(key: keyof typeof draft, placeholder: string, limit: number) {
    return <input required name={key} value={draft[key] ?? ''} placeholder={placeholder} maxLength={limit}
      onChange={e => patch({ [key]: e.target.value })} />;
  }
  return <form className="adventure-form" onSubmit={async event => {
    event.preventDefault();
    setError('');
    if (step === 1 && !photo) return setError('Pilih foto kenangan kalian dulu.');
    if (step < 2 && !validRound(packRound(step === 0 ? quiz : memories))) {
      return setError('Isi tiga pilihan berbeda per soal. Batasi soal beserta pilihannya hingga 157 karakter.');
    }
    if (step < 2) {
      patch({ step: step + 1 });
      event.currentTarget.scrollIntoView({ block: 'start' });
      return;
    }
    await play('prepare', { quiz: packRound(quiz), memories: packRound(memories), phrase: draft.phrase, note: draft.note, photo });
  }}>
    <small className="save-note">{autosave}</small>
    <small className="eyebrow">Kenangan untuk {displayName(partner)}</small>
    <ol className="setup-steps" aria-label="Persiapan kenangan">
      {['Kuis', 'Foto', 'Surat'].map((name, i) => <li key={name} aria-current={i === step ? 'step' : undefined}
        className={i <= step ? 'reached' : ''}>{i < step ? '✓' : i + 1} · {name}</li>)}
    </ol>
    <fieldset disabled={loading || busy} className="draft-section">
    {step === 0 && <>
      <h2>Seberapa kenal kamu?</h2>
      <RoundEditor round={quiz} update={quiz => patch({ quiz })} />
    </>}
    {step === 1 && <>
      <h2>Satu foto, tiga kenangan</h2>
      <p>Foto ini akan jadi puzzle 16 keping. Pilih tiga jawaban yang cocok dengan fotomu.</p>
      <label>Foto kalian
        <input type="file" accept="image/*" disabled={loading} onChange={async event => {
          const file = event.target.files?.[0];
          if (!file) return;
          setLoading(true);
          setError('');
          try { patch({ photo: await squarePhoto(file) }); }
          catch { setError('Foto tidak terbaca. Coba JPG atau PNG.'); }
          finally { setLoading(false); }
        }} />
      </label>
      {photo && <img className="memory-photo" src={photo} alt="Potongan persegi untuk puzzle" />}
      <RoundEditor round={memories} update={memories => patch({ memories })} />
    </>}
    {step === 2 && <>
      <h2>Pesan rahasia</h2>
      <p>Pesannya sudah siap. Kamu boleh langsung kirim atau tambahkan kata-katamu sendiri.</p>
      <label>Pesan setelah puzzle selesai{field('note', 'Aku masih ingat hari itu…', 300)}</label>
      <label>Kalimat untuk diacak · 5–16 kata{field('phrase', 'Aku ingin merayakan setiap Natal bersamamu', 160)}</label>
      <p>Periksa kembali sebelum mengirim. Foto, pertanyaan, dan pesan akan dikunci agar permainan tetap adil.</p>
    </>}
    </fieldset>
    {error && <p role="alert" className="notice error">{error}</p>}
    <div className="game-actions">
      {step > 0 && <button type="button" disabled={busy || loading} onClick={event => {
        setError('');
        patch({ step: step - 1 });
        event.currentTarget.form?.scrollIntoView({ block: 'start' });
      }}>Kembali</button>}
      <button className="game-primary" disabled={busy || loading}>{step === 2 ? 'Kirim kenangan' : 'Lanjut'}</button>
    </div>
  </form>;
}
