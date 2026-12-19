import React, { useState } from 'react';
import { Pause, Play, SkipBack, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { CHRISTMAS_TRACKS, christmasAudio } from '../audio/christmasMusic';
import { TrackId } from '../types/gift';

interface MusicPlayerProps {
  isPlaying: boolean;
  setIsPlaying: (playing: boolean) => void;
  trackId: TrackId;
  setTrackId: (id: TrackId) => void;
}

export const MusicPlayer: React.FC<MusicPlayerProps> = ({
  isPlaying,
  setIsPlaying,
  trackId,
  setTrackId,
}) => {
  const [volume, setVolume] = useState<number>(christmasAudio.getVolume());
  const [errorMsg, setErrorMsg] = useState<string>('');

  const currentIdx = CHRISTMAS_TRACKS.findIndex((t) => t.id === trackId);
  const currentTrack = CHRISTMAS_TRACKS[currentIdx] ?? CHRISTMAS_TRACKS[0];

  const handleTogglePlay = async () => {
    setErrorMsg('');
    try {
      if (!isPlaying) {
        const ok = await christmasAudio.play(trackId);
        if (!ok) {
          setErrorMsg('Browser belum mendukung pemutar musik ini.');
          return;
        }
        setIsPlaying(true);
      } else {
        await christmasAudio.pause();
        setIsPlaying(false);
      }
    } catch {
      setErrorMsg('Musik tidak dapat diputar di perangkat ini.');
    }
  };

  const handleSelectTrack = async (nextId: TrackId) => {
    setErrorMsg('');
    setTrackId(nextId);
    if (isPlaying) {
      const ok = await christmasAudio.switchTrack(nextId);
      setIsPlaying(ok);
    } else {
      const ok = await christmasAudio.play(nextId);
      if (ok) setIsPlaying(true);
    }
  };

  const handleStep = (dir: -1 | 1) => {
    const nextIndex = (currentIdx + dir + CHRISTMAS_TRACKS.length) % CHRISTMAS_TRACKS.length;
    void handleSelectTrack(CHRISTMAS_TRACKS[nextIndex].id);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    christmasAudio.setVolume(val);
  };

  return (
    <div
      className="rounded-xl border px-3.5 py-2.5 transition-colors"
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--line)',
      }}
    >
      <div className="grid gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-pressed={isPlaying}
            aria-label={isPlaying ? 'Jeda' : 'Putar Musik Natal'}
            className="inline-grid size-10 place-items-center rounded-full transition-transform active:scale-[0.98] cursor-pointer shrink-0"
            style={{
              backgroundColor: isPlaying ? 'var(--pine-soft)' : 'var(--accent)',
              color: isPlaying ? 'var(--pine)' : 'var(--on-accent)',
            }}
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>

          <div className="flex items-center gap-2 min-w-0">
            {isPlaying && (
              <span className="inline-flex items-end gap-[2px] h-3.5 shrink-0" aria-hidden="true">
                <span
                  className="w-[2.5px] h-3 rounded-full origin-bottom animate-eq-1"
                  style={{ backgroundColor: 'var(--pine)' }}
                />
                <span
                  className="w-[2.5px] h-3.5 rounded-full origin-bottom animate-eq-2"
                  style={{ backgroundColor: 'var(--accent)' }}
                />
                <span
                  className="w-[2.5px] h-2.5 rounded-full origin-bottom animate-eq-3"
                  style={{ backgroundColor: 'var(--gold)' }}
                />
              </span>
            )}

            <div className="min-w-0">
              <p className="text-sm font-semibold truncate leading-tight m-0" style={{ color: 'var(--ink)' }}>
                {currentTrack.title}
              </p>
              <p className="text-xs truncate leading-tight m-0" style={{ color: 'var(--muted)' }}>
                {currentTrack.subtitle}
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-2">
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleStep(-1)}
              aria-label="Lagu sebelumnya"
              title="Lagu sebelumnya"
              className="p-1.5 rounded-lg border transition-colors cursor-pointer hover:opacity-80"
              style={{ borderColor: 'var(--line)', color: 'var(--ink)', backgroundColor: 'var(--paper)' }}
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <select
              aria-label="Pilih lagu Natal"
              value={trackId}
              onChange={(e) => void handleSelectTrack(e.target.value as TrackId)}
              className="text-xs font-medium rounded-lg border px-2 py-1.5 cursor-pointer min-w-0 truncate"
              style={{
                backgroundColor: 'var(--paper)',
                borderColor: 'var(--line)',
                color: 'var(--ink)',
              }}
            >
              {CHRISTMAS_TRACKS.map((track) => (
                <option key={track.id} value={track.id}>
                  {track.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => handleStep(1)}
              aria-label="Lagu berikutnya"
              title="Lagu berikutnya"
              className="p-1.5 rounded-lg border transition-colors cursor-pointer hover:opacity-80"
              style={{ borderColor: 'var(--line)', color: 'var(--ink)', backgroundColor: 'var(--paper)' }}
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = volume > 0 ? 0 : 0.65;
                setVolume(next);
                christmasAudio.setVolume(next);
              }}
              aria-label={volume === 0 ? 'Nyalakan suara' : 'Bisukan suara'}
              className="p-1 cursor-pointer rounded"
              style={{ color: 'var(--muted)' }}
            >
              {volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={volume}
              onChange={handleVolumeChange}
              aria-label="Volume musik Natal"
              className="min-w-0 flex-1 accent-[var(--accent)] cursor-pointer"
            />
          </div>
        </div>
      </div>

      {errorMsg && (
        <p className="text-xs mt-1.5 m-0 font-medium" style={{ color: 'var(--warn)' }} role="alert">
          {errorMsg}
        </p>
      )}
    </div>
  );
};
