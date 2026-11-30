import { supabase } from "./supabaseClient";

export type PastoralGroupType = "coro" | "pastoral";

export interface PastoralGroup {
  id?: number;
  groupCode: string;
  parentId: number | null;
  groupType: PastoralGroupType;
  name: string;
  slug: string;
  coordinator?: string;
  image?: string;
  numberImages: number;
  gallery: string[];
  description?: string;
  message?: string;
  youtubePlaylist?: string;
  sortOrder: number;
}

export const pastoralGroupsService = {
  async getAll(): Promise<PastoralGroup[]> {
    const { data, error } = await supabase
      .from("pastoral_groups")
      .select(
        `
        id,
        groupCode:group_code,
        parentId:parent_id,
        groupType:group_type,
        name,
        slug,
        coordinator,
        image,
        numberImages:number_images,
        gallery,
        description,
        message,
        youtubePlaylist:youtube_playlist,
        sortOrder:sort_order
      `,
      )
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("id", { ascending: true });

    if (error) throw error;
    return (data as unknown as PastoralGroup[]) ?? [];
  },

  async getChoirsOnly(): Promise<PastoralGroup[]> {
    const all = await this.getAll();
    return all.filter((g) => g.groupType === "coro");
  },

  async save(group: PastoralGroup) {
    const isChoir = group.groupType === "coro";
    const payload = {
      group_code: group.groupCode.trim(),
      parent_id: group.parentId || null,
      group_type: group.groupType,
      is_choir: isChoir,
      name: group.name.trim(),
      slug: group.slug.trim(),
      coordinator: group.coordinator?.trim() || null,
      image: group.image?.trim() || null,
      number_images: Number(group.numberImages) || 0,
      gallery: group.gallery ?? [],
      description: group.description?.trim() || null,
      message: group.message?.trim() || null,
      youtube_playlist: isChoir ? group.youtubePlaylist?.trim() || null : null,
      sort_order: Number(group.sortOrder) || 1,
      is_active: true,
    };

    if (group.id) {
      const { error } = await supabase
        .from("pastoral_groups")
        .update(payload)
        .eq("id", group.id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from("pastoral_groups").insert(payload);
      if (error) throw error;
    }
  },

  async remove(id: number) {
    const { error } = await supabase
      .from("pastoral_groups")
      .update({ is_active: false })
      .eq("id", id);
    if (error) throw error;
  },
};
