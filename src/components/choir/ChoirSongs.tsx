import { useEffect, useMemo, useState } from "react";
import { parishData } from "@/services/parishData";
import schemasData from "@/data/schemas.json";
import { schemasService } from "@/services/schemas.service";
import { schedulesService } from "@/services/schedules.service";
import { mapSupabaseSongToDetailSong } from "@/services/utils/song-mapper.util";

import ChoirHeader from "@/components/choir/ChoirHeader";
import SongList from "@/components/choir/SongList";
import SongDetail, { type Song } from "@/components/choir/SongDetail";

import "@/components/choir/choir-songs.css";

type ChoirConfig = {
    choirId: number;
    slugPlayList?: string;
    exceptions?: {
        validFrom: string;
        validTo: string;
        choirId: number;
        slugPlayList?: string;
    }[];
};

type Schedule = {
    serviceHourId: number;
    placeId: number;
    dayName: string;
    startHour: string;
    endHour?: string;
    choir?: ChoirConfig;
};

type Schema = {
    playId: number;
    slugPlayList: string;
    name: string;
    songs: { id: number; slug: string; name: string }[];
};

type Place = {
    placeId: number;
    placeName?: string;
};

function getEffectiveChoirConfig(config?: ChoirConfig): ChoirConfig | undefined {
    if (!config) return undefined;
    const today = new Date().toISOString().slice(0, 10);
    const exception = config.exceptions?.find(
        (item) => today >= item.validFrom && today <= item.validTo
    );
    if (!exception) return config;
    return {
        ...config,
        choirId: exception.choirId,
        slugPlayList: exception.slugPlayList ?? config.slugPlayList,
    };
}

