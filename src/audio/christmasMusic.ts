import { ChristmasTrack, TrackId } from '../types/gift';

export const CHRISTMAS_TRACKS: ChristmasTrack[] = [
  {
    id: 'silent-night',
    title: 'Silent Night',
    subtitle: 'Felt Piano & Celesta',
  },
  {
    id: 'merry-christmas',
    title: 'We Wish You a Merry Christmas',
    subtitle: 'Kotak Musik & Piano',
  },
  {
    id: 'jingle-bells',
    title: 'Jingle Bells',
    subtitle: 'Lonceng Natal & Akor Hangat',
  },
  {
    id: 'first-noel',
    title: 'The First Noel',
    subtitle: 'Balada Musim Dingin',
  },
];

interface NoteEvent {
  note: string;
  start: number; // in beats
  dur: number; // in beats
  vel?: number;
}

interface ChordEvent {
  notes: string[];
  start: number; // in beats
  dur: number; // in beats
  arpeggio?: number; // step in beats
  pad?: boolean;
}

interface SongArrangement {
  bpm: number;
  totalBeats: number;
  melody: NoteEvent[];
  chords: ChordEvent[];
  sleighEveryBeat?: number; // optional subtle sleigh bell accent interval in beats
  voice: 'piano-celesta' | 'music-box' | 'bells-piano';
}

const NOTE_OFFSETS: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
};

