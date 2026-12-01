const NOTE_SEMITONES: Record<string, number> = {
  C: 0,
  "C#": 1,
  DB: 1,
  D: 2,
  "D#": 3,
  EB: 3,
  E: 4,
  FB: 4,
  "E#": 5,
  F: 5,
  "F#": 6,
  GB: 6,
  G: 7,
  "G#": 8,
  AB: 8,
  A: 9,
  "A#": 10,
  BB: 10,
  B: 11,
  CB: 11,
  "B#": 0,
  DO: 0,
  "DO#": 1,
  REB: 1,
  RE: 2,
  "RE#": 3,
  MIB: 3,
  MI: 4,
  FA: 5,
  "FA#": 6,
  SOLB: 6,
  SOL: 7,
  "SOL#": 8,
  LAB: 8,
  LA: 9,
  "LA#": 10,
  SIB: 10,
  SI: 11,
};

const NOTE_TOKEN_REGEX =
  /(SOL#|SOLB|SOL|DO#|DOB|DO|RE#|REB|RE|MI#|MIB|MI|FA#|FAB|FA|LA#|LAB|LA|SI#|SIB|SI|[A-G][#bB]?)([1-7])?/gi;

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext {
  if (!sharedAudioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume();
  }
  return sharedAudioCtx;
}

export function parseNoteToFrequency(token: string): number | null {
  const clean = token.trim().toUpperCase();
  const match = clean.match(
    /^(SOL#|SOLB|SOL|DO#|DOB|DO|RE#|REB|RE|MI#|MIB|MI|FA#|FAB|FA|LA#|LAB|LA|SI#|SIB|SI|[A-G][#B]?)([1-7])?$/,
  );
  if (!match) return null;

  const noteName = match[1];
  const octave = match[2] ? Number(match[2]) : 4;
  const semitone = NOTE_SEMITONES[noteName];
  if (semitone === undefined) return null;

  const midi = (octave + 1) * 12 + semitone;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Divide cualquier fragmento (incluso notas pegadas como "F#F#" o "CDE") en notas individuales */
export function splitMelodyChunkToNotes(chunk: string): string[] {
  const matches = chunk.match(NOTE_TOKEN_REGEX);
  return matches ? matches.filter((m) => parseNoteToFrequency(m) !== null) : [];
}

/** Extrae todas las notas válidas de una línea (separadas o pegadas) */
export function extractMelodyNotes(melodyText: string): string[] {
  const notes: string[] = [];
  for (const part of melodyText.trim().split(/\s+/)) {
    if (!part) continue;
    notes.push(...splitMelodyChunkToNotes(part));
  }
  return notes;
}

function scheduleTone(
  ctx: AudioContext,
  freq: number,
  startTime: number,
  durationSec: number,
): OscillatorNode {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = "triangle";
  osc.frequency.setValueAtTime(freq, startTime);

  gain.gain.setValueAtTime(0.001, startTime);
  gain.gain.exponentialRampToValueAtTime(0.3, startTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(
    0.001,
    startTime + Math.max(0.05, durationSec * 0.95),
  );

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + durationSec);
  return osc;
}

export function playSingleMelodyNote(
  noteToken: string,
  durationSec = 0.3,
): void {
  const freq = parseNoteToFrequency(noteToken);
  if (!freq) return;
  const ctx = getAudioContext();
  scheduleTone(ctx, freq, ctx.currentTime + 0.01, durationSec);
}

export function playMelodyLine(
  melodyText: string,
  noteDurations?: number[] | null,
  defaultDurationSec = 0.3,
  onEnd?: () => void,
): () => void {
  const ctx = getAudioContext();
  const parts = melodyText.split(/(\s+)/);
  let currentTime = ctx.currentTime + 0.03;
  let noteIndex = 0;
  const oscillators: OscillatorNode[] = [];

  for (const part of parts) {
    if (!part) continue;
    if (/^\s+$/.test(part)) {
      const extraSpaces = Math.max(0, part.length - 1);
      currentTime += extraSpaces * (defaultDurationSec * 0.35);
      continue;
    }

    const notesInChunk = splitMelodyChunkToNotes(part);
    if (notesInChunk.length > 0) {
      for (const noteToken of notesInChunk) {
        const freq = parseNoteToFrequency(noteToken);
        const dur = noteDurations?.[noteIndex] ?? defaultDurationSec;
        if (freq) {
          oscillators.push(scheduleTone(ctx, freq, currentTime, dur));
          noteIndex += 1;
        }
        currentTime += dur;
      }
    } else {
      currentTime += defaultDurationSec;
    }
  }

  const totalMs = Math.max(100, (currentTime - ctx.currentTime) * 1000);
  const timer = window.setTimeout(() => {
    onEnd?.();
  }, totalMs);

  return () => {
    window.clearTimeout(timer);
    oscillators.forEach((osc) => {
      try {
        osc.stop();
      } catch {
        // Ignorar si ya finalizó
      }
    });
  };
}
