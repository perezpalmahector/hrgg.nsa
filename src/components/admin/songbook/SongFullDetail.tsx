import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Edit3, ExternalLink, Guitar } from "lucide-react";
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
    const [showA, setShowA] = useState(true);
    const [showL, setShowL] = useState(true);
    const [selectedArrangementId, setSelectedArrangementId] = useState<number | "all">("all");

    useEffect(() => {
        supabase.auth.getSession().then(({ data }) => setIsAdmin(!!data.session));

        if (!id) return;
        songsService.getSongById(Number(id)).then(loaded => {
            setSong(loaded);
            const defaultArr = loaded.arrangements?.find(a => a.isDefault) ?? loaded.arrangements?.at(0);
            setSelectedArrangementId(defaultArr?.id ?? "all");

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
                colorHex: v.voicePart?.colorHex || "#00a8c6"
            });
            cursor = v.endIndex;
        }
        if (cursor < fullText.length) {
            segments.push({ text: fullText.slice(cursor) });
        }
        return segments;
    };

    if (!song) {
        return (
            <main className="min-h-[75vh] bg-slate-50 py-12 pt-28 text-center text-sm text-slate-400">
                Cargando canto...
            </main>
        );
    }

    return (
        <main className="min-h-[75vh] bg-slate-50 py-8 pt-24">
            <div className="mx-auto max-w-4xl px-4 sm:px-6">
                <div className="mb-6 flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
                    <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#00a8c6]">
                            Ministerio de Música
                        </p>
                        <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
                            {song.name}
                        </h1>
                        {song.authors.length > 0 && (
                            <p className="mt-0.5 text-sm text-slate-500">
                                {song.authors.map(a => a.name).join(", ")}
                            </p>
                        )}
                        <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
                            <span className="rounded-lg bg-[#00a8c6]/15 px-2.5 py-1 font-extrabold text-[#008da5]">
                                Tono: {song.chord}
                            </span>
                            {song.tempo && (
                                <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-600">
                                    Tempo: {song.tempo} BPM
                                </span>
                            )}
                            {song.capoTasto ? (
                                <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-amber-800 border border-amber-200">
                                    Capo: Traste {song.capoTasto}
                                </span>
                            ) : null}
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            to="/songs"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 sm:text-sm"
                        >
                            <ArrowLeft size={15} /> Cancionero
                        </Link>
                        {isAdmin && (
                            <Link
                                to={`/admin-songs/edit/${song.id}`}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 sm:text-sm"
                            >
                                <Edit3 size={15} /> Editar Canto
                            </Link>
                        )}
                    </div>
                </div>
                {versions.length > 1 && (
                    <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs shadow-xs">
                        <span className="font-bold uppercase tracking-wider text-slate-500">Versiones:</span>
                        {versions.map(v => (
                            <Link
                                key={v.id}
                                to={`/song/${v.id}`}
                                className={`rounded-xl px-3 py-1.5 font-semibold transition ${v.id === song.id
                                    ? "bg-[#00a8c6] text-white"
                                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                                    }`}
                            >
                                {v.name} ({v.chord})
                            </Link>
                        ))}
                    </div>
                )}

                {song.arrangements && song.arrangements.length > 0 && (
                    <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-emerald-200 bg-white p-3.5 text-xs shadow-xs">
                        <span className="font-bold uppercase tracking-wider text-emerald-700">Versión de Arreglo:</span>
                        <button
                            type="button"
                            onClick={() => setSelectedArrangementId("all")}
                            className={`rounded-xl px-3 py-1.5 font-semibold transition ${selectedArrangementId === "all"
                                ? "bg-emerald-600 text-white"
                                : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                                }`}
                        >
                            Todos
                        </button>
                        {song.arrangements.map(arr => (
                            <button
                                key={arr.id}
                                type="button"
                                onClick={() => setSelectedArrangementId(arr.id!)}
                                className={`rounded-xl px-3 py-1.5 font-semibold transition ${selectedArrangementId === arr.id
                                    ? "bg-emerald-600 text-white"
                                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                                    }`}
                            >
                                {arr.name}
                            </button>
                        ))}
                    </div>
                )}

                <div className="mb-6 flex flex-wrap gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-sm shadow-xs">
                    <label className="flex cursor-pointer items-center gap-2">
                        <input type="checkbox" checked={showH} onChange={() => setShowH(!showH)} className="accent-[#00a8c6]" />
                        <span className="font-semibold text-[#008da5]">Acordes (H)</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                        <input type="checkbox" checked={showM} onChange={() => setShowM(!showM)} className="accent-purple-600" />
                        <span className="font-semibold text-purple-700">Melodía (M)</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                        <input type="checkbox" checked={showA} onChange={() => setShowA(!showA)} className="accent-emerald-600" />
                        <span className="font-semibold text-emerald-700">Arreglos (A)</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                        <input type="checkbox" checked={showL} onChange={() => setShowL(!showL)} className="accent-slate-800" />
                        <span className="font-semibold text-slate-800">Letra (L)</span>
                    </label>
                </div>
                {versions.length > 1 && (
                    <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs shadow-xs">
                        <span className="font-bold uppercase tracking-wider text-slate-500">Versiones:</span>
                        {versions.map(v => (
                            <Link
                                key={v.id}
                                to={`/song/${v.id}`}
                                className={`rounded-xl px-3 py-1.5 font-semibold transition ${v.id === song.id
                                    ? "bg-[#00a8c6] text-white"
                                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                                    }`}
                            >
                                {v.name} ({v.chord})
                            </Link>
                        ))}
                    </div>
                )}

                {song.arrangements && song.arrangements.length > 0 && (
                    <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-emerald-200 bg-white p-3.5 text-xs shadow-xs">
                        <span className="font-bold uppercase tracking-wider text-emerald-700">Versión de Arreglo:</span>
                        <button
                            type="button"
                            onClick={() => setSelectedArrangementId("all")}
                            className={`rounded-xl px-3 py-1.5 font-semibold transition ${selectedArrangementId === "all"
                                ? "bg-emerald-600 text-white"
                                : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                                }`}
                        >
                            Todos
                        </button>
                        {song.arrangements.map(arr => (
                            <button
                                key={arr.id}
                                type="button"
                                onClick={() => setSelectedArrangementId(arr.id!)}
                                className={`rounded-xl px-3 py-1.5 font-semibold transition ${selectedArrangementId === arr.id
                                    ? "bg-emerald-600 text-white"
                                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                                    }`}
                            >
                                {arr.name}
                            </button>
                        ))}
                    </div>
                )}

                <div className="mb-6 flex flex-wrap gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-sm shadow-xs">
                    <label className="flex cursor-pointer items-center gap-2">
                        <input type="checkbox" checked={showH} onChange={() => setShowH(!showH)} className="accent-[#00a8c6]" />
                        <span className="font-semibold text-[#008da5]">Acordes (H)</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                        <input type="checkbox" checked={showM} onChange={() => setShowM(!showM)} className="accent-purple-600" />
                        <span className="font-semibold text-purple-700">Melodía (M)</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                        <input type="checkbox" checked={showA} onChange={() => setShowA(!showA)} className="accent-emerald-600" />
                        <span className="font-semibold text-emerald-700">Arreglos (A)</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                        <input type="checkbox" checked={showL} onChange={() => setShowL(!showL)} className="accent-slate-800" />
                        <span className="font-semibold text-slate-800">Letra (L)</span>
                    </label>
                </div>
                <div className="space-y-4">
                    {song.sections?.map(sec => (
                        <div
                            key={sec.id}
                            className={`rounded-2xl border bg-white p-4 shadow-xs sm:p-5 ${sec.typeSectionId === 4 ? "border-l-4 border-l-[#00a8c6] border-slate-200" : "border-slate-200"
                                }`}
                        >
                            <div className="mb-2 text-[11px] font-bold uppercase tracking-[0.15em] text-slate-400">
                                [{sec.type?.shortName}{sec.sectionNumber}] {sec.type?.name}
                            </div>
                            <div className="overflow-x-auto">
                                {sec.details.map(det => {
                                    if (
                                        (det.typeDetailId === 1 && !showH) ||
                                        (det.typeDetailId === 2 && !showM) ||
                                        (det.typeDetailId === 3 && !showL) ||
                                        (det.typeDetailId === 4 && (!showA || (selectedArrangementId !== "all" && det.arrangementId !== selectedArrangementId)))
                                    ) {
                                        return null;
                                    }

                                    const arrBadge = det.typeDetailId === 4
                                        ? song.arrangements?.find(a => a.id === det.arrangementId)?.name
                                        : null;

                                    return (
                                        <div
                                            key={det.id}
                                            className={`whitespace-pre font-mono text-sm leading-snug sm:text-base ${det.typeDetailId === 1
                                                ? "font-bold text-[#008da5]"
                                                : det.typeDetailId === 2
                                                    ? "text-purple-700"
                                                    : det.typeDetailId === 4
                                                        ? "font-medium text-emerald-700"
                                                        : "mb-1.5 text-slate-900"
                                                }`}
                                        >
                                            {arrBadge && selectedArrangementId === "all" && (
                                                <span className="mr-2 rounded bg-emerald-100 px-1.5 py-0.5 font-sans text-[10px] font-bold text-emerald-800">
                                                    {arrBadge}
                                                </span>
                                            )}
                                            {det.typeDetailId === 3 && det.voices?.length ? (
                                                buildSegments(det.songText, det.voices).map((seg, i) =>
                                                    seg.voiceName ? (
                                                        <span
                                                            key={i}
                                                            className="rounded px-1 font-semibold"
                                                            style={{ backgroundColor: `${seg.colorHex}25`, borderBottom: `2px solid ${seg.colorHex}` }}
                                                        >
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
                    <div className="mt-6 space-y-3">
                        <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                            <Guitar size={18} className="text-[#00a8c6]" /> Tablaturas
                        </h3>
                        {song.tabs.map(tab => (
                            <div key={tab.id} className="rounded-2xl bg-slate-900 p-4 text-amber-300 shadow-xs">
                                <div className="mb-2 text-xs font-medium text-slate-400">{tab.instrument} — {tab.tuning}</div>
                                <pre className="overflow-x-auto whitespace-pre font-mono text-xs sm:text-sm">{tab.tabContent}</pre>
                            </div>
                        ))}
                    </div>
                ) : null}

                {song.links?.length ? (
                    <div className="mt-6 flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                        {song.links.map(link => (
                            <a
                                key={link.id}
                                href={link.linkUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-[#00a8c6] hover:text-[#008da5]"
                            >
                                {link.platformName} <ExternalLink size={14} />
                            </a>
                        ))}
                    </div>
                ) : null}
            </div>
        </main>
    );
}

export default SongFullDetail;
