import { supabase } from "./supabaseClient";
import type { Playlist } from "./models/music.model";

export const schemasService = {
  async getSchemas() {
    const { data, error } = await supabase
      .from("playlists")
      .select("playId:id, slugPlayList:slug, name")
      .eq("is_active", true)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data ?? [];
  },

  async getSchemaBySlug(slug: string): Promise<Playlist> {
    const { data, error } = await supabase
      .from("playlists")
      .select(
        `
        playId:id,
        slugPlayList:slug,
        name,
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
        playlist_songs (
          position,
          liturgical_moment,
          song:songs (
            id,
            slug,
            name,
            chord,
            capo_tasto,
            authors ( name ),
            categories:song_types ( id, name ),
            links:song_links ( id, platform_name, link_url, priority ),
            sections:song_sections (
              id,
              type_section_id,
              section_number,
              section_order,
              details:song_details (
                id,
                type_detail_id,
                line_order,
                song_text,
                voices:song_detail_voices (
                  choir_id,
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
    schemaData: { id?: number; name: string; slug: string },
    items: { songId: number; liturgicalMoment?: string }[],
  ) {
    let playlistId = schemaData.id;

    if (playlistId) {
      const { error } = await supabase
        .from("playlists")
        .update({ name: schemaData.name, slug: schemaData.slug })
        .eq("id", playlistId);
      if (error) throw error;
      await supabase
        .from("playlist_songs")
        .delete()
        .eq("playlist_id", playlistId);
    } else {
      const { data, error } = await supabase
        .from("playlists")
        .insert({ name: schemaData.name, slug: schemaData.slug })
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
