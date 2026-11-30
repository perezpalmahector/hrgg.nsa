import { supabase } from "./supabaseClient";

export const schedulesService = {
  async getChoirs() {
    const { data, error } = await supabase
      .from("pastoral_groups")
      .select(
        `
        choirId:id,
        choirName:name,
        choirImage:image,
        choirDescription:description,
        choirPlaylist:youtube_playlist
      `,
      )
      .eq("is_active", true)
      .eq("group_type", "coro")
      .order("sort_order")
      .order("id");
    if (error) throw error;
    return data ?? [];
  },

  async getAllSchedules() {
    const { data, error } = await supabase
      .from("service_schedules")
      .select(
        `
        id,
        serviceId:service_id,
        placeId:place_id,
        dayName:day_name,
        startHour:start_hour,
        endHour:end_hour,
        choirId:pastoral_group_id,
        playlistSlug:playlist_slug,
        service:parish_services ( id, name ),
        choir:pastoral_groups ( id, name ),
        exceptions:schedule_exceptions (
          id,
          validFrom:valid_from,
          validTo:valid_to,
          choirId:pastoral_group_id,
          playlistSlug:playlist_slug
        )
      `,
      )
      .order("id");
    if (error) throw error;
    return data ?? [];
  },

  async getScheduleById(scheduleId: number) {
    const { data, error } = await supabase
      .from("service_schedules")
      .select(
        `
        id,
        serviceId:service_id,
        placeId:place_id,
        dayName:day_name,
        startHour:start_hour,
        endHour:end_hour,
        choirId:pastoral_group_id,
        playlistSlug:playlist_slug,
        exceptions:schedule_exceptions (
          id,
          validFrom:valid_from,
          validTo:valid_to,
          choirId:pastoral_group_id,
          playlistSlug:playlist_slug
        )
      `,
      )
      .eq("id", scheduleId)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;

    let choir = null;
    if (data.choirId) {
      const { data: choirData } = await supabase
        .from("pastoral_groups")
        .select(
          `
          choirId:id,
          choirName:name,
          choirImage:image,
          choirDescription:description,
          choirPlaylist:youtube_playlist
        `,
        )
        .eq("id", data.choirId)
        .maybeSingle();
      choir = choirData ?? null;
    }

    return { ...data, choir };
  },

  async updateScheduleAssignment(
    scheduleId: number,
    choirId: number | null,
    playlistSlug: string | null,
  ) {
    const { error } = await supabase
      .from("service_schedules")
      .update({
        choir_id: choirId,
        pastoral_group_id: choirId,
        playlist_slug: playlistSlug || null,
      })
      .eq("id", scheduleId);
    if (error) throw error;
  },

  async addException(payload: {
    scheduleId: number;
    validFrom: string;
    validTo: string;
    choirId: number | null;
    playlistSlug: string;
  }) {
    const { error } = await supabase.from("schedule_exceptions").insert({
      schedule_id: payload.scheduleId,
      valid_from: payload.validFrom,
      valid_to: payload.validTo,
      choir_id: payload.choirId,
      pastoral_group_id: payload.choirId,
      playlist_slug: payload.playlistSlug,
    });
    if (error) throw error;
  },

  async deleteException(exceptionId: number) {
    const { error } = await supabase
      .from("schedule_exceptions")
      .delete()
      .eq("id", exceptionId);
    if (error) throw error;
  },
};