export function ChoirSongs() {
    const pathParts = window.location.pathname.split("/").filter(Boolean);
    const serviceHourId = Number(pathParts[pathParts.length - 1]);

    const [selectedSong, setSelectedSong] = useState<Song | null>(null);
    const [selectedMode, setSelectedMode] = useState<"lyrics" | "full">("lyrics");

    const [dbSchedule, setDbSchedule] = useState<Schedule | null>(null);
    const [dbChoir, setDbChoir] = useState<any | null>(null);
    const [dbCelebrationName, setDbCelebrationName] = useState<string | null>(null);
    const [dbSongs, setDbSongs] = useState<Song[] | null>(null);

    const services = parishData.services as {
        serviceId: number;
        serviceName: string;
        schedules: Schedule[];
    }[];
    const places = parishData.places as Place[];
    const schemas = schemasData as Schema[];

    const localSchedule = useMemo(() => {
        for (const service of services) {
            const found = service.schedules.find(
                (item) => item.serviceHourId === serviceHourId
            );
            if (found) return found;
        }
        return undefined;
    }, [services, serviceHourId]);

    useEffect(() => {
        setDbSchedule(null);
        setDbChoir(null);
        if (!serviceHourId) return;

        Promise.all([
            schedulesService.getScheduleById(serviceHourId),
            schedulesService.getChoirs(),
        ])
            .then(([row, allChoirs]: [any, any[]]) => {
                if (!row) return;
                const today = new Date().toISOString().slice(0, 10);
                const exc = (row.exceptions ?? []).find(
                    (ex: any) => today >= ex.validFrom && today <= ex.validTo
                );
                const effectiveId = exc?.choirId ?? row.choirId;

                setDbSchedule({
                    serviceHourId: row.id,
                    placeId: row.placeId,
                    dayName: row.dayName,
                    startHour: row.startHour,
                    endHour: row.endHour ?? undefined,
                    choir:
                        row.choirId || row.playlistSlug
                            ? {
                                choirId: row.choirId ?? 0,
                                slugPlayList: row.playlistSlug ?? undefined,
                                exceptions: (row.exceptions ?? []).map((ex: any) => ({
                                    validFrom: ex.validFrom,
                                    validTo: ex.validTo,
                                    choirId: ex.choirId ?? row.choirId ?? 0,
                                    slugPlayList: ex.playlistSlug,
                                })),
                            }
                            : undefined,
                });

                const matchedChoir =
                    row.choir?.choirId === effectiveId
                        ? row.choir
                        : allChoirs.find((c) => c.choirId === effectiveId);

                if (matchedChoir) setDbChoir(matchedChoir);
            })
            .catch(() => { });
    }, [serviceHourId]);
    const schedule = dbSchedule ?? localSchedule;
    const effectiveChoir = getEffectiveChoirConfig(schedule?.choir);

    const choir =
        dbChoir && dbChoir.choirId === effectiveChoir?.choirId
            ? dbChoir
            : parishData.choirs.find((item) => item.choirId === effectiveChoir?.choirId);

    const playlistSlug = effectiveChoir?.slugPlayList;

    useEffect(() => {
        setDbSongs(null);
        setDbCelebrationName(null);
        if (!playlistSlug) return;

        schemasService
            .getFullSchemaBySlug(playlistSlug)
            .then((res) => {
                if (res) {
                    setDbCelebrationName(res.name);
                    const mapped = (res.playlist_songs ?? [])
                        .map((ps: any) => ps.song)
                        .filter(Boolean)
                        .map((s: any) => mapSupabaseSongToDetailSong(s, choir?.choirId));
                    setDbSongs(mapped);
                }
            })
            .catch(async () => {
                const basic = await schemasService.getSchemaBySlug(playlistSlug).catch(() => null);
                if (basic) {
                    setDbCelebrationName(basic.name);
                    setDbSongs(
                        basic.items
                            .map((it: any) => it.song)
                            .filter(Boolean)
                            .map((s: any) => ({
                                id: s.id,
                                slug: s.slug,
                                name: s.name,
                                chord: s.chord,
                                tonality: s.chord,
                                authors: s.authors ?? [],
                                sections: [],
                            }))
                    );
                }
            });
    }, [playlistSlug, choir?.choirId]);

    const fallbackSchema = schemas.find(
        (item) => item.slugPlayList === playlistSlug
    );

    const songs = useMemo<Song[]>(() => {
        if (dbSongs && dbSongs.length > 0) return dbSongs;
        if (!fallbackSchema?.songs) return [];
        const allSongs = parishData.songs as unknown as Song[];
        return fallbackSchema.songs
            .map((schemaSong) =>
                allSongs.find(
                    (song) => song.slug === schemaSong.slug || song.id === schemaSong.id
                )
            )
            .filter((song): song is Song => song !== undefined);
    }, [dbSongs, fallbackSchema]);

    const place = places.find((item) => item.placeId === schedule?.placeId);

    const handleSelectSong = (song: Song, mode: "lyrics" | "full") => {
        setSelectedSong(song);
        setSelectedMode(mode);
    };

    const handleNavigate = (song: Song, mode: "lyrics" | "full") => {
        setSelectedSong(song);
        setSelectedMode(mode);
    };

    if (!schedule) {
        return (
            <main className="choir-songs-page">
                <div className="choir-songs-container">
                    <div className="choir-songs-error">
                        <h1>Celebración no encontrada</h1>
                        <p>No se encontró el horario solicitado.</p>
                    </div>
                </div>
            </main>
        );
    }

    return (
        <main className="choir-songs-page">
            <div className="choir-songs-container">
                <ChoirHeader
                    choir={choir}
                    dayName={schedule.dayName}
                    startHour={schedule.startHour}
                    endHour={schedule.endHour}
                    placeName={place?.placeName}
                    celebrationName={dbCelebrationName ?? fallbackSchema?.name}
                />

                <div className="choir-songs-content">
                    <SongList
                        songs={songs as any}
                        selectedSongId={selectedSong?.id}
                        selectedMode={selectedMode}
                        onSelectSong={handleSelectSong as any}
                    />
                </div>

                {selectedSong && (
                    <SongDetail
                        song={selectedSong}
                        songs={songs}
                        mode={selectedMode}
                        choirName={choir?.choirName}
                        onClose={() => setSelectedSong(null)}
                        onNavigate={handleNavigate}
                    />
                )}
            </div>
        </main>
    );
}

export default ChoirSongs;