function noteToHz(note: string): number {
  const m = /^([A-G][#b]?)(\d)$/.exec(note);
  if (!m) return 440;
  const semitone = NOTE_OFFSETS[m[1]] ?? 0;
  const octave = parseInt(m[2], 10);
  const midi = 12 * (octave + 1) + semitone;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function buildMelody(seq: Array<[string, number, number?]>): NoteEvent[] {
  const out: NoteEvent[] = [];
  let cursor = 0;
  for (const [note, dur, vel] of seq) {
    if (note !== 'R') {
      out.push({ note, start: cursor, dur, vel });
    }
    cursor += dur;
  }
  return out;
}

function buildWaltzChords(bars: string[], chordMap: Record<string, string[]>, offset = 0): ChordEvent[] {
  return bars.map((key, i) => ({
    notes: chordMap[key],
    start: offset + i * 3,
    dur: 2.9,
    arpeggio: 0.96,
    pad: true,
  }));
}

function buildFourFourChords(bars: string[], chordMap: Record<string, string[]>): ChordEvent[] {
  return bars.map((key, i) => ({
    notes: chordMap[key],
    start: i * 4,
    dur: 3.8,
    arpeggio: 0.98,
    pad: true,
  }));
}

const ARRANGEMENTS: Record<TrackId, SongArrangement> = {
  'silent-night': {
    bpm: 58,
    totalBeats: 72,
    voice: 'piano-celesta',
    melody: buildMelody([
      ['G4', 1.5, 0.85], ['A4', 0.5, 0.72], ['G4', 1, 0.78], ['E4', 3, 0.8],
      ['G4', 1.5, 0.85], ['A4', 0.5, 0.72], ['G4', 1, 0.78], ['E4', 3, 0.8],
      ['D5', 2, 0.92], ['D5', 1, 0.8], ['B4', 3, 0.82],
      ['C5', 2, 0.9], ['C5', 1, 0.8], ['G4', 3, 0.78],
      ['A4', 2, 0.88], ['A4', 1, 0.76], ['C5', 1.5, 0.88], ['B4', 0.5, 0.75], ['A4', 1, 0.8],
      ['G4', 1.5, 0.84], ['A4', 0.5, 0.72], ['G4', 1, 0.78], ['E4', 3, 0.8],
      ['A4', 2, 0.88], ['A4', 1, 0.76], ['C5', 1.5, 0.88], ['B4', 0.5, 0.75], ['A4', 1, 0.8],
      ['G4', 1.5, 0.84], ['A4', 0.5, 0.72], ['G4', 1, 0.78], ['E4', 3, 0.8],
      ['D5', 2, 0.95], ['D5', 1, 0.82], ['F5', 1.5, 0.95], ['D5', 0.5, 0.78], ['B4', 1, 0.82],
      ['C5', 3, 0.92], ['E5', 3, 0.9],
      ['C5', 1.5, 0.85], ['G4', 0.5, 0.72], ['E4', 1, 0.76],
      ['G4', 1.5, 0.82], ['F4', 0.5, 0.72], ['D4', 1, 0.74],
      ['C4', 5, 0.82], ['R', 1],
    ]),
    chords: buildWaltzChords(
      'C C C C G7 G7 C C F F C C F F C C G7 G7 C C C G7 C C'.split(' '),
      {
        C: ['C3', 'G3', 'E4'],
        G7: ['G2', 'D3', 'F3', 'B3'],
        F: ['F2', 'C3', 'A3'],
      }
    ),
  },

  'merry-christmas': {
    bpm: 130,
    totalBeats: 48,
    voice: 'music-box',
    melody: buildMelody([
      ['G4', 1, 0.78],
      ['C5', 1, 0.92], ['C5', 0.5, 0.8], ['D5', 0.5, 0.82], ['C5', 0.5, 0.8], ['B4', 0.5, 0.76],
      ['A4', 1, 0.88], ['A4', 1, 0.82], ['A4', 1, 0.82],
      ['D5', 1, 0.92], ['D5', 0.5, 0.82], ['E5', 0.5, 0.85], ['D5', 0.5, 0.82], ['C5', 0.5, 0.78],
      ['B4', 1, 0.88], ['G4', 1, 0.78], ['G4', 1, 0.78],
      ['E5', 1, 0.94], ['E5', 0.5, 0.84], ['F5', 0.5, 0.86], ['E5', 0.5, 0.84], ['D5', 0.5, 0.8],
      ['C5', 1, 0.9], ['A4', 1, 0.82], ['G4', 0.5, 0.75], ['G4', 0.5, 0.75],
      ['A4', 1, 0.85], ['D5', 1, 0.88], ['B4', 1, 0.85],
      ['C5', 2, 0.92], ['G4', 1, 0.78],
      ['C5', 1, 0.88], ['C5', 1, 0.84], ['C5', 1, 0.84],
      ['B4', 2, 0.88], ['B4', 1, 0.8],
      ['C5', 1, 0.88], ['B4', 1, 0.82], ['A4', 1, 0.82],
      ['G4', 2, 0.86], ['D5', 1, 0.85],
      ['E5', 1, 0.92], ['D5', 1, 0.85], ['C5', 1, 0.85],
      ['G5', 1, 0.95], ['G4', 1, 0.8], ['G4', 0.5, 0.75], ['G4', 0.5, 0.75],
      ['A4', 1, 0.86], ['D5', 1, 0.88], ['B4', 1, 0.86],
      ['C5', 2, 0.94],
    ]),
    chords: buildWaltzChords(
      'C Am Dm G C F Dm7 C C G Am G C Em G7 C'.split(' '),
      {
        C: ['C3', 'E3', 'G3'],
        Am: ['A2', 'E3', 'C4'],
        Dm: ['D3', 'F3', 'A3'],
        Dm7: ['D3', 'F3', 'C4'],
        G: ['G2', 'B2', 'D3'],
        G7: ['G2', 'B2', 'F3'],
        F: ['F2', 'A2', 'C3'],
        Em: ['E2', 'B2', 'G3'],
      },
      1
    ).slice(0, 15).concat([
      { notes: ['C3', 'E3', 'G3'], start: 46, dur: 1.9, arpeggio: 0.65, pad: true },
    ]),
  },

  'jingle-bells': {
    bpm: 122,
    totalBeats: 64,
    voice: 'bells-piano',
    sleighEveryBeat: 1,
    melody: buildMelody([
      ['E5', 1, 0.9], ['E5', 1, 0.86], ['E5', 2, 0.94],
      ['E5', 1, 0.9], ['E5', 1, 0.86], ['E5', 2, 0.94],
      ['E5', 1, 0.9], ['G5', 1, 0.96], ['C5', 1.5, 0.92], ['D5', 0.5, 0.82],
      ['E5', 4, 0.96],
      ['F5', 1, 0.92], ['F5', 1, 0.88], ['F5', 1.5, 0.94], ['F5', 0.5, 0.84],
      ['F5', 1, 0.88], ['E5', 1, 0.86], ['E5', 1, 0.84], ['E5', 0.5, 0.8], ['E5', 0.5, 0.8],
      ['E5', 1, 0.88], ['D5', 1, 0.86], ['D5', 1, 0.84], ['E5', 1, 0.88],
      ['D5', 2, 0.9], ['G5', 2, 0.92],
      ['E5', 1, 0.9], ['E5', 1, 0.86], ['E5', 2, 0.94],
      ['E5', 1, 0.9], ['E5', 1, 0.86], ['E5', 2, 0.94],
      ['E5', 1, 0.9], ['G5', 1, 0.96], ['C5', 1.5, 0.92], ['D5', 0.5, 0.82],
      ['E5', 4, 0.96],
      ['F5', 1, 0.92], ['F5', 1, 0.88], ['F5', 1.5, 0.94], ['F5', 0.5, 0.84],
      ['F5', 1, 0.88], ['E5', 1, 0.86], ['E5', 1, 0.84], ['E5', 0.5, 0.8], ['E5', 0.5, 0.8],
      ['G5', 1, 0.96], ['G5', 1, 0.92], ['F5', 1, 0.9], ['D5', 1, 0.86],
      ['C5', 4, 0.95],
    ]),
    chords: buildFourFourChords(
      'C C C C F C D7 G C C C C F C G7 C'.split(' '),
      {
        C: ['C3', 'G3', 'E3', 'G3'],
        F: ['F2', 'C3', 'A3', 'C3'],
        D7: ['D3', 'A3', 'F#3', 'C4'],
        G: ['G2', 'D3', 'B3', 'D3'],
        G7: ['G2', 'D3', 'F3', 'B3'],
      }
    ),
  },

  'first-noel': {
    bpm: 92,
    totalBeats: 48,
    voice: 'piano-celesta',
    melody: buildMelody([
      ['E4', 0.5, 0.76], ['D4', 0.5, 0.72],
      ['C4', 1.5, 0.86], ['D4', 0.5, 0.74], ['E4', 0.5, 0.78], ['F4', 0.5, 0.8],
      ['G4', 2, 0.9], ['A4', 0.5, 0.78], ['B4', 0.5, 0.82],
      ['C5', 1, 0.92], ['B4', 1, 0.86], ['A4', 1, 0.84],
      ['G4', 2, 0.88], ['A4', 0.5, 0.78], ['B4', 0.5, 0.82],
      ['C5', 1, 0.92], ['B4', 1, 0.86], ['A4', 1, 0.84],
      ['G4', 1, 0.85], ['A4', 1, 0.85], ['B4', 1, 0.88],
      ['C5', 1, 0.92], ['G4', 1, 0.84], ['F4', 1, 0.82],
      ['E4', 2, 0.86], ['E4', 0.5, 0.76], ['D4', 0.5, 0.72],
      ['C4', 1.5, 0.86], ['D4', 0.5, 0.74], ['E4', 0.5, 0.78], ['F4', 0.5, 0.8],
      ['G4', 2, 0.9], ['C5', 0.5, 0.84], ['B4', 0.5, 0.82],
      ['A4', 2, 0.9], ['A4', 1, 0.84],
      ['G4', 2, 0.88], ['A4', 0.5, 0.78], ['B4', 0.5, 0.82],
      ['C5', 1, 0.92], ['B4', 1, 0.86], ['A4', 1, 0.84],
      ['G4', 1, 0.85], ['A4', 1, 0.85], ['B4', 1, 0.88],
      ['C5', 1, 0.92], ['G4', 1, 0.84], ['F4', 1, 0.82],
      ['E4', 2, 0.88],
    ]),
    chords: buildWaltzChords(
      'C G/B Am Em F C/E G7 C C G/B Am Em F C/G G7'.split(' '),
      {
        C: ['C3', 'G3', 'E4'],
        'G/B': ['B2', 'G3', 'D4'],
        Am: ['A2', 'E3', 'C4'],
        Em: ['E2', 'B2', 'G3'],
        F: ['F2', 'C3', 'A3'],
        'C/E': ['E3', 'G3', 'C4'],
        'C/G': ['G2', 'E3', 'C4'],
        G7: ['G2', 'D3', 'F3'],
      },
      1
    ).concat([
      { notes: ['C3', 'G3', 'E4'], start: 46, dur: 1.9, arpeggio: 0.6, pad: true },
    ]),
  },
};

class ChristmasAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private reverbBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private isPlaying = false;
  private trackId: TrackId = 'silent-night';
  private volume = 0.65;
  private nextLoopTime = 0;
  private schedulerId: number | null = null;

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;

    const ctx = new AC();
    const master = ctx.createGain();
    master.gain.value = this.volume * 0.72;

    // Gentle master limiter/compressor so polyphony stays silky smooth
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.01;
    compressor.release.value = 0.25;

    const dry = ctx.createGain();
    dry.gain.value = 0.78;

    const reverbGain = ctx.createGain();
    reverbGain.gain.value = 0.34;

    // Procedural warm hall impulse response for lush Christmas concert hall feel
    const convolver = ctx.createConvolver();
    const irLength = Math.floor(ctx.sampleRate * 2.1);
    const irBuffer = ctx.createBuffer(2, irLength, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = irBuffer.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < irLength; i++) {
        const t = i / irLength;
        const env = Math.pow(1 - t, 2.6);
        const white = Math.random() * 2 - 1;
        // Soft lowpass on reverb tail so it sounds warm, not metallic
        lp = lp * 0.78 + white * 0.22;
        data[i] = lp * env;
      }
    }
    convolver.buffer = irBuffer;

    // Short noise buffer for subtle sleigh-bell / felt hammer texture
    const nb = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.14), ctx.sampleRate);
    const nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) {
      nd[i] = (Math.random() * 2 - 1) * Math.exp((-i / nd.length) * 5.5);
    }

    dry.connect(compressor);
    reverbGain.connect(convolver);
    convolver.connect(compressor);
    compressor.connect(master);
    master.connect(ctx.destination);

    this.ctx = ctx;
    this.masterGain = master;
    this.dryBus = dry;
    this.reverbBus = reverbGain;
    this.noiseBuffer = nb;
    return ctx;
  }

  private playFeltPiano(freq: number, time: number, dur: number, gainAmt: number, panVal = 0) {
    const ctx = this.ctx;
    if (!ctx || !this.dryBus || !this.reverbBus) return;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const osc3 = ctx.createOscillator();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, time);
    osc2.detune.setValueAtTime(2.5, time);

    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3, time);

    const g1 = ctx.createGain();
    const g2 = ctx.createGain();
    const g3 = ctx.createGain();
    g1.gain.value = 0.74;
    g2.gain.value = 0.22;
    g3.gain.value = 0.06;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    const brightPeak = Math.min(4600, freq * 6.5);
    const warmTail = Math.min(1800, freq * 2.4);
    lp.frequency.setValueAtTime(brightPeak, time);
    lp.frequency.exponentialRampToValueAtTime(Math.max(260, warmTail), time + Math.min(dur, 1.4));

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gainAmt, time + 0.014);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0001, gainAmt * 0.42), time + Math.min(0.35, dur * 0.45));
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.28);

    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.setValueAtTime(panVal, time);
      lp.connect(env);
      env.connect(panner);
      panner.connect(this.dryBus);
      panner.connect(this.reverbBus);
    } else {
      lp.connect(env);
      env.connect(this.dryBus);
      env.connect(this.reverbBus);
    }

    osc1.connect(g1);
    osc2.connect(g2);
    osc3.connect(g3);
    g1.connect(lp);
    g2.connect(lp);
    g3.connect(lp);

    const stopAt = time + dur + 0.35;
    osc1.start(time);
    osc2.start(time);
    osc3.start(time);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    osc3.stop(stopAt);
  }

  private playCelestaBell(freq: number, time: number, dur: number, gainAmt: number, panVal = 0.12) {
    const ctx = this.ctx;
    if (!ctx || !this.dryBus || !this.reverbBus) return;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 4, time);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.18 * gainAmt, time);
    g2.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gainAmt, time + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, time + Math.min(2.4, dur + 0.45));

    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.setValueAtTime(panVal, time);
      env.connect(panner);
      panner.connect(this.dryBus);
      panner.connect(this.reverbBus);
    } else {
      env.connect(this.dryBus);
      env.connect(this.reverbBus);
    }

    osc1.connect(env);
    osc2.connect(g2);
    g2.connect(this.reverbBus);

    const stopAt = time + Math.min(2.5, dur + 0.55);
    osc1.start(time);
    osc2.start(time);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
  }

  private playWarmPad(notes: string[], time: number, dur: number, gainAmt: number) {
    const ctx = this.ctx;
    if (!ctx || !this.dryBus || !this.reverbBus) return;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(680, time);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gainAmt, time + Math.min(0.45, dur * 0.25));
    env.gain.setValueAtTime(gainAmt * 0.85, time + dur * 0.72);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.3);

    lp.connect(env);
    env.connect(this.dryBus);
    env.connect(this.reverbBus);

    for (const n of notes) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(noteToHz(n), time);
      osc.connect(lp);
      osc.start(time);
      osc.stop(time + dur + 0.35);
    }
  }

  private playSleighTick(time: number, gainAmt: number) {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuffer || !this.dryBus || !this.reverbBus) return;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(6200, time);
    bp.Q.setValueAtTime(3.2, time);

    const g = ctx.createGain();
    g.gain.setValueAtTime(gainAmt, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.dryBus);
    g.connect(this.reverbBus);
    src.start(time);
  }

  private scheduleArrangement(startTime: number) {
    const arr = ARRANGEMENTS[this.trackId];
    const beatSec = 60 / arr.bpm;

    for (const ev of arr.melody) {
      const t = startTime + ev.start * beatSec;
      const d = Math.max(0.28, ev.dur * beatSec * 1.15);
      const vel = ev.vel ?? 0.85;
      const freq = noteToHz(ev.note);
      const pan = Math.sin(ev.start * 0.7) * 0.15;

      if (arr.voice === 'music-box') {
        this.playCelestaBell(freq, t, d * 1.1, 0.22 * vel, pan);
        this.playFeltPiano(freq, t, d, 0.14 * vel, -pan * 0.5);
      } else if (arr.voice === 'bells-piano') {
        this.playFeltPiano(freq, t, d, 0.24 * vel, pan);
        this.playCelestaBell(freq * 2, t, d * 0.8, 0.08 * vel, -pan);
      } else {
        this.playFeltPiano(freq, t, d, 0.25 * vel, pan);
        if (ev.dur >= 1.5) {
          this.playCelestaBell(freq * 2, t + 0.015, d * 0.9, 0.075 * vel, 0.2);
        }
      }
    }

    for (const ch of arr.chords) {
      const chStart = startTime + ch.start * beatSec;
      const chDur = ch.dur * beatSec;
      const step = (ch.arpeggio ?? 1) * beatSec;

      ch.notes.forEach((n, idx) => {
        const nt = chStart + idx * step;
        const nDur = Math.max(0.6, chDur - idx * step * 0.5);
        this.playFeltPiano(noteToHz(n), nt, nDur, idx === 0 ? 0.14 : 0.1, -0.18 + idx * 0.12);
      });

      if (ch.pad) {
        this.playWarmPad(ch.notes.slice(0, 3), chStart, chDur, 0.045);
      }
    }

    if (arr.sleighEveryBeat) {
      for (let b = 0; b < arr.totalBeats; b += arr.sleighEveryBeat) {
        const isAccent = b % 2 === 1;
        this.playSleighTick(startTime + b * beatSec, isAccent ? 0.055 : 0.025);
      }
    }

    this.nextLoopTime = startTime + arr.totalBeats * beatSec;
  }

  private clearScheduler() {
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  public async play(trackId?: TrackId): Promise<boolean> {
    if (trackId && trackId !== this.trackId) {
      this.trackId = trackId;
    }
    const ctx = this.ensureContext();
    if (!ctx) return false;

    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    this.isPlaying = true;
    this.nextLoopTime = ctx.currentTime + 0.08;
    this.scheduleArrangement(this.nextLoopTime);

    this.clearScheduler();
    this.schedulerId = window.setInterval(() => {
      if (!this.isPlaying || !this.ctx) return;
      if (this.ctx.currentTime > this.nextLoopTime - 2.5) {
        this.scheduleArrangement(this.nextLoopTime);
      }
    }, 350);

    return true;
  }

  public async pause(): Promise<void> {
    this.isPlaying = false;
    this.clearScheduler();
    if (this.ctx && this.ctx.state === 'running') {
      await this.ctx.suspend();
    }
  }

  public async switchTrack(trackId: TrackId): Promise<boolean> {
    const wasPlaying = this.isPlaying;
    this.trackId = trackId;
    if (!wasPlaying) return false;

    // Reset context cleanly for immediate track switch without overlap
    this.clearScheduler();
    if (this.ctx) {
      try {
        await this.ctx.close();
      } catch {
        // ignore close errors
      }
      this.ctx = null;
      this.masterGain = null;
      this.dryBus = null;
      this.reverbBus = null;
    }
    return this.play(trackId);
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.72, this.ctx.currentTime, 0.04);
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public getPlaying(): boolean {
    return this.isPlaying;
  }

  public getTrackId(): TrackId {
    return this.trackId;
  }

  public playClueChime() {
    if (!this.isPlaying) return;
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime + 0.01;
    this.playCelestaBell(noteToHz('G5'), now, 0.7, 0.14, -0.15);
    this.playCelestaBell(noteToHz('C6'), now + 0.09, 0.9, 0.16, 0.15);
  }

  public playWinFanfare() {
    if (!this.isPlaying) return;
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime + 0.02;
    const notes = ['C5', 'E5', 'G5', 'B5', 'C6'];
    notes.forEach((n, idx) => {
      this.playCelestaBell(noteToHz(n), now + idx * 0.09, 1.4, 0.18, -0.2 + idx * 0.1);
    });
  }
}

export const christmasAudio = new ChristmasAudioEngine();
