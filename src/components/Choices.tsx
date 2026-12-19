import { useState } from 'react';
import { Heart } from 'lucide-react';
import type { Question } from '../types/adventure';
import { splitQuestion } from '../utils/choices';

const letters = ['A', 'B', 'C'];

const templates = {
  opening: [
    ['Kalau lagi kangen, aku paling ingin apa?', 'Video call', 'Pesan suara', 'Foto spontan'],
    ['Kencan Natal pilihanku?', 'Lihat lampu kota', 'Masak berdua', 'Maraton film'],
    ['Apa yang paling bikin aku tersenyum?', 'Surat kecil', 'Pelukan', 'Kejutan lucu'],
  ],
  personal: [
    ['Kalau bisa liburan berdua, aku pilih ke mana?', 'Pantai', 'Pegunungan', 'Kota baru'],
    ['Minuman mana yang paling mungkin kupesan?', 'Kopi', 'Teh', 'Cokelat'],
    ['Kalau kita punya waktu luang, aku mau apa?', 'Main bareng', 'Jalan sore', 'Ngobrol lama'],
  ],
  photo: [
    ['Berapa orang yang terlihat di foto ini?', 'Tidak ada', 'Satu', 'Dua atau lebih'],
    ['Di mana foto ini diambil?', 'Dalam ruangan', 'Luar ruangan', 'Di kendaraan'],
    ['Kapan momen ini terjadi?', 'Pagi', 'Siang atau sore', 'Malam'],
  ],
};

export function draftRound(items?: Question[] | null, theme: keyof typeof templates = 'opening') {
  return letters.map((_, i) => {
    const item = items?.[i];
    if (!item) {
      const [title, ...options] = templates[theme][i];
      return { title, options, key: -1 };
    }
    const { title, options } = splitQuestion(item.question);
    return { title, options: options.length ? options : [item.answer, '', ''],
      key: Math.max(0, options.indexOf(item.answer)) };
  });
}

type Draft = ReturnType<typeof draftRound>;

export function packRound(round: Draft) {
  return round.map(({ title, options, key }) => ({
    question: [title, ...options].map(v => v.trim()).join('\n'),
    answer: options[key]?.trim(),
  }));
}

export function RoundEditor({ round, update }: {
  round: Draft; update: (next: Draft) => void;
}) {
  const [editing, setEditing] = useState<number[]>([]);
  return <div className="choice-editor">
    <p>Ketuk jawaban yang benar untuk tiap soal. Pilih Ubah kalau ingin menulis sendiri.</p>
    {round.map((item, i) => {
      const change = (patch: Partial<Draft[number]>) => update(round.map((x, j) => i === j ? { ...x, ...patch } : x));
      const size = packRound(round)[i].question.length;
      const edit = editing.includes(i);
      const invalid = !item.title.trim() || size > 160 || item.options.some(v => !v.trim())
        || new Set(item.options.map(v => v.trim().toLowerCase().replace(/\s+/g, ' '))).size !== 3;
      return <fieldset key={i}>
        <legend>Soal {i + 1} dari 3</legend>
        <div className="quick-heading">
          <strong>{edit ? 'Sesuaikan soal' : item.title}</strong>
          <button type="button" disabled={edit && invalid}
            onClick={() => setEditing(edit ? editing.filter(n => n !== i) : [...editing, i])}>{edit ? 'Selesai' : 'Ubah'}</button>
        </div>
        {!edit ? <div className="quick-options">
          {letters.map((letter, j) => <label key={letter}>
            <input type="radio" name={'key' + i} required checked={item.key === j}
              onChange={() => change({ key: j })} />{item.options[j]}
          </label>)}
        </div> : <>
        <input required aria-label={'Pertanyaan ' + (i + 1)} maxLength={160} value={item.title}
          placeholder="Tulis pertanyaan" onChange={e => change({ title: e.target.value })} />
        {letters.map((letter, j) => <div key={letter} className="choice-line">
          <input required aria-label={'Pilihan ' + letter} placeholder={'Pilihan ' + letter}
            maxLength={80} value={item.options[j]} onChange={e => change({
              options: item.options.map((v, k) => j === k ? e.target.value : v),
            })} />
          <label><input type="radio" name={'key' + i} required checked={item.key === j}
            aria-label={'Kunci ' + letter} onChange={() => change({ key: j })} />{letter}</label>
        </div>)}
        <small className={size > 160 ? 'over-limit' : ''}>Soal dan pilihan · {size - 3}/157 karakter</small>
        {invalid && <small className="over-limit">Isi soal dan tiga pilihan berbeda dalam batas karakter.</small>}
        </>}
      </fieldset>;
    })}
  </div>;
}

export function AnswerChoices({ text, answer, choose, busy }: {
  text: string; answer: string; choose: (v: string) => void; busy: boolean;
}) {
  const { options } = splitQuestion(text);
  // Previously sealed rounds have no distractors and cannot be edited.
  if (!options.length) return <input required aria-label="Jawabanmu" disabled={busy} value={answer}
    maxLength={80} placeholder="Tulis jawabanmu" onChange={e => choose(e.target.value)} />;
  return <div className="answer-choices" role="radiogroup" aria-labelledby="question-text">
    {options.map((option, j) => <label key={j}>
      <input type="radio" name="choice" required disabled={busy} value={option}
        checked={answer === option} onChange={() => choose(option)} />
      <b>{letters[j]}</b><span>{option}</span>{answer === option && <Heart size={17} fill="currentColor" />}
    </label>)}
  </div>;
}
