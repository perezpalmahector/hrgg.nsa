import type { Song } from "@/components/choir/SongDetail";

export interface MappedDetailSong extends Song {
  choirId?: number;
  arrangements?: {
    id: number;
    choirId?: number | null;
    name: string;
    description?: string;
    isDefault?: boolean;
  }[];
}

export function mapSupabaseSongToDetailSong(
  raw: any,
  choirId?: number,
): MappedDetailSong {
  const sortedSections = [...(raw.sections ?? [])].sort(
    (a, b) => a.section_order - b.section_order,
  );

  const arrangements = (raw.arrangements ?? []).map((a: any) => ({
    id: a.id,
    choirId: a.choir_id ?? null,
    name: a.name,
    description: a.description,
    isDefault: a.is_default,
  }));

  return {
    id: raw.id,
    slug: raw.slug,
    name: raw.name,
    tonality: raw.chord,
    capotraste: raw.capo_tasto ?? undefined,
    isStrophic: raw.is_strophic ?? true,
    melodyNoteDuration: Number(raw.melody_note_duration ?? 0.3),
    choirId,
    arrangements,
    authors: raw.authors ?? [],
    categories: raw.categories ?? [],
    songlinks: (raw.links ?? [])
      .sort((a: any, b: any) => a.priority - b.priority)
      .map((l: any) => ({
        linkId: l.id,
        platformName: l.platform_name,
        linkUrl: l.link_url,
      })),
    sections: sortedSections.map((sec: any) => ({
      id: sec.id,
      type: sec.type_section_id === 4 ? "chorus" : "verse",
      order: sec.section_order,
      number: sec.section_number,
      lines: [...(sec.details ?? [])]
        .sort((a: any, b: any) => a.line_order - b.line_order)
        .map((det: any) => ({
          id: det.id,
          type:
            det.type_detail_id === 1
              ? "H"
              : det.type_detail_id === 2
                ? "M"
                : det.type_detail_id === 4
                  ? "A"
                  : "L",
          arrangementId: det.arrangement_id ?? null,
          order: det.line_order,
          text: det.song_text,
          noteDurations: Array.isArray(det.note_durations)
            ? det.note_durations
            : null,
          voices: (det.voices ?? [])
            .filter((v: any) => v.choir_id === null || v.choir_id === choirId)
            .map((v: any) => ({
              startIndex: v.start_index,
              endIndex: v.end_index,
              voiceName: v.voicePart?.name,
              colorHex: v.voicePart?.color_hex,
              arrangementName: v.arrangement_name ?? null,
            })),
        })),
    })),
  };
}
