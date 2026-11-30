const CHROMATIC_NOTES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
];

const FLAT_TO_SHARP: Record<string, string> = {
  Db: "C#",
  Eb: "D#",
  Gb: "F#",
  Ab: "G#",
  Bb: "A#",
};

export const normalizeNote = (note: string): string =>
  FLAT_TO_SHARP[note] ?? note;

export const transposeNote = (note: string, semitones: number): string => {
  const index = CHROMATIC_NOTES.indexOf(normalizeNote(note));
  if (index === -1) return note;
  const newIndex = (((index + semitones) % 12) + 12) % 12;
  return CHROMATIC_NOTES[newIndex];
};

export const transposeChord = (chord: string, semitones: number): string => {
  const match = chord.match(/^([A-G](?:#|b)?)(.*?)(?:\/([A-G](?:#|b)?))?$/);
  if (!match) return chord;
  const [, root, suffix, bass] = match;
  const transposedRoot = transposeNote(root, semitones);
  const transposedBass = bass ? `/${transposeNote(bass, semitones)}` : "";
  return `${transposedRoot}${suffix}${transposedBass}`;
};

const isMusicalToken = (token: string): boolean =>
  /^([A-G](?:#|b)?)(?:m|min|maj|maj7|m7|dim|aug|sus|add)?[0-9]*(?:\/[A-G](?:#|b)?)?$/.test(
    token,
  );

export const transposeText = (text: string, semitones: number): string => {
  if (!text || semitones === 0) return text;
  return text.replace(/\S+/g, (token) =>
    isMusicalToken(token) ? transposeChord(token, semitones) : token,
  );
};

export const transposeTonality = (
  tonality: string,
  semitones: number,
): string => {
  if (!tonality || semitones === 0) return tonality;
  const match = tonality.match(/^([A-G](?:#|b)?)(.*)$/);
  if (!match) return tonality;
  return `${transposeNote(match[1], semitones)}${match[2]}`;
};
