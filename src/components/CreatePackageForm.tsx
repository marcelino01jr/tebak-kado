import { displayName } from '../utils/displayName';
import { useDraft } from '../utils/drafts';
import React, { useRef, useState } from 'react';
import { Check, Copy, Gift, Mail, KeyRound, Package } from 'lucide-react';
import {
  formatRupiah,
  normalizeText,
} from '../utils/packageCodec';
import type { GiftPackage } from '../types/gift';
import { saveGiftPackage } from '../utils/giftApi';

interface CreatePackageFormProps {
  from: string;
  to: string;
  onPreviewCode?: (code: string) => void;
  onSeal?: (gift: GiftPackage) => Promise<boolean>;
}

const CLUE_LABELS = [
  'Petunjuk 1 (paling samar)',
  'Petunjuk 2',
  'Petunjuk 3',
  'Petunjuk 4 (opsional)',
  'Petunjuk 5 (paling jelas, opsional)',
];
export const CreatePackageForm: React.FC<CreatePackageFormProps> = ({ onPreviewCode, onSeal, from, to }) => {
  const [{ item, alt, priceText, variant, clues, message, extra }, patch, autosave] = useDraft('gift-' + from, {
    item: '', alt: '', priceText: '', variant: '', clues: ['', '', '', '', ''], message: '', extra: false,
  });

  const [statusMsg, setStatusMsg] = useState<{ text: string; kind: 'err' | 'ok' | '' }>({
    text: '',
    kind: '',
  });
  const [generatedCode, setGeneratedCode] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const [copied, setCopied] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const codeOutRef = useRef<HTMLTextAreaElement>(null);
  const outputRef = useRef<HTMLDivElement>(null);

  const numericPrice = parseInt(priceText.replace(/\D/g, ''), 10) || 0;
  const inBudget = numericPrice >= 100000 && numericPrice <= 300000;

  const handleClueChange = (idx: number, val: string) => {
    patch({ clues: clues.map((c, i) => i === idx ? val : c) });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    const f = from.trim();
    const t = to.trim();
    const a = item.trim();
    const altList = alt
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const v = variant.trim();
    const m = message.trim();
    const activeClues = clues.map((c) => c.trim()).filter(Boolean);

    if (!f || !t) {
      setStatusMsg({ text: 'Isi nama kamu dan nama dia dulu ya.', kind: 'err' });
      return;
    }
    if (!a) {
      setStatusMsg({ text: 'Isi nama barang yang kamu mau.', kind: 'err' });
      return;
    }
    if (activeClues.length < 3) {
      setStatusMsg({ text: 'Tulis minimal 3 petunjuk ya.', kind: 'err' });
      return;
    }

    const normalizedItem = normalizeText(a);
    if (normalizedItem.length >= 4) {
      for (let i = 0; i < activeClues.length; i++) {
        if (normalizeText(activeClues[i]).includes(normalizedItem)) {
          setStatusMsg({
            text: `Petunjuk ${i + 1} masih menyebut nama barangnya. Ganti dulu biar nggak ketahuan.`,
            kind: 'err',
          });
          return;
        }
      }
    }

    setIsSaving(true);
    setGeneratedCode('');
    setStatusMsg({ text: '', kind: '' });
    let code: string;
    try {
      const gift = { f, t, a, alt: altList, p: numericPrice, v, m, c: activeClues };
      if (onSeal) {
        await onSeal(gift);
        return;
      }
      ({ code } = await saveGiftPackage(gift));
    } catch (error) {
      setStatusMsg({ text: error instanceof Error ? error.message : 'Paket gagal disimpan.', kind: 'err' });
      return;
    } finally {
      setIsSaving(false);
    }

    setGeneratedCode(code);
    setCopyStatus('');
    setCopied(false);

    if (numericPrice && !inBudget) {
      setStatusMsg({
        text: 'Kode paket jadi. Harganya di luar budget Rp100.000–300.000, pastikan dia setuju ya.',
        kind: 'err',
      });
    } else {
      setStatusMsg({ text: 'Kode paket Natalmu sudah jadi!', kind: 'ok' });
    }

    requestAnimationFrame(() => {
      outputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  const handleCopyCode = async () => {
    if (!generatedCode) return;
    try {
      await navigator.clipboard.writeText(generatedCode);
      setCopied(true);
      setCopyStatus('Tersalin ke clipboard.');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      codeOutRef.current?.focus();
      codeOutRef.current?.select();
      setCopyStatus('Belum bisa salin otomatis. Teks sudah terpilih, salin manual ya.');
    }
  };

  const inputStyle: React.CSSProperties = {
    backgroundColor: 'var(--paper)',
    borderColor: 'var(--line)',
    color: 'var(--ink)',
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6" aria-busy={isSaving}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold m-0" style={{ color: 'var(--ink)' }}>
            Kado dari {displayName(from)} untuk {displayName(to)}
          </h2>
          <small className="save-note">{autosave}</small>
          <p className="text-sm mt-1 mb-0" style={{ color: 'var(--muted)' }}>
            {onSeal ? 'Tulis nama kado dan tiga petunjuk. Setelah disegel, isinya tidak bisa diubah.' :
              'Siapkan kado pilihanmu dan tiga petunjuk.'}
          </p>
        </div>

      </div>
      <fieldset className="package-fields">
        <legend
          className="font-mono-resi text-xs font-bold tracking-widest uppercase mb-3 p-0"
          style={{ color: 'var(--accent)' }}
        >
          <Package size={16} /> Kado pilihanmu
        </legend>
        <div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="item" className="text-sm font-bold">
              Nama barang (jawaban)
            </label>
            <input
              id="item"
              type="text"
              maxLength={60}
              value={item}
              onChange={(e) => patch({ item: e.target.value })}
              placeholder="Nama kado rahasia"
              style={inputStyle}
              className="w-full rounded-xl border-[1.5px] px-3.5 py-2.5 text-base"
            />
          </div>

        </div>
        <details className="mt-4 gift-details">
          <summary className="cursor-pointer text-sm font-bold">Jawaban lain, harga dan varian (opsional)</summary>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="alt"  className="text-sm font-bold">
              Jawaban lain yang boleh
            </label>
            <input
              id="alt"
              type="text"
              maxLength={100}
              value={alt}
              onChange={(e) => patch({ alt: e.target.value })}
              placeholder="Pisahkan dengan koma"
              style={inputStyle}
              className="w-full rounded-xl border-[1.5px] px-3.5 py-2.5 text-base"
            />
            <p className="text-xs m-0" style={{ color: 'var(--muted)' }}>
              Kosongkan jika hanya ada satu jawaban.
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="price" className="text-sm font-bold">
              Perkiraan harga (Rp)
            </label>
            <input
              id="price"
              type="text"
              inputMode="numeric"
              maxLength={12}
              value={priceText}
              onChange={(e) => patch({ priceText: e.target.value })}
              placeholder="Rp"
              style={inputStyle}
              className="w-full rounded-xl border-[1.5px] px-3.5 py-2.5 text-base font-mono-resi"
            />
            <p
              className="text-xs font-medium m-0 min-h-[1.2em]"
              style={{ color: !numericPrice ? 'var(--muted)' : inBudget ? 'var(--ok)' : 'var(--warn)' }}
              aria-live="polite"
            >
              {numericPrice > 0
                ? inBudget
                  ? `${formatRupiah(numericPrice)} — masuk budget Natal.`
                  : `${formatRupiah(numericPrice)} — di luar budget Rp100.000–300.000.`
                : ''}
            </p>
          </div>

        </div>
        <div className="flex flex-col gap-1.5 mt-4">
          <label htmlFor="variant" className="text-sm font-bold">
            Warna atau ukuran
          </label>
          <input
            id="variant"
            type="text"
            maxLength={120}
            value={variant}
            onChange={(e) => patch({ variant: e.target.value })}
            placeholder="Warna, ukuran, atau varian yang harus dipilih"
            style={inputStyle}
            className="w-full rounded-xl border-[1.5px] px-3.5 py-2.5 text-base"
          />
          <p className="text-xs m-0" style={{ color: 'var(--muted)' }}>
            Warna, ukuran, atau varian yang harus dipilih pasanganmu.
          </p>
        </div>
        </details>
      </fieldset>


      <fieldset className="package-fields">
        <legend
          className="font-mono-resi text-xs font-bold tracking-widest uppercase mb-1 p-0"
          style={{ color: 'var(--accent)' }}
        >
          <KeyRound size={16} /> Petunjuk rahasia
        </legend>
        <p className="text-xs mt-0 mb-3.5" style={{ color: 'var(--muted)' }}>
          Urutkan dari yang samar ke yang jelas. Jangan sebut nama barangnya. Minimal 3, maksimal 5 petunjuk.
        </p>

        <div className="gift-clues">
          {CLUE_LABELS.slice(0, extra ? 5 : 3).map((label, idx) => (
            <div key={idx} className="flex flex-col gap-1">
              <label htmlFor={`clue-${idx}`} className="text-sm font-bold">
                {label}
              </label>
              <input
                id={`clue-${idx}`}
                type="text"
                maxLength={160}
                value={clues[idx]}
                onChange={(e) => handleClueChange(idx, e.target.value)}
                placeholder={`Tulis petunjuk ${idx + 1}...`}
                style={inputStyle}
                className="w-full rounded-xl border-[1.5px] px-3.5 py-2.5 text-base"
              />
            </div>
          ))}
          {!extra && <button className="add-clue" type="button" onClick={() => patch({ extra: true })}>+ Tambah petunjuk</button>}
        </div>
      </fieldset>


      <fieldset className="package-fields">
        <legend
          className="font-mono-resi text-xs font-bold tracking-widest uppercase mb-3 p-0"
          style={{ color: 'var(--accent)' }}
        >
          <Mail size={16} /> Surat kecil untuk dia
        </legend>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="msg" className="text-sm font-bold">
            Pesan cinta (opsional)
          </label>
          <textarea
            id="msg"
            rows={3}
            maxLength={300}
            value={message}
            onChange={(e) => patch({ message: e.target.value })}
            placeholder="Tulis ucapan Natal atau pesan manis untuk dia..."
            style={inputStyle}
            className="w-full rounded-xl border-[1.5px] px-3.5 py-2.5 text-base resize-y"
          />
        </div>
      </fieldset>

      {/* Submit */}
      <div className="pt-1">
        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-base font-bold transition-transform active:scale-[0.98] cursor-pointer whitespace-nowrap"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--on-accent)',
          }}
        >
          <Gift className="w-4 h-4" />
          <span>{isSaving ? 'Menyimpan paket…' : onSeal ? 'Segel kado untuk ' + displayName(to) : 'Buat kode paket'}</span>
        </button>

        {statusMsg.text && (
          <p
            className="mt-3 mb-0 text-sm font-semibold"
            style={{ color: statusMsg.kind === 'err' ? 'var(--warn)' : 'var(--ok)' }}
            role="alert"
          >
            {statusMsg.text}
          </p>
        )}
      </div>

      {/* Output Code Box */}
      {generatedCode && (
        <div
          ref={outputRef}
          className="rounded-xl border-2 border-dashed p-5 space-y-3"
          style={{
            borderColor: 'var(--accent)',
            backgroundColor: 'var(--surface)',
          }}
        >
          <div>
            <h3 className="font-display text-xl font-semibold m-0" style={{ color: 'var(--ink)' }}>
              Kode paket Natalmu sudah siap
            </h3>
            <p className="text-sm mt-1 mb-0" style={{ color: 'var(--muted)' }}>
              Salin dan kirim kode ini ke dia lewat chat. Jawaban dan surat terbuka setelah tebakan benar.
            </p>
          </div>

          <textarea
            ref={codeOutRef}
            rows={4}
            readOnly
            value={generatedCode}
            aria-label="Kode paket"
            style={{
              backgroundColor: 'var(--paper)',
              borderColor: 'var(--line)',
              color: 'var(--ink)',
            }}
            className="w-full rounded-xl border-[1.5px] p-3 text-xs font-mono-resi break-all resize-y"
          />

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--pine)',
                color: 'var(--on-accent)',
              }}
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Tersalin' : 'Salin kode'}</span>
            </button>

            <button
              type="button"
              onClick={() => onPreviewCode?.(generatedCode)}
              className="inline-flex items-center gap-2 rounded-full border-2 px-5 py-2 text-sm font-bold cursor-pointer whitespace-nowrap"
              style={{
                borderColor: 'var(--accent)',
                color: 'var(--accent)',
                backgroundColor: 'transparent',
              }}
            >
              <span>Coba buka paket ini</span>
            </button>

            {copyStatus && (
              <span className="text-xs font-mono-resi" style={{ color: 'var(--muted)' }} role="status">
                {copyStatus}
              </span>
            )}
          </div>
        </div>
      )}
    </form>
  );
};
