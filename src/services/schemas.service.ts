import { supabase } from "./supabaseClient";
import type { Playlist } from "./models/music.model";

export interface ExtendedPlaylist extends Playlist {
  liturgicalSeason?: string | null;
  schemeYear?: number | null;
  choirGroupId?: number | null;
}

export const schemasService = {
  async getSchemas() {
    const { data, error } = await supabase
      .from("playlists")
      .select(
        `
        playId:id,
        slugPlayList:slug,
        name,
        liturgicalSeason:liturgical_season,
        schemeYear:scheme_year,
        choirGroupId:choir_group_id,
        choirGroup:pastoral_groups ( id, name )
      `,
      )
      .eq("is_active", true)
      .order("id", { ascending: true });
    if (error) throw error;
    return data ?? [];
  },

  async getSchemaBySlug(slug: string): Promise<ExtendedPlaylist> {
    const { data, error } = await supabase
      .from("playlists")
      .select(
        `
        playId:id,
        slugPlayList:slug,
        name,
        liturgicalSeason:liturgical_season,
        schemeYear:scheme_year,
        choirGroupId:choir_group_id,
        playlist_songs (
          id,
          position,
          liturgicalMoment:liturgical_moment,
          song:songs ( id, slug, name, chord, authors ( name ) )
        )
      `,
      )
      .eq("slug", slug)
      .order("position", { referencedTable: "playlist_songs", ascending: true })
      .single();

    if (error) throw error;

    return {
      playId: data.playId,
      slugPlayList: data.slugPlayList,
      name: data.name,
      liturgicalSeason: data.liturgicalSeason ?? null,
      schemeYear: data.schemeYear ?? null,
      choirGroupId: data.choirGroupId ?? null,
      items: (data.playlist_songs || []) as unknown as Playlist["items"],
    };
  },

  async getFullSchemaBySlug(slug: string) {
    const { data, error } = await supabase
      .from("playlists")
      .select(
        `
        id,
        slug,
        name,
        liturgical_season,
        scheme_year,
        choir_group_id,
        choirGroup:pastoral_groups ( id, name ),
        playlist_songs (
          position,
          liturgical_moment,
          song:songs (
            id,
            slug,
            name,
            chord,
            capo_tasto,
            is_strophic,
            melody_note_duration,
            authors ( name ),
            categories:song_types ( id, name ),
            arrangements:song_arrangements ( id, choir_id, name, description, is_default ),
            links:song_links ( id, platform_name, link_url, priority ),
            sections:song_sections (
              id,
              type_section_id,
              section_number,
              section_order,
              details:song_details (
                id,
                type_detail_id,
                arrangement_id,
                line_order,
                song_text,
                note_durations,
                voices:song_detail_voices (
                  choir_id,
                  arrangement_name,
                  start_index,
                  end_index,
                  voicePart:voice_parts ( name, color_hex )
                )
              )
            )
          )
        )
      `,
      )
      .eq("slug", slug)
      .eq("is_active", true)
      .order("position", { referencedTable: "playlist_songs", ascending: true })
      .maybeSingle();

    if (error) throw error;
    return data;
  },

  async saveSchema(
    schemaData: {
      id?: number;
      name: string;
      slug: string;
      liturgicalSeason?: string | null;
      schemeYear?: number | null;
      choirGroupId?: number | null;
    },
    items: { songId: number; liturgicalMoment?: string }[],
  ) {
    let playlistId = schemaData.id;
    const headerPayload = {
      name: schemaData.name.trim(),
      slug: schemaData.slug.trim(),
      liturgical_season: schemaData.liturgicalSeason?.trim() || null,
      scheme_year: schemaData.schemeYear ? Number(schemaData.schemeYear) : null,
      choir_group_id: schemaData.choirGroupId
        ? Number(schemaData.choirGroupId)
        : null,
    };

    if (playlistId) {
      const { error } = await supabase
        .from("playlists")
        .update(headerPayload)
        .eq("id", playlistId);
      if (error) throw error;
      await supabase
        .from("playlist_songs")
        .delete()
        .eq("playlist_id", playlistId);
    } else {
      const { data, error } = await supabase
        .from("playlists")
        .insert({ ...headerPayload, is_active: true })
        .select()
        .single();
      if (error) throw error;
      playlistId = data.id;
    }

    if (items.length) {
      await supabase.from("playlist_songs").insert(
        items.map((item, idx) => ({
          playlist_id: playlistId,
          song_id: item.songId,
          position: idx + 1,
          liturgical_moment: item.liturgicalMoment || null,
        })),
      );
    }
    return playlistId;
  },

  async deleteSchema(id: number) {
    const { error } = await supabase
      .from("playlists")
      .update({ is_active: false })
      .eq("id", id);
    if (error) throw error;
  },
};
