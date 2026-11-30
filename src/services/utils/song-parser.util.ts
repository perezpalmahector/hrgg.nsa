import type { SongSection } from "../models/music.model";

export function parseRawSongText(rawText: string): {
  suggestedChord: string;
  sections: SongSection[];
} {
  const lines = rawText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const sections: SongSection[] = [];

  let currentSection: SongSection | null = null;
  let pendingDetails: { typeDetailId: 1 | 2 | 3; songText: string }[] = [];
  let suggestedChord = "C";
  let foundFirstChord = false;

  const flushSection = () => {
    if (currentSection && currentSection.details.length > 0) {
      sections.push(currentSection);
    }
  };

  for (const rawLine of lines) {
    let typeDetailId: 1 | 2 | 3 | null = null;
    let content = "";

    if (rawLine.startsWith("H.-")) {
      typeDetailId = 1;
      content = rawLine.slice(3);
      if (!foundFirstChord) {
        const match = content
          .trim()
          .match(/^([A-G][#b]?m?(?:7|maj7|sus4|dim|aug)?)/);
        if (match && match[1]) {
          suggestedChord = match[1];
          foundFirstChord = true;
        }
      }
    } else if (rawLine.startsWith("M.-")) {
      typeDetailId = 2;
      content = rawLine.slice(3);
    } else if (rawLine.startsWith("L.-")) {
      typeDetailId = 3;
      content = rawLine.slice(3);
    } else {
      continue;
    }

    if (typeDetailId === 3) {
      const trimmed = content.trim();
      const chorusMatch = trimmed.match(/^C\.\s*(.*)/i);
      const verseMatch = trimmed.match(/^(\d+)\.\s*(.*)/);

      if (chorusMatch || verseMatch) {
        flushSection();
        const isChorus = !!chorusMatch;
        const secNumber = isChorus ? 1 : Number(verseMatch![1]);
        const cleanText = isChorus ? chorusMatch![1] : verseMatch![2];

        currentSection = {
          typeSectionId: isChorus ? 4 : 2,
          sectionNumber: secNumber,
          sectionOrder: sections.length + 1,
          details: [],
        };

        for (const p of pendingDetails) {
          currentSection.details.push({
            typeDetailId: p.typeDetailId,
            lineOrder: currentSection.details.length + 1,
            songText: p.songText,
          });
        }
        pendingDetails = [];

        currentSection.details.push({
          typeDetailId: 3,
          lineOrder: currentSection.details.length + 1,
          songText: cleanText,
        });
        continue;
      }
    }

    if (!currentSection) {
      pendingDetails.push({ typeDetailId, songText: content });
    } else {
      currentSection.details.push({
        typeDetailId,
        lineOrder: currentSection.details.length + 1,
        songText: content,
      });
    }
  }

  flushSection();
  return { suggestedChord, sections };
}
