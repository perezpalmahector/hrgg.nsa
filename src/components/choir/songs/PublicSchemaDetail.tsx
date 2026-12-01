import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen, Calendar, ExternalLink, FileText, Music2, Users } from "lucide-react";
import { downloadSchemaWordDoc } from "@/services/utils/song-export.util";
import { schemasService } from "@/services/schemas.service";
import { mapSupabaseSongToDetailSong } from "@/services/utils/song-mapper.util";
import SongDetail, { type Song } from "@/components/choir/SongDetail";


export function PublicSchemaDetail() {
    const { slug } = useParams();
    const [schema, setSchema] = useState<any | null>(null);
    const [loading, setLoading] = useState(true);
    const [selectedSong, setSelectedSong] = useState<Song | null>(null);
    const [selectedMode, setSelectedMode] = useState<"lyrics" | "full">("full");

    useEffect(() => {
        if (!slug) return;
        setLoading(true);
        schemasService.getFullSchemaBySlug(slug).then(setSchema).finally(() => setLoading(false));
    }, [slug]);

    const mappedItems = useMemo(() => {
        if (!schema?.playlist_songs) return [];
        const choirId = schema.choir_group_id ?? undefined;
        return schema.playlist_songs
            .filter((item: any) => item.song)
            .map((item: any) => ({
                position: item.position,
                moment: item.liturgical_moment,
                song: mapSupabaseSongToDetailSong(item.song, choirId),
            }));
    }, [schema]);

    const allSongs = useMemo(() => mappedItems.map((i: any) => i.song), [mappedItems]);

    if (loading) {
        return <main className="min-h-[75vh] bg-slate-50 py-12 pt-28 text-center text-sm text-slate-400">Cargando esquema...</main>;
    }

    if (!schema) {
        return (
            <main className="min-h-[75vh] bg-slate-50 py-12 pt-28 text-center">
                <p className="text-sm text-slate-500">Esquema no encontrado.</p>
                <Link to="/esquemas" className="mt-3 inline-block text-xs font-semibold text-[#008da5] hover:underline">Volver a esquemas</Link>
            </main>
        );
    }

    return (
        <main className="min-h-[75vh] bg-slate-50 py-8 pt-24">
            <div className="mx-auto max-w-4xl px-4 sm:px-6">
                <div className="mb-6 flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#00a8c6]">Esquema Litúrgico</p>
                        <h1 className="mt-1 text-2xl font-bold text-slate-900">{schema.name}</h1>
                        <div className="mt-2.5 flex flex-wrap gap-2 text-xs font-semibold">
                            {schema.liturgical_season && (
                                <span className="inline-flex items-center gap-1 rounded-lg bg-[#00a8c6]/15 px-2.5 py-1 text-[#008da5]">
                                    <Calendar size={13} /> {schema.liturgical_season}
                                </span>
                            )}
                            {schema.scheme_year && (
                                <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-600">Ciclo {schema.scheme_year}</span>
                            )}
                            {(schema.choirGroup?.name || schema.choir_group_id) && (
                                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-700">
                                    <Users size={13} /> {schema.choirGroup?.name || "Coro asignado"}
                                </span>
                            )}
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() =>
                                downloadSchemaWordDoc({
                                    schemaName: schema.name,
                                    choirName: schema.choirGroup?.name,
                                    items: mappedItems,
                                })
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 sm:text-sm"
                        >
                            <FileText size={15} /> Descargar Word
                        </button>
                        <Link to="/esquemas" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 sm:text-sm">
                            <ArrowLeft size={15} /> Todos los esquemas
                        </Link>
                    </div>
                </div>

                <div className="space-y-3">
                    {mappedItems.map((item: any, idx: number) => (
                        <div key={`${item.song.id}-${idx}`} className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
                            <div className="min-w-0 flex-1">
                                {item.moment && (
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#008da5]">{item.moment}</span>
                                )}
                                <div className="mt-0.5 flex items-center gap-2">
                                    {item.song.tonality && (
                                        <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-extrabold text-slate-700">{item.song.tonality}</span>
                                    )}
                                    <h2 className="truncate text-base font-bold text-slate-900">{item.song.name}</h2>
                                </div>

                                {item.song.songlinks && item.song.songlinks.length > 0 && (
                                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                                        {item.song.songlinks.map((link: any) => (
                                            <a
                                                key={link.linkId}
                                                href={link.linkUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-[#00a8c6] hover:bg-[#00a8c6]/10 hover:text-[#008da5]"
                                            >
                                                <ExternalLink size={12} />
                                                <span>{link.platformName}</span>
                                            </a>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5 sm:border-t-0 sm:pt-0">
                                <button type="button" onClick={() => { setSelectedSong(item.song); setSelectedMode("lyrics"); }} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 sm:flex-initial">
                                    <BookOpen size={14} /> Letra
                                </button>
                                <button type="button" onClick={() => { setSelectedSong(item.song); setSelectedMode("full"); }} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#00a8c6] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#008da5] sm:flex-initial">
                                    <Music2 size={14} /> Voces y Arreglos
                                </button>
                            </div>
                        </div>
                    ))}
                </div>

                {selectedSong && (
                    <SongDetail
                        song={selectedSong}
                        songs={allSongs}
                        mode={selectedMode}
                        choirName={schema.choirGroup?.name}
                        onClose={() => setSelectedSong(null)}
                        onNavigate={(nextSong, nextMode) => { setSelectedSong(nextSong); setSelectedMode(nextMode); }}
                    />
                )}

            </div>
        </main>
    );
}

export default PublicSchemaDetail;
