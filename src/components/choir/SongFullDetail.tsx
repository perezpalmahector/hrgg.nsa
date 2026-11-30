import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { songsService } from "@/services/songs.service";
import { supabase } from "@/services/supabaseClient";
import type { Song } from "@/services/models/music.model";

export function SongFullDetail() {
    const { id } = useParams();

    const [song, setSong] = useState<Song | null>(null);
    const [versions, setVersions] = useState<any[]>([]);
    const [isAdmin, setIsAdmin] = useState(false);

    const [showH, setShowH] = useState(true);
    const [showM, setShowM] = useState(true);
    const [showL, setShowL] = useState(true);

    useEffect(() => {
        supabase.auth.getSession().then(({ data }) => setIsAdmin(!!data.session));

        if (!id) return;
        songsService.getSongById(Number(id)).then(loaded => {
            setSong(loaded);
            if (loaded.masterId) {
                songsService.getSongVersions(loaded.masterId).then(setVersions);
            } else {
                setVersions([]);
            }
        });
    }, [id]);

    const buildSegments = (fullText: string, voices: any[]) => {
        const sorted = [...voices].sort((a, b) => a.startIndex - b.startIndex);
        const segments: any[] = [];
        let cursor = 0;

        for (const v of sorted) {
            if (v.startIndex > cursor) {
                segments.push({ text: fullText.slice(cursor, v.startIndex) });
            }
            segments.push({
                text: fullText.slice(v.startIndex, v.endIndex),
                voiceName: v.voicePart?.name,
                colorHex: v.voicePart?.colorHex || "#3B82F6"
            });
            cursor = v.endIndex;
        }
        if (cursor < fullText.length) {
            segments.push({ text: fullText.slice(cursor) });
        }
        return segments;
    };

    if (!song) return <div className="p-6 pt-24 text-center text-gray-500">Cargando canto...</div>;

    return (
        <div className="max-w-4xl mx-auto p-4 sm:p-6 pt-24">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-4 mb-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold">{song.name}</h1>
                    <p className="text-sm text-gray-600">
                        {song.authors.map(a => a.name).join(", ")}
                    </p>
                    <div className="flex flex-wrap gap-2 mt-2 text-xs font-semibold">
                        <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded">Tono: {song.chord}</span>
                        {song.tempo && <span className="px-2 py-1 bg-gray-100 rounded">Tempo: {song.tempo} BPM</span>}
                        {song.capoTasto ? <span className="px-2 py-1 bg-amber-100 text-amber-800 rounded">Capo: Traste {song.capoTasto}</span> : null}
                    </div>
                </div>

                {isAdmin && (
                    <Link to={`/admin-songs/edit/${song.id}`} className="px-3 py-1.5 bg-gray-800 text-white rounded text-sm">
                        ✏️ Editar Canto
                    </Link>
                )}
            </div>

            {versions.length > 1 && (
                <div className="flex flex-wrap items-center gap-2 mb-4 p-2 bg-gray-50 rounded border text-xs">
                    <span className="font-semibold text-gray-600">Versiones:</span>
                    {versions.map(v => (
                        <Link key={v.id} to={`/song/${v.id}`}
                            className={`px-2.5 py-1 rounded border ${v.id === song.id ? "bg-blue-600 text-white" : "bg-white"}`}>
                            {v.name} ({v.chord})
                        </Link>
                    ))}
                </div>
            )}

            <div className="flex flex-wrap gap-4 mb-6 p-3 bg-slate-50 rounded-lg border text-sm">
                <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={showH} onChange={() => setShowH(!showH)} />
                    <span className="font-semibold text-blue-700">Acordes (H)</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={showM} onChange={() => setShowM(!showM)} />
                    <span className="font-semibold text-purple-700">Melodía (M)</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={showL} onChange={() => setShowL(!showL)} />
                    <span className="font-semibold text-gray-800">Letra (L)</span>
                </label>
            </div>

            <div className="space-y-6">
                {song.sections?.map(sec => (
                    <div key={sec.id} className={`pl-3 border-l-4 ${sec.typeSectionId === 4 ? "border-blue-600" : "border-gray-300"}`}>
                        <div className="text-xs font-bold uppercase text-gray-500 mb-1">
                            [{sec.type?.shortName}{sec.sectionNumber}] {sec.type?.name}
                        </div>
                        <div className="overflow-x-auto">
                            {sec.details.map(det => {
                                if ((det.typeDetailId === 1 && !showH) || (det.typeDetailId === 2 && !showM) || (det.typeDetailId === 3 && !showL)) {
                                    return null;
                                }
                                return (
                                    <div key={det.id} className={`font-mono text-sm sm:text-base whitespace-pre leading-snug ${det.typeDetailId === 1 ? "text-blue-700 font-bold" :
                                            det.typeDetailId === 2 ? "text-purple-700" : "text-gray-900 mb-1"
                                        }`}>
                                        {det.typeDetailId === 3 && det.voices?.length ? (
                                            buildSegments(det.songText, det.voices).map((seg, i) =>
                                                seg.voiceName ? (
                                                    <span key={i} className="px-1 rounded font-semibold"
                                                        style={{ backgroundColor: `${seg.colorHex}25`, borderBottom: `2px solid ${seg.colorHex}` }}>
                                                        <sup className="text-[10px] font-bold" style={{ color: seg.colorHex }}>[{seg.voiceName}]</sup>
                                                        {seg.text}
                                                    </span>
                                                ) : <span key={i}>{seg.text}</span>
                                            )
                                        ) : det.songText}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                ))}
            </div>

            {song.tabs?.length ? (
                <div className="mt-8 space-y-4">
                    <h3 className="font-bold text-lg">🎸 Tablaturas</h3>
                    {song.tabs.map(tab => (
                        <div key={tab.id} className="rounded-lg bg-slate-900 text-amber-300 p-4">
                            <div className="text-xs text-slate-400 mb-2">{tab.instrument} — {tab.tuning}</div>
                            <pre className="font-mono text-xs sm:text-sm overflow-x-auto whitespace-pre">{tab.tabContent}</pre>
                        </div>
                    ))}
                </div>
            ) : null}

            {song.links?.length ? (
                <div className="mt-8 pt-4 border-t flex flex-wrap gap-2">
                    {song.links.map(link => (
                        <a key={link.id} href={link.linkUrl} target="_blank" rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded border text-sm font-medium hover:bg-gray-100">
                            {link.platformName} ↗
                        </a>
                    ))}
                </div>
            ) : null}
        </div>
    );
}

export default SongFullDetail;
