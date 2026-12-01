import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ClipboardPaste, Save, Plus, Trash2, Mic, Layers, UserPlus, Check, Edit2, X } from "lucide-react";
import { songsService } from "@/services/songs.service";
import { supabase } from "@/services/supabaseClient";
import { parishData } from "@/services/parishData";
import { parseRawSongText } from "@/services/utils/song-parser.util";
import {
    extractMelodyNotes,
    playMelodyLine,
    playSingleMelodyNote,
} from "@/services/utils/melody-player.util";
import { VoiceAssigner } from "./VoiceAssigner";
import type { SongSection, SongTab, SongLink, SongArrangement } from "@/services/models/music.model";

export function SongForm() {
    const { id } = useParams();
    const navigate = useNavigate();
    const lineRefs = useRef<Record<string, HTMLInputElement | null>>({});

    const [slug, setSlug] = useState("");
    const [name, setName] = useState("");
    const [chord, setChord] = useState("C");
    const [tempo, setTempo] = useState<number | "">("");
    const [metricId, setMetricId] = useState(1);
    const [capoTasto, setCapoTasto] = useState<number | "">("");
    const [isRepeatVerse, setIsRepeatVerse] = useState(false);
    const [isStrophic, setIsStrophic] = useState(true);
    const [melodyNoteDuration, setMelodyNoteDuration] = useState<number>(0.3);
    const [masterId, setMasterId] = useState<number | null>(null);

    const [selectedAuthorIds, setSelectedAuthorIds] = useState<number[]>([]);
    const [authorToAddId, setAuthorToAddId] = useState<number | "">("");
    const [newAuthorName, setNewAuthorName] = useState("");
    const [editingAuthorId, setEditingAuthorId] = useState<number | null>(null);
    const [editingAuthorName, setEditingAuthorName] = useState("");
    const [savingAuthor, setSavingAuthor] = useState(false);

    const [selectedCategoryIds, setSelectedCategoryIds] = useState<number[]>([]);
    const [arrangements, setArrangements] = useState<SongArrangement[]>([]);
    const [activeArrangementKey, setActiveArrangementKey] = useState<string>("");
    const [sections, setSections] = useState<SongSection[]>([]);
    const [tabs, setTabs] = useState<SongTab[]>([]);
    const [links, setLinks] = useState<SongLink[]>([]);

    const [catalogs, setCatalogs] = useState<any>({
        authors: [], categories: [], sectionTypes: [], metrics: [], voices: [], masters: []
    });

    const [activeTab, setActiveTab] = useState<"sections" | "tabs" | "categories" | "links">("sections");
    const [showImporter, setShowImporter] = useState(false);
    const [rawImportText, setRawImportText] = useState("");
    const [loading, setLoading] = useState(false);

    const [playingMelodyKey, setPlayingMelodyKey] = useState<string | null>(null);
    const [stepMelodyState, setStepMelodyState] = useState<{ key: string; index: number } | null>(null);
    const stopMelodyRef = useRef<(() => void) | null>(null);

    const [voicePicker, setVoicePicker] = useState<{
        key: string; sIdx: number; dIdx: number; start: number; end: number; selectedText: string;
    } | null>(null);
    const [voiceError, setVoiceError] = useState<Record<string, string>>({});

    useEffect(() => {
        songsService.getCatalogs().then(setCatalogs);
        if (id) {
            songsService.getSongById(Number(id)).then((song: any) => {
                setSlug(song.slug);
                setName(song.name);
                setChord(song.chord);
                setTempo(song.tempo ?? "");
                setMetricId(song.metricId);
                setCapoTasto(song.capoTasto ?? "");
                setIsRepeatVerse(song.isRepeatVerse);
                setIsStrophic(song.isStrophic ?? song.is_strophic ?? true);
                setMelodyNoteDuration(Number(song.melodyNoteDuration ?? song.melody_note_duration ?? 0.3));
                setMasterId(song.masterId ?? null);
                setSelectedAuthorIds(song.authors.map((a: any) => a.id!));
                setSelectedCategoryIds((song.categories ?? []).map((c: any) => c.id));
                const loadedArrs = song.arrangements ?? [];
                setArrangements(loadedArrs);
                if (loadedArrs.length > 0) {
                    setActiveArrangementKey(String(loadedArrs.id ?? loadedArrs.tempId ?? ""));
                }
                setSections(song.sections ?? []);
                setTabs(song.tabs ?? []);
                setLinks(song.links ?? []);
            });
        }
    }, [id]);
    const handleAddExistingAuthor = () => {
        if (authorToAddId === "") return;
        const numId = Number(authorToAddId);
        if (!selectedAuthorIds.includes(numId)) {
            setSelectedAuthorIds(prev => [...prev, numId]);
        }
        setAuthorToAddId("");
    };

    const handleCreateAuthor = async () => {
        const trimmed = newAuthorName.trim();
        if (!trimmed) return;
        setSavingAuthor(true);
        try {
            const { data, error } = await supabase
                .from("authors")
                .insert({ name: trimmed })
                .select("id, name")
                .single();

            if (!error && data) {
                setCatalogs((prev: any) => ({
                    ...prev,
                    authors: [...(prev.authors ?? []), data].sort((a: any, b: any) =>
                        a.name.localeCompare(b.name, "es")
                    ),
                }));
                setSelectedAuthorIds(prev => (prev.includes(data.id) ? prev : [...prev, data.id]));
                setNewAuthorName("");
            }
        } finally {
            setSavingAuthor(false);
        }
    };

    const startEditingAuthor = (author: { id: number; name: string }) => {
        setEditingAuthorId(author.id);
        setEditingAuthorName(author.name);
    };

    const handleUpdateAuthorName = async (authorId: number) => {
        const trimmed = editingAuthorName.trim();
        if (!trimmed) return;
        setSavingAuthor(true);
        try {
            const { error } = await supabase
                .from("authors")
                .update({ name: trimmed })
                .eq("id", authorId);

            if (!error) {
                setCatalogs((prev: any) => ({
                    ...prev,
                    authors: (prev.authors ?? []).map((a: any) =>
                        a.id === authorId ? { ...a, name: trimmed } : a
                    ),
                }));
                setEditingAuthorId(null);
                setEditingAuthorName("");
            }
        } finally {
            setSavingAuthor(false);
        }
    };

    const handleRemoveAuthorFromSong = (authorId: number) => {
        setSelectedAuthorIds(prev => prev.filter(idItem => idItem !== authorId));
        if (editingAuthorId === authorId) {
            setEditingAuthorId(null);
        }
    };

    const handleImport = () => {
        const parsed = parseRawSongText(rawImportText);
        if (parsed.suggestedChord) setChord(parsed.suggestedChord);
        setSections(parsed.sections);
        setShowImporter(false);
        setRawImportText("");
    };
    const addArrangement = () => {
        const tempId = crypto.randomUUID();
        setArrangements(prev => [
            ...prev,
            {
                tempId,
                name: `Arreglo #${prev.length + 1}`,
                choirId: null,
                isDefault: prev.length === 0
            }
        ]);
        setActiveArrangementKey(tempId);
    };

    const removeArrangement = (idx: number) => {
        const target = arrangements[idx];
        const targetKey = String(target?.id ?? target?.tempId ?? "");
        setArrangements(prev => prev.filter((_, i) => i !== idx));
        setSections(prev =>
            prev.map(sec => ({
                ...sec,
                details: sec.details.filter(
                    d =>
                        d.typeDetailId !== 4 ||
                        String(d.arrangementId ?? d.arrangementTempId ?? "") !== targetKey
                )
            }))
        );
    };

    const addSection = () => {
        setSections(prev => [
            ...prev,
            { typeSectionId: 2, sectionNumber: prev.length + 1, sectionOrder: prev.length + 1, details: [] }
        ]);
    };

    const splitSectionFromLine = (sIdx: number, dIdx: number, newTypeSectionId: number) => {
        setSections(prev => {
            const currentSec = prev[sIdx];
            if (!currentSec) return prev;

            const stayDetails = currentSec.details.slice(0, dIdx);
            const movedDetails = currentSec.details.slice(dIdx);
            if (movedDetails.length === 0) return prev;

            const updatedCurrent = { ...currentSec, details: stayDetails };
            const newSection: SongSection = {
                typeSectionId: newTypeSectionId,
                sectionNumber: prev.length + 1,
                sectionOrder: sIdx + 2,
                details: movedDetails,
            };

            const copy = [...prev];
            copy.splice(sIdx, 1, updatedCurrent, newSection);
            return copy.map((sec, idx) => ({ ...sec, sectionOrder: idx + 1 }));
        });
    };

    const updateMelodyNoteDurationAt = (
        sIdx: number,
        dIdx: number,
        noteIdx: number,
        delta: number,
        totalNotes: number
    ) => {
        setSections(prev =>
            prev.map((sec, i) => {
                if (i !== sIdx) return sec;
                return {
                    ...sec,
                    details: sec.details.map((d, j) => {
                        if (j !== dIdx) return d;
                        const currentArr = Array.from({ length: totalNotes }, (_, idx) =>
                            typeof d.noteDurations?.[idx] === "number"
                                ? d.noteDurations[idx]
                                : melodyNoteDuration
                        );
                        const nextVal = Math.max(
                            0.05,
                            Math.min(3.0, Number((currentArr[noteIdx] + delta).toFixed(2)))
                        );
                        currentArr[noteIdx] = nextVal;
                        return { ...d, noteDurations: currentArr };
                    }),
                };
            })
        );
    };
    const addDetail = (sIdx: number, typeDetailId: 1 | 2 | 3 | 4) => {
        let selectedArr = arrangements.find(
            a => String(a.id ?? a.tempId) === activeArrangementKey
        );

        if (typeDetailId === 4 && !selectedArr) {
            const tempId = crypto.randomUUID();
            selectedArr = {
                tempId,
                name: "Arreglo Principal",
                choirId: null,
                isDefault: true
            };
            setArrangements(prev => [...prev, selectedArr!]);
            setActiveArrangementKey(tempId);
        }

        setSections(prev => prev.map((sec, i) =>
            i === sIdx ? {
                ...sec,
                details: [
                    ...sec.details,
                    {
                        typeDetailId,
                        arrangementId: typeDetailId === 4 ? (selectedArr?.id ?? null) : null,
                        arrangementTempId: typeDetailId === 4 ? (selectedArr?.tempId ?? null) : null,
                        lineOrder: sec.details.length + 1,
                        songText: "",
                        voices: []
                    }
                ]
            } : sec
        ));
    };

    const updateDetailText = (sIdx: number, dIdx: number, songText: string) => {
        setSections(prev => prev.map((sec, i) =>
            i === sIdx ? { ...sec, details: sec.details.map((d, j) => (j === dIdx ? { ...d, songText } : d)) } : sec
        ));
    };

    const updateDetailArrangement = (sIdx: number, dIdx: number, arrKey: string) => {
        const found = arrangements.find(a => String(a.id ?? a.tempId) === arrKey);
        setSections(prev => prev.map((sec, i) =>
            i === sIdx ? {
                ...sec,
                details: sec.details.map((d, j) =>
                    j === dIdx
                        ? {
                            ...d,
                            arrangementId: found?.id ?? null,
                            arrangementTempId: found?.tempId ?? null
                        }
                        : d
                )
            } : sec
        ));
    };

    const removeDetail = (sIdx: number, dIdx: number) => {
        setSections(prev => prev.map((sec, i) =>
            i === sIdx ? { ...sec, details: sec.details.filter((_, j) => j !== dIdx) } : sec
        ));
    };

    const openVoiceSelector = (key: string, sIdx: number, dIdx: number, text: string) => {
        const input = lineRefs.current[key];
        const start = input?.selectionStart ?? 0;
        const end = input?.selectionEnd ?? 0;
        if (end <= start) {
            setVoiceError({ [key]: "Primero selecciona con el cursor el fragmento de letra." });
            return;
        }
        setVoiceError({});
        setVoicePicker({ key, sIdx, dIdx, start, end, selectedText: text.slice(start, end) });
    };

    const applyVoicesToSelection = (
        selections: { voicePartId: number; choirId: number | null; arrangementName: string }[]
    ) => {
        if (!voicePicker) return;
        const { sIdx, dIdx, start, end } = voicePicker;
        setSections(prev => prev.map((sec, i) =>
            i === sIdx ? {
                ...sec,
                details: sec.details.map((d, j) =>
                    j === dIdx ? {
                        ...d,
                        voices: [
                            ...(d.voices ?? []),
                            ...selections.map(sel => ({
                                voicePartId: sel.voicePartId,
                                choirId: sel.choirId,
                                arrangementName: sel.arrangementName,
                                startIndex: start,
                                endIndex: end
                            }))
                        ]
                    } : d
                )
            } : sec
        ));
        setVoicePicker(null);
    };

    const removeVoiceTag = (sIdx: number, dIdx: number, vIdx: number) => {
        setSections(prev => prev.map((sec, i) =>
            i === sIdx ? {
                ...sec,
                details: sec.details.map((d, j) =>
                    j === dIdx ? { ...d, voices: (d.voices ?? []).filter((_, k) => k !== vIdx) } : d
                )
            } : sec
        ));
    };

    const handleSave = async () => {
        if (!name.trim()) return;
        setLoading(true);
        try {
            const generatedSlug = slug || crypto.randomUUID().replace(/-/g, "").substring(0, 12).toUpperCase();
            const normalizedSections = sections.map((s, sIdx) => ({
                ...s,
                sectionOrder: sIdx + 1,
                details: s.details.map((d, dIdx) => ({ ...d, lineOrder: dIdx + 1 }))
            }));

            const savedId = await songsService.saveFullSong({
                id: id ? Number(id) : undefined,
                masterId, slug: generatedSlug, name, chord,
                tempo: tempo === "" ? null : Number(tempo),
                metricId,
                capoTasto: capoTasto === "" ? null : Number(capoTasto),
                isRepeatVerse,
                isStrophic,
                melodyNoteDuration,
                authorIds: selectedAuthorIds,
                categoryIds: selectedCategoryIds,
                arrangements,
                sections: normalizedSections, tabs, links
            } as any);
            navigate(`/song/${savedId}`);
        } finally {
            setLoading(false);
        }
    };
    const selectedAuthorsList = selectedAuthorIds
        .map(aId => catalogs.authors.find((a: any) => a.id === aId))
        .filter(Boolean);

    const availableAuthorsToSelect = catalogs.authors.filter(
        (a: any) => !selectedAuthorIds.includes(a.id)
    );

    return (
        <main className="min-h-[75vh] bg-slate-50 py-8 pt-24">
            <div className="mx-auto max-w-5xl px-4 sm:px-6">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#00a8c6]">Ministerio de Música</p>
                        <h1 className="text-2xl font-bold text-slate-900">{id ? "Editar Canto" : "Nuevo Canto"}</h1>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Link to="/songs" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 sm:text-sm">
                            <ArrowLeft size={15} /> Cancionero
                        </Link>
                        <button type="button" onClick={() => setShowImporter(!showImporter)} className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 sm:text-sm">
                            <ClipboardPaste size={15} /> Importar (H.-/M.-/L.-)
                        </button>
                        <button type="button" onClick={handleSave} disabled={!name.trim() || loading} className="inline-flex items-center gap-1.5 rounded-xl bg-[#00a8c6] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#008da5] disabled:opacity-50 sm:text-sm">
                            <Save size={15} /> {loading ? "Guardando..." : "Guardar Canto"}
                        </button>
                    </div>
                </div>

                {showImporter && (
                    <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50/70 p-5 shadow-xs">
                        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-900">Pega el canto con prefijos H.-, M.-, L.-:</p>
                        <textarea value={rawImportText} onChange={e => setRawImportText(e.target.value)} rows={6} className="w-full rounded-xl border border-amber-200 bg-white p-3 font-mono text-xs focus:border-[#00a8c6] focus:outline-none" />
                        <div className="mt-3 flex justify-end gap-2">
                            <button type="button" onClick={() => setShowImporter(false)} className="rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-600">Cancelar</button>
                            <button type="button" onClick={handleImport} className="rounded-xl bg-amber-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-amber-700">Procesar Texto</button>
                        </div>
                    </div>
                )}

                <div className="mb-6 grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs md:grid-cols-4">
                    <div className="md:col-span-2">
                        <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">Nombre *</label>
                        <input value={name} onChange={e => setName(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm focus:border-[#00a8c6] focus:bg-white focus:outline-none" />
                    </div>
                    <div>
                        <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">Tono</label>
                        <input value={chord} onChange={e => setChord(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-bold text-[#008da5] focus:border-[#00a8c6] focus:bg-white focus:outline-none" />
                    </div>
                    <div>
                        <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">Versión de</label>
                        <select value={masterId ?? ""} onChange={e => setMasterId(e.target.value ? Number(e.target.value) : null)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                            <option value="">-- Canto independiente --</option>
                            {catalogs.masters.map((m: any) => <option key={m.id} value={m.id}>{m.canonical_name}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">Tempo (BPM)</label>
                        <input type="number" value={tempo} onChange={e => setTempo(e.target.value ? Number(e.target.value) : "")} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm" />
                    </div>
                    <div>
                        <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">Compás</label>
                        <select value={metricId} onChange={e => setMetricId(Number(e.target.value))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                            {catalogs.metrics.map((m: any) => <option key={m.id} value={m.id}>{m.name}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">Capotraste</label>
                        <input type="number" value={capoTasto} onChange={e => setCapoTasto(e.target.value ? Number(e.target.value) : "")} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm" />
                    </div>
                    <div>
                        <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">Duración nota melodía (seg)</label>
                        <input type="number" step="0.05" min="0.05" max="3" value={melodyNoteDuration} onChange={e => setMelodyNoteDuration(Math.max(0.05, Number(e.target.value) || 0.3))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm" />
                    </div>
                    <div className="flex flex-wrap items-center gap-6 pt-2 md:col-span-4">
                        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
                            <input type="checkbox" checked={isRepeatVerse} onChange={e => setIsRepeatVerse(e.target.checked)} className="accent-[#00a8c6]" />
                            Repetir Coro tras estrofa
                        </label>
                        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
                            <input type="checkbox" checked={isStrophic} onChange={e => setIsStrophic(e.target.checked)} className="accent-[#00a8c6]" />
                            Estrofas con misma melodía/armonía
                        </label>
                    </div>
                </div>
                <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <div className="mb-3 flex items-center gap-2">
                        <UserPlus size={16} className="text-[#008da5]" />
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                            Autores del Canto ({selectedAuthorsList.length})
                        </span>
                    </div>

                    {selectedAuthorsList.length > 0 ? (
                        <div className="mb-4 flex flex-wrap gap-2">
                            {selectedAuthorsList.map((author: any) => (
                                <div key={author.id} className="inline-flex items-center gap-1.5 rounded-xl border border-[#00a8c6]/30 bg-[#00a8c6]/10 px-3 py-1.5 text-xs font-semibold text-slate-800">
                                    {editingAuthorId === author.id ? (
                                        <>
                                            <input value={editingAuthorName} onChange={e => setEditingAuthorName(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); handleUpdateAuthorName(author.id); } }} className="w-40 rounded-lg border border-slate-300 bg-white px-2 py-0.5 text-xs focus:border-[#00a8c6] focus:outline-none" autoFocus />
                                            <button type="button" onClick={() => handleUpdateAuthorName(author.id)} disabled={savingAuthor} className="rounded p-1 text-emerald-700 hover:bg-emerald-100" title="Guardar nombre"><Check size={13} /></button>
                                            <button type="button" onClick={() => setEditingAuthorId(null)} className="rounded p-1 text-slate-500 hover:bg-slate-200" title="Cancelar"><X size={13} /></button>
                                        </>
                                    ) : (
                                        <>
                                            <span>{author.name}</span>
                                            <button type="button" onClick={() => startEditingAuthor(author)} className="ml-1 rounded p-1 text-slate-500 hover:bg-white hover:text-[#008da5]" title="Editar nombre del autor"><Edit2 size={12} /></button>
                                            <button type="button" onClick={() => handleRemoveAuthorFromSong(author.id)} className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-600" title="Quitar autor de este canto"><Trash2 size={12} /></button>
                                        </>
                                    )}
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="mb-3 text-xs text-slate-400">No hay autores asignados a este canto.</p>
                    )}

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="flex gap-2">
                            <select value={authorToAddId} onChange={e => setAuthorToAddId(e.target.value ? Number(e.target.value) : "")} className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 focus:border-[#00a8c6] focus:bg-white focus:outline-none sm:text-sm">
                                <option value="">Seleccionar autor existente...</option>
                                {availableAuthorsToSelect.map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
                            </select>
                            <button type="button" onClick={handleAddExistingAuthor} disabled={authorToAddId === ""} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 disabled:opacity-40"><Plus size={14} /> Agregar</button>
                        </div>

                        <div className="flex gap-2">
                            <input value={newAuthorName} onChange={e => setNewAuthorName(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); handleCreateAuthor(); } }} placeholder="O escribir nuevo autor..." className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-[#00a8c6] focus:bg-white focus:outline-none sm:text-sm" />
                            <button type="button" onClick={handleCreateAuthor} disabled={!newAuthorName.trim() || savingAuthor} className="inline-flex items-center gap-1 rounded-xl bg-[#00a8c6] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#008da5] disabled:opacity-40"><Plus size={14} /> Crear</button>
                        </div>
                    </div>
                </div>

                <div className="mb-6 rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <Layers size={16} className="text-emerald-600" />
                            <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">Versiones de Arreglos ({arrangements.length})</span>
                        </div>
                        <button type="button" onClick={addArrangement} className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"><Plus size={14} /> Nueva Versión de Arreglo</button>
                    </div>
                    {arrangements.length === 0 ? (
                        <p className="text-xs text-slate-500">Crea una versión de arreglo para añadir líneas de arreglo (A) independientes de la melodía (M).</p>
                    ) : (
                        <div className="space-y-2">
                            {arrangements.map((arr, idx) => {
                                const key = String(arr.id ?? arr.tempId ?? "");
                                return (
                                    <div key={key} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                                        <label className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-emerald-800">
                                            <input type="radio" name="activeArrangement" checked={activeArrangementKey === key} onChange={() => setActiveArrangementKey(key)} className="accent-emerald-600" /> Activa
                                        </label>
                                        <input value={arr.name} onChange={e => setArrangements(prev => prev.map((a, i) => i === idx ? { ...a, name: e.target.value } : a))} placeholder="Nombre del arreglo..." className="min-w-[180px] flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-emerald-500 focus:outline-none" />
                                        <select value={arr.choirId ?? ""} onChange={e => setArrangements(prev => prev.map((a, i) => i === idx ? { ...a, choirId: e.target.value ? Number(e.target.value) : null } : a))} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700">
                                            <option value="">Todos los coros</option>
                                            {parishData.choirs.map(c => <option key={c.choirId} value={c.choirId}>{c.choirName}</option>)}
                                        </select>
                                        <label className="flex cursor-pointer items-center gap-1 text-xs text-slate-600">
                                            <input type="checkbox" checked={Boolean(arr.isDefault)} onChange={e => setArrangements(prev => prev.map((a, i) => ({ ...a, isDefault: i === idx ? e.target.checked : false })))} className="accent-emerald-600" /> Predeterminado
                                        </label>
                                        <button type="button" onClick={() => removeArrangement(idx)} className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600" title="Eliminar versión de arreglo"><Trash2 size={14} /></button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                <div className="mb-6 flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
                    {(["sections", "tabs", "categories", "links"] as const).map(tab => (
                        <button key={tab} type="button" onClick={() => setActiveTab(tab)} className={`rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap transition sm:text-sm ${activeTab === tab ? "bg-[#00a8c6] text-white" : "text-slate-600 hover:bg-slate-100"}`}>
                            {tab === "sections" && `Secciones (${sections.length})`}
                            {tab === "tabs" && `Tablaturas (${tabs.length})`}
                            {tab === "categories" && `Categorías (${selectedCategoryIds.length})`}
                            {tab === "links" && `Enlaces (${links.length})`}
                        </button>
                    ))}
                </div>
                {activeTab === "sections" && (
                    <div className="space-y-4">
                        {sections.map((sec, sIdx) => (
                            <div key={sIdx} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                                <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                                    <div className="flex items-center gap-2">
                                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-600">#{sIdx + 1}</span>
                                        <select value={sec.typeSectionId} onChange={e => setSections(prev => prev.map((s, i) => i === sIdx ? { ...s, typeSectionId: Number(e.target.value) } : s))} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-semibold text-slate-800">
                                            {catalogs.sectionTypes.map((ts: any) => <option key={ts.id} value={ts.id}>{ts.name} ({ts.shortName})</option>)}
                                        </select>
                                    </div>
                                    <button type="button" onClick={() => setSections(prev => prev.filter((_, i) => i !== sIdx))} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600">
                                        <Trash2 size={14} /> Quitar sección
                                    </button>
                                </div>

                                <div className="space-y-2.5">
                                    {sec.details.map((det, dIdx) => {
                                        const key = `${sIdx}-${dIdx}`;
                                        const detArrKey = String(det.arrangementId ?? det.arrangementTempId ?? "");
                                        return (
                                            <div key={dIdx} className="space-y-1.5">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className={`w-8 rounded-lg py-1.5 text-center text-xs font-extrabold ${det.typeDetailId === 1 ? "bg-[#00a8c6]/15 text-[#008da5]" : det.typeDetailId === 2 ? "bg-purple-100 text-purple-700" : det.typeDetailId === 4 ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-700"}`}>
                                                        {det.typeDetailId === 1 ? "H" : det.typeDetailId === 2 ? "M" : det.typeDetailId === 4 ? "A" : "L"}
                                                    </span>

                                                    {det.typeDetailId === 4 && arrangements.length > 0 && (
                                                        <select value={detArrKey} onChange={e => updateDetailArrangement(sIdx, dIdx, e.target.value)} className="rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800">
                                                            {arrangements.map(a => <option key={String(a.id ?? a.tempId ?? "")} value={String(a.id ?? a.tempId ?? "")}>{a.name}</option>)}
                                                        </select>
                                                    )}

                                                    <input ref={el => { lineRefs.current[key] = el; }} value={det.songText} onChange={e => updateDetailText(sIdx, dIdx, e.target.value)} placeholder={det.typeDetailId === 4 ? "Notas, acordes o indicaciones..." : ""} className="min-w-[200px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-sm focus:border-[#00a8c6] focus:bg-white focus:outline-none" />

                                                    {det.typeDetailId === 3 && (
                                                        <button type="button" onClick={() => openVoiceSelector(key, sIdx, dIdx, det.songText)} className="inline-flex items-center gap-1 rounded-xl border border-[#00a8c6]/30 bg-[#00a8c6]/10 px-3 py-1.5 text-xs font-semibold text-[#008da5] hover:bg-[#00a8c6]/20">
                                                            <Mic size={14} /> Voz
                                                        </button>
                                                    )}

                                                    {dIdx > 0 && (
                                                        <select
                                                            value=""
                                                            onChange={e => {
                                                                if (e.target.value) {
                                                                    splitSectionFromLine(sIdx, dIdx, Number(e.target.value));
                                                                }
                                                            }}
                                                            title="Crear nueva sección desde esta línea hacia abajo"
                                                            className="rounded-xl border border-amber-200 bg-amber-50 px-2 py-1.5 text-xs font-semibold text-amber-800"
                                                        >
                                                            <option value="">✂ Dividir aquí...</option>
                                                            {catalogs.sectionTypes.map((ts: any) => (
                                                                <option key={ts.id} value={ts.id}>
                                                                    Nueva: {ts.name}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    )}

                                                    <button type="button" onClick={() => removeDetail(sIdx, dIdx)} title="Eliminar línea" className="rounded-xl border border-slate-200 p-1.5 text-slate-400 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600">
                                                        <Trash2 size={14} />
                                                    </button>
                                                </div>

                                                {det.typeDetailId === 2 && (() => {
                                                    const notes = extractMelodyNotes(det.songText);
                                                    if (notes.length === 0) return null;
                                                    const isPlaying = playingMelodyKey === key;

                                                    return (
                                                        <div className="ml-10 flex flex-wrap items-center gap-2 rounded-xl border border-purple-200 bg-purple-50/60 p-2 text-xs">
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    stopMelodyRef.current?.();
                                                                    setStepMelodyState(null);
                                                                    if (isPlaying) {
                                                                        setPlayingMelodyKey(null);
                                                                        return;
                                                                    }
                                                                    setPlayingMelodyKey(key);
                                                                    stopMelodyRef.current = playMelodyLine(
                                                                        det.songText,
                                                                        det.noteDurations,
                                                                        melodyNoteDuration,
                                                                        () => setPlayingMelodyKey(null)
                                                                    );
                                                                }}
                                                                className="rounded-lg bg-purple-700 px-2.5 py-1 font-bold text-white hover:bg-purple-800"
                                                            >
                                                                {isPlaying ? "■ Detener" : "▶ Línea"}
                                                            </button>

                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    stopMelodyRef.current?.();
                                                                    setPlayingMelodyKey(null);
                                                                    const nextIdx =
                                                                        stepMelodyState?.key === key
                                                                            ? (stepMelodyState.index + 1) % notes.length
                                                                            : 0;
                                                                    const dur = det.noteDurations?.[nextIdx] ?? melodyNoteDuration;
                                                                    playSingleMelodyNote(notes[nextIdx], dur);
                                                                    setStepMelodyState({ key, index: nextIdx });
                                                                }}
                                                                className="rounded-lg border border-purple-300 bg-white px-2.5 py-1 font-bold text-purple-800 hover:bg-purple-100"
                                                            >
                                                                ⏭ Nota ({stepMelodyState?.key === key ? `${stepMelodyState.index + 1}/${notes.length}` : `1/${notes.length}`})
                                                            </button>

                                                            <div className="flex flex-wrap gap-1.5">
                                                                {notes.map((n, nIdx) => {
                                                                    const dur = det.noteDurations?.[nIdx] ?? melodyNoteDuration;
                                                                    const isCurrentStep =
                                                                        stepMelodyState?.key === key && stepMelodyState.index === nIdx;
                                                                    return (
                                                                        <div
                                                                            key={nIdx}
                                                                            className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-0.5 font-mono ${isCurrentStep ? "border-purple-600 bg-purple-200" : "border-purple-200 bg-white"}`}
                                                                        >
                                                                            <span className="font-bold text-purple-900">{n}</span>
                                                                            <button type="button" onClick={() => updateMelodyNoteDurationAt(sIdx, dIdx, nIdx, -0.05, notes.length)} className="rounded bg-slate-100 px-1 font-bold text-slate-700 hover:bg-slate-200">-</button>
                                                                            <span className="text-[11px] text-slate-600">{dur.toFixed(2)}s</span>
                                                                            <button type="button" onClick={() => updateMelodyNoteDurationAt(sIdx, dIdx, nIdx, 0.05, notes.length)} className="rounded bg-slate-100 px-1 font-bold text-slate-700 hover:bg-slate-200">+</button>
                                                                        </div>
                                                                    );
                                                                })}
                                                            </div>
                                                        </div>
                                                    );
                                                })()}
                                                {voiceError[key] && <p className="pl-10 text-xs font-medium text-amber-700">{voiceError[key]}</p>}
                                                {det.voices && det.voices.length > 0 && (
                                                    <div className="flex flex-wrap gap-1.5 pl-10">
                                                        {det.voices.map((v: any, vIdx: number) => {
                                                            const vp = catalogs.voices.find((item: any) => item.id === v.voicePartId);
                                                            const ch = parishData.choirs.find((c) => c.choirId === v.choirId);
                                                            return (
                                                                <span key={vIdx} className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold" style={{ backgroundColor: `${vp?.colorHex || "#00a8c6"}20`, color: vp?.colorHex || "#008da5" }}>
                                                                    {v.arrangementName ? `[${v.arrangementName}] ` : ""}{vp?.name || "Voz"}{ch ? ` (${ch.choirName})` : ""}: "{det.songText.slice(v.startIndex, v.endIndex)}"
                                                                    <button type="button" onClick={() => removeVoiceTag(sIdx, dIdx, vIdx)} className="ml-1 hover:opacity-70">×</button>
                                                                </span>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                                {voicePicker?.key === key && (
                                                    <VoiceAssigner
                                                        selectedText={voicePicker.selectedText}
                                                        voices={catalogs.voices}
                                                        existingArrangements={Array.from(new Set([...arrangements.map(a => a.name), ...sections.flatMap(s => s.details.flatMap(d => (d.voices ?? []).map((v: any) => v.arrangementName).filter(Boolean)))]))}
                                                        onSelectVoices={applyVoicesToSelection}
                                                        onVoiceCreated={(nv) => setCatalogs((prev: any) => ({ ...prev, voices: [...prev.voices, nv] }))}
                                                        onClose={() => setVoicePicker(null)}
                                                    />
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>

                                <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                                    <button type="button" onClick={() => addDetail(sIdx, 1)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">+ Armonía (H)</button>
                                    <button type="button" onClick={() => addDetail(sIdx, 2)} className="rounded-xl border border-purple-200 bg-purple-50 px-3 py-1.5 text-xs font-semibold text-purple-700 hover:bg-purple-100">+ Melodía (M)</button>
                                    <button type="button" onClick={() => addDetail(sIdx, 4)} className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100">+ Arreglo (A)</button>
                                    <button type="button" onClick={() => addDetail(sIdx, 3)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">+ Letra (L)</button>
                                </div>
                            </div>
                        ))}
                        <button type="button" onClick={addSection} className="flex w-full items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-slate-200 bg-white py-3.5 text-sm font-semibold text-slate-600 transition hover:border-[#00a8c6] hover:text-[#008da5]">
                            <Plus size={16} /> Agregar Nueva Sección
                        </button>
                    </div>
                )}
                {activeTab === "tabs" && (
                    <div className="space-y-4">
                        {tabs.map((tab, tIdx) => (
                            <div key={tIdx} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                                <div className="mb-3 flex flex-wrap gap-2">
                                    <input value={tab.instrument} onChange={e => setTabs(prev => prev.map((t, i) => i === tIdx ? { ...t, instrument: e.target.value } : t))} placeholder="Instrumento" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm" />
                                    <input value={tab.tuning ?? ""} onChange={e => setTabs(prev => prev.map((t, i) => i === tIdx ? { ...t, tuning: e.target.value } : t))} placeholder="Afinación" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm" />
                                    <button type="button" onClick={() => setTabs(prev => prev.filter((_, i) => i !== tIdx))} className="ml-auto text-xs font-semibold text-red-600">Eliminar</button>
                                </div>
                                <textarea value={tab.tabContent} onChange={e => setTabs(prev => prev.map((t, i) => i === tIdx ? { ...t, tabContent: e.target.value } : t))} rows={5} className="w-full rounded-xl bg-slate-900 p-3 font-mono text-xs text-amber-300" />
                            </div>
                        ))}
                        <button type="button" onClick={() => setTabs(prev => [...prev, { instrument: "Guitarra", tuning: "E A D G B E", tabOrder: prev.length + 1, tabContent: "e|---------------------------------|\nB|---------------------------------|\nG|---------------------------------|\nD|---------------------------------|\nA|---------------------------------|\nE|---------------------------------|" }])} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">
                            <Plus size={15} /> Agregar Tablatura
                        </button>
                    </div>
                )}

                {activeTab === "categories" && (
                    <div className="grid max-h-96 grid-cols-2 gap-2 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-4">
                        {catalogs.categories.map((cat: any) => (
                            <label key={cat.id} className="flex cursor-pointer items-center gap-2 rounded-lg p-1.5 text-sm hover:bg-slate-50">
                                <input type="checkbox" checked={selectedCategoryIds.includes(cat.id)} className="accent-[#00a8c6]" onChange={() => setSelectedCategoryIds(prev => prev.includes(cat.id) ? prev.filter(c => c !== cat.id) : [...prev, cat.id])} />
                                <span className="text-slate-700">{cat.name}</span>
                            </label>
                        ))}
                    </div>
                )}

                {activeTab === "links" && (
                    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                        {links.map((link, lIdx) => (
                            <div key={lIdx} className="flex gap-2">
                                <input value={link.platformName} onChange={e => setLinks(prev => prev.map((l, i) => i === lIdx ? { ...l, platformName: e.target.value } : l))} placeholder="Plataforma" className="w-1/3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
                                <input value={link.linkUrl} onChange={e => setLinks(prev => prev.map((l, i) => i === lIdx ? { ...l, linkUrl: e.target.value } : l))} placeholder="https://..." className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
                                <button type="button" onClick={() => setLinks(prev => prev.filter((_, i) => i !== lIdx))} className="px-2 text-slate-400 hover:text-red-600">✕</button>
                            </div>
                        ))}
                        <button type="button" onClick={() => setLinks((prev) => [...prev, { platformName: "YouTube", linkUrl: "", priority: prev.length + 1 }])} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">
                            <Plus size={15} /> Agregar Enlace
                        </button>
                    </div>
                )}
            </div>
        </main>
    );
}

export default SongForm;
