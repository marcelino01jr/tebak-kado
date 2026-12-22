import { displayName } from '../utils/displayName';
import { useEffect, useState } from 'react';
import { Award, Heart, Lock } from 'lucide-react';
import type { Adventure } from '../types/adventure';
import { formatRupiah } from '../utils/packageCodec';

function downloadCertificate(state: Adventure) {
  const canvas = document.createElement('canvas');
  canvas.width = 1500;
  canvas.height = 1000;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#123d33';
  ctx.fillRect(0, 0, 1500, 1000);
  ctx.strokeStyle = '#d7b575';
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, 1416, 916);
  ctx.strokeRect(52, 52, 1396, 896);
  ctx.textAlign = 'center';
  function line(text: string, font: string, y: number, color = '#fff3db') {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(text, 750, y, 1310);
  }
  line('✦   ♥   ✦', '60px Georgia', 190, '#f2c993');
  line('S E R T I F I K A T   N A T A L', 'bold 34px Arial', 297);
  line('Marcelino & Mentari', 'italic 128px Georgia', 490, '#ffdfc3');
  line('Menuntaskan sepuluh tahap Petualangan Natal Berdua', '45px Georgia', 620);
  line((state.me.points + state.other.points) + ' poin cinta bersama', 'bold 40px Arial', 715);
  line(new Date(state.revealAt!).toLocaleDateString('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' }),
    '36px Georgia', 845, '#f2c993');
  const link = document.createElement('a');
  link.download = 'Natal-Marcelino-Mentari.png';
  link.href = canvas.toDataURL();
  link.click();
}

function Letter({ text }: { text: string }) {
  const letters = Array.from(text);
  const length = letters.length;
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setCount(length);
      return;
    }
    const timer = window.setInterval(() => setCount(n => {
      if (n >= length) window.clearInterval(timer);
      return n + 1;
    }), 34);
    return () => clearInterval(timer);
  }, [text, length]);
  return <div className="love-letter">
    <div aria-hidden="true" className="letter-lines">
      <span className="letter-size">{text}</span>
      <p>{letters.slice(0, count).join('')}</p>
    </div>
    <span className="sr-only">{text}</span>
    {count < length && <button onClick={() => setCount(length)}>Baca selengkapnya</button>}
  </div>;
}

export function AdventureFinale({ state, player, partner, photo }: {
  state: Adventure; player: string; partner: string; photo: string;
}) {
  const gift = state.gift;
  if (!gift) return <div className="gift-victory">
    <Lock size={26} />
      <h2>Tebakanmu benar, {displayName(player)}!</h2>
      <p>Kita tunggu {displayName(partner)} menyelesaikan tebakannya. Kado dan surat akan terbuka bersama.</p>
  </div>;
  return <div className="finale">
    <div className="parcel" aria-hidden="true"><i /></div>
    <h2>Selamat Natal, {displayName(player)}!</h2>
    {photo && <img className="memory-photo" src={photo} alt={'Kenangan dari ' + displayName(partner)} />}
    <h3><Heart fill="currentColor" size={18} /> Surat dari {displayName(partner)}</h3>
    <Letter text={gift.m || 'Selamat Natal, sayang!'} />
    <div className="final-product">
      <small>Kado pilihan {displayName(partner)}</small>
      <h3>{gift.a}</h3>
      <p>{[gift.p ? formatRupiah(gift.p) : '', gift.v].filter(Boolean).join(' · ')}</p>
    </div>
    <button className="game-secondary" onClick={() => downloadCertificate(state)}>
      <Award size={18} /> Unduh sertifikat berdua
    </button>
  </div>;
}
