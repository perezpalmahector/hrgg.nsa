export interface Author {
  id?: number;
  name: string;
}

export interface Category {
  id: number;
  name: string;
  parentTypeId?: number | null;
  levelNumber: number;
}

export interface VoicePart {
  id: number;
  name: string;
  colorHex: string;
  isSoloist: boolean;
}

export interface DetailVoice {
  id?: number;
  voicePartId: number;
  choirId?: number | null;
  arrangementName?: string | null;
  voicePart?: VoicePart;
  startIndex: number;
  endIndex: number;
  notes?: string;
}

export interface SongArrangement {
  id?: number;
  tempId?: string;
  songId?: number;
  choirId?: number | null;
  name: string;
  description?: string;
  isDefault?: boolean;
}

export interface SongDetailLine {
  id?: number;
  typeDetailId: 1 | 2 | 3 | 4; // 1 = Harmony (H), 2 = Melody (M), 3 = Lyric (L), 4 = Arrangement (A)
  arrangementId?: number | null;
  arrangementTempId?: string | null;
  lineOrder: number;
  songText: string;
  voices?: DetailVoice[];
  noteDurations?: number[] | null;
}

export interface SongSection {
  id?: number;
  typeSectionId: number;
  sectionNumber: number;
  sectionOrder: number;
  type?: { id: number; name: string; shortName: string };
  details: SongDetailLine[];
}

export interface SongTab {
  id?: number;
  instrument: string;
  tuning?: string;
  tabContent: string;
  tabOrder: number;
}

export interface SongLink {
  id?: number;
  platformName: string;
  linkUrl: string;
  priority: number;
}

export interface Song {
  id: number;
  masterId?: number | null;
  slug: string;
  name: string;
  chord: string;
  tempo?: number | null;
  metricId: number;
  capoTasto?: number | null;
  isRepeatVerse: boolean;
  isStrophic: boolean;
  isActive: boolean;
  authors: Author[];
  categories?: Category[];
  arrangements?: SongArrangement[];
  sections?: SongSection[];
  tabs?: SongTab[];
  links?: SongLink[];
  melodyNoteDuration?: number;
}

export interface PlaylistItem {
  id?: number;
  position: number;
  liturgicalMoment?: string;
  song: Song;
}

export interface Playlist {
  playId: number;
  slugPlayList: string;
  name: string;
  items: PlaylistItem[];
}
