import { supabase } from "./supabaseClient";
import type { Song } from "./models/music.model";

export const songsService = {
  async getSongs(): Promise<Song[]> {
    const { data, error } = await supabase
      .from("songs")
      .select(
        `
        id, masterId:master_id, slug, name, chord, tempo,
        metricId:metric_id, capoTasto:capo_tasto,
        isRepeatVerse:is_repeat_verse, isStrophic:is_strophic,
        melodyNoteDuration:melody_note_duration, isActive:is_active,
        authors ( id, name ),
        categories:song_types ( id, name, parentTypeId:parent_type_id, levelNumber:level_number )
      `,
      )
      .eq("is_active", true)
      .order("name");
    if (error) throw error;
    return (data as unknown as Song[]) || [];
  },

  async searchSongs(term: string): Promise<Song[]> {
    if (!term.trim()) return this.getSongs();
    const { data, error } = await supabase.rpc("search_songs", {
      search_term: term,
    });
    if (error) throw error;
    return (data as unknown as Song[]) || [];
  },

  async getSongById(id: number): Promise<Song> {
    const { data, error } = await supabase
      .from("songs")
      .select(
        `
        id, masterId:master_id, slug, name, chord, tempo,
        metricId:metric_id, capoTasto:capo_tasto,
        isRepeatVerse:is_repeat_verse, isStrophic:is_strophic,
        melodyNoteDuration:melody_note_duration, isActive:is_active,
        authors ( id, name ),
        categories:song_types ( id, name, parentTypeId:parent_type_id, levelNumber:level_number ),
        arrangements:song_arrangements ( id, songId:song_id, choirId:choir_id, name, description, isDefault:is_default ),
        tabs:song_tabs ( id, instrument, tuning, tabContent:tab_content, tabOrder:tab_order ),
        links:song_links ( id, platformName:platform_name, linkUrl:link_url, priority ),
        sections:song_sections (
          id,
          typeSectionId:type_section_id,
          sectionNumber:section_number,
          sectionOrder:section_order,
          type:song_type_sections ( id, name, shortName:short_name ),
          details:song_details (
            id,
            typeDetailId:type_detail_id,
            arrangementId:arrangement_id,
            lineOrder:line_order,
            songText:song_text,
            noteDurations:note_durations,
            voices:song_detail_voices (
              id,
              voicePartId:voice_part_id,
              choirId:choir_id,
              arrangementName:arrangement_name,
              startIndex:start_index,
              endIndex:end_index,
              notes,
              voicePart:voice_parts ( id, name, colorHex:color_hex, isSoloist:is_soloist, choirId:choir_id )
            )
          )
        )
      `,
      )
      .eq("id", id)
      .order("section_order", {
        referencedTable: "song_sections",
        ascending: true,
      })
      .order("priority", { referencedTable: "song_links", ascending: true })
      .order("id", { referencedTable: "song_arrangements", ascending: true })
      .single();

    if (error) throw error;
    const song = data as unknown as Song;
    song.sections?.forEach((sec) =>
      sec.details?.sort((a, b) => a.lineOrder - b.lineOrder),
    );
    return song;
  },

  async getSongVersions(masterId: number) {
    const { data, error } = await supabase
      .from("songs")
      .select("id, slug, name, chord, authors ( name )")
      .eq("master_id", masterId)
      .eq("is_active", true)
      .order("id");
    if (error) throw error;
    return data ?? [];
  },

  async getCatalogs() {
    const [authors, categories, sectionTypes, metrics, voices, masters] =
      await Promise.all([
        supabase.from("authors").select("*").order("name"),
        supabase
          .from("song_types")
          .select(
            "id, name, parentTypeId:parent_type_id, levelNumber:level_number",
          )
          .order("id"),
        supabase
          .from("song_type_sections")
          .select("id, name, shortName:short_name")
          .order("id"),
        supabase.from("song_metrics").select("*").order("id"),
        supabase
          .from("voice_parts")
          .select(
            "id, name, colorHex:color_hex, isSoloist:is_soloist, choirId:choir_id",
          )
          .order("id"),
        supabase.from("song_masters").select("*").order("canonical_name"),
      ]);
    return {
      authors: authors.data ?? [],
      categories: categories.data ?? [],
      sectionTypes: sectionTypes.data ?? [],
      metrics: metrics.data ?? [],
      voices: voices.data ?? [],
      masters: masters.data ?? [],
    };
  },

  async saveFullSong(payload: any): Promise<number> {
    const { data, error } = await supabase.rpc("save_full_song", { payload });
    if (error) throw error;
    const savedId = data as number;

    const updateFields: Record<string, unknown> = {};
    if (typeof payload?.isStrophic === "boolean") {
      updateFields.is_strophic = payload.isStrophic;
    }
    if (typeof payload?.melodyNoteDuration === "number") {
      updateFields.melody_note_duration = payload.melodyNoteDuration;
    }
    if (Object.keys(updateFields).length > 0) {
      const { error: updateError } = await supabase
        .from("songs")
        .update(updateFields)
        .eq("id", savedId);
      if (updateError) throw updateError;
    }

    const melodyDurationsMap = new Map<string, number[] | null>();
    (payload?.sections ?? []).forEach((sec: any, sIdx: number) => {
      (sec.details ?? []).forEach((det: any, dIdx: number) => {
        if (det.typeDetailId === 2) {
          melodyDurationsMap.set(
            `${sIdx + 1}-${dIdx + 1}`,
            Array.isArray(det.noteDurations) && det.noteDurations.length > 0
              ? det.noteDurations
              : null,
          );
        }
      });
    });

    if (melodyDurationsMap.size > 0) {
      const { data: savedSections } = await supabase
        .from("song_sections")
        .select(
          "section_order, details:song_details ( id, type_detail_id, line_order )",
        )
        .eq("song_id", savedId);

      for (const sec of savedSections ?? []) {
        for (const det of sec.details ?? []) {
          if (det.type_detail_id === 2) {
            const key = `${sec.section_order}-${det.line_order}`;
            if (melodyDurationsMap.has(key)) {
              await supabase
                .from("song_details")
                .update({ note_durations: melodyDurationsMap.get(key) })
                .eq("id", det.id);
            }
          }
        }
      }
    }

    return savedId;
  },

  async deleteSong(id: number) {
    const { error } = await supabase
      .from("songs")
      .update({ is_active: false })
      .eq("id", id);
    if (error) throw error;
  },
};
