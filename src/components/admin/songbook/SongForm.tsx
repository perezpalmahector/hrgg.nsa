import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ClipboardPaste, Save, Plus, Trash2, Mic, UserPlus, X } from "lucide-react";
import { songsService } from "@/services/songs.service";
import { supabase } from "@/services/supabaseClient";
import { parseRawSongText } from "@/services/utils/song-parser.util";
import type { SongSection, SongTab, SongLink } from "@/services/models/music.model";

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
    const [masterId, setMasterId] = useState<number | null>(null);

    const [selectedAuthorIds, setSelectedAuthorIds] = useState<number[]>([]);
    const [selectedCategoryIds, setSelectedCategoryIds] = useState<number[]>([]);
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

    // Estado para selector limpio de voces (sin prompt) y creación de personas
    const [voicePicker, setVoicePicker] = useState<{
        key: string; sIdx: number; dIdx: number; start: number; end: number; selectedText: string;
    } | null>(null);
    const [newVoiceName, setNewVoiceName] = useState("");
    const [newVoiceColor, setNewVoiceColor] = useState("#00a8c6");
    const [voiceError, setVoiceError] = useState<Record<string, string>>({});

    useEffect(() => {
        songsService.getCatalogs().then(setCatalogs);

        if (id) {
            songsService.getSongById(Number(id)).then(song => {
                setSlug(song.slug);
                setName(song.name);
                setChord(song.chord);
                setTempo(song.tempo ?? "");
                setMetricId(song.metricId);
                setCapoTasto(song.capoTasto ?? "");
                setIsRepeatVerse(song.isRepeatVerse);
                setMasterId(song.masterId ?? null);
                setSelectedAuthorIds(song.authors.map(a => a.id!));
                setSelectedCategoryIds((song.categories ?? []).map(c => c.id));
                setSections(song.sections ?? []);
                setTabs(song.tabs ?? []);
                setLinks(song.links ?? []);
            });
        }
    }, [id]);

    const handleImport = () => {
        const parsed = parseRawSongText(rawImportText);
        if (parsed.suggestedChord) setChord(parsed.suggestedChord);
        setSections(parsed.sections);
        setShowImporter(false);
        setRawImportText("");
    };

    const addSection = () => {
        setSections(prev => [
            ...prev,
            { typeSectionId: 2, sectionNumber: prev.length + 1, sectionOrder: prev.length + 1, details: [] }
        ]);
    };

    const addDetail = (sIdx: number, typeDetailId: 1 | 2 | 3) => {
        setSections(prev => prev.map((sec, i) =>
            i === sIdx
                ? { ...sec, details: [...sec.details, { typeDetailId, lineOrder: sec.details.length + 1, songText: "", voices: [] }] }
                : sec
        ));
    };

    const updateDetailText = (sIdx: number, dIdx: number, songText: string) => {
        setSections(prev => prev.map((sec, i) =>
            i === sIdx
                ? { ...sec, details: sec.details.map((d, j) => (j === dIdx ? { ...d, songText } : d)) }
                : sec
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

    const applyVoiceToSelection = (voicePartId: number) => {
        if (!voicePicker) return;
        const { sIdx, dIdx, start, end } = voicePicker;
        setSections(prev => prev.map((sec, i) =>
            i === sIdx
                ? {
                    ...sec,
                    details: sec.details.map((d, j) =>
                        j === dIdx
                            ? { ...d, voices: [...(d.voices ?? []), { voicePartId, startIndex: start, endIndex: end }] }
                            : d
                    )
                }
                : sec
        ));
        setVoicePicker(null);
    };

    const handleCreatePersonVoice = async () => {
        if (!newVoiceName.trim()) return;
        const { data, error } = await supabase
            .from("voice_parts")
            .insert({ name: newVoiceName.trim(), color_hex: newVoiceColor, is_soloist: true })
            .select("id, name, colorHex:color_hex, isSoloist:is_soloist")
            .single();

        if (!error && data) {
            setCatalogs((prev: any) => ({ ...prev, voices: [...prev.voices, data] }));
            setNewVoiceName("");
            applyVoiceToSelection(data.id);
        }
    };

    const removeVoiceTag = (sIdx: number, dIdx: number, vIdx: number) => {
        setSections(prev => prev.map((sec, i) =>
            i === sIdx
                ? {
                    ...sec,
                    details: sec.details.map((d, j) =>
                        j === dIdx ? { ...d, voices: (d.voices ?? []).filter((_, k) => k !== vIdx) } : d
                    )
                }
                : sec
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
                masterId,
                slug: generatedSlug,
                name,
                chord,
                tempo: tempo === "" ? null : Number(tempo),
                metricId,
                capoTasto: capoTasto === "" ? null : Number(capoTasto),
                isRepeatVerse,
                authorIds: selectedAuthorIds,
                categoryIds: selectedCategoryIds,
                sections: normalizedSections,
                tabs,
                links
            });

            navigate(`/song/${savedId}`);
        } finally {
            setLoading(false);
        }
    };
    return (
        <main className="min-h-[75vh] bg-slate-50 py-8 pt-24">
            <div className="mx-auto max-w-5xl px-4 sm:px-6">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#00a8c6]">
                            Ministerio de Música
                        </p>
                        <h1 className="text-2xl font-bold text-slate-900">
                            {id ? "Editar Canto" : "Nuevo Canto"}
                        </h1>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Link to="/songs"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 sm:text-sm">
                            <ArrowLeft size={15} /> Cancionero
                        </Link>
                        <button type="button" onClick={() => setShowImporter(!showImporter)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 sm:text-sm">
                            <ClipboardPaste size={15} /> Importar (H.-/M.-/L.-)
                        </button>
                        <button type="button" onClick={handleSave} disabled={!name.trim() || loading}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#00a8c6] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#008da5] disabled:opacity-50 sm:text-sm">
                            <Save size={15} /> {loading ? "Guardando..." : "Guardar Canto"}
                        </button>
                    </div>
                </div>

                {showImporter && (
                    <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50/70 p-5 shadow-xs">
                        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-900">
                            Pega el canto con prefijos H.-, M.-, L.-:
                        </p>
                        <textarea value={rawImportText} onChange={e => setRawImportText(e.target.value)} rows={7}
                            placeholder="H.-   Em          C&#10;L.-C. Levántate que está llegando..."
                            className="w-full rounded-xl border border-amber-200 bg-white p-3 font-mono text-xs focus:border-[#00a8c6] focus:outline-none" />
                        <div className="mt-3 flex justify-end gap-2">
                            <button type="button" onClick={() => setShowImporter(false)}
                                className="rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-600">
                                Cancelar
                            </button>
                            <button type="button" onClick={handleImport}
                                className="rounded-xl bg-amber-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-amber-700">
                                Procesar Texto
                            </button>
                        </div>
                    </div>
                )}

                {/* Cabecera Musical */}
                <div className="mb-6 grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs md:grid-cols-4">
                    <div className="md:col-span-2">
                        <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">Nombre *</label>
                        <input value={name} onChange={e => setName(e.target.value)} placeholder="Título del canto..."
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm focus:border-[#00a8c6] focus:bg-white focus:outline-none" />
                    </div>
                    <div>
                        <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">Tono</label>
                        <input value={chord} onChange={e => setChord(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-bold text-[#008da5] focus:border-[#00a8c6] focus:bg-white focus:outline-none" />
                    </div>
                    <div>
                        <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">Versión de</label>
                        <select value={masterId ?? ""} onChange={e => setMasterId(e.target.value ? Number(e.target.value) : null)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#00a8c6] focus:bg-white focus:outline-none">
                            <option value="">-- Canto independiente --</option>
                            {catalogs.masters.map((m: any) => <option key={m.id} value={m.id}>{m.canonical_name}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">Tempo (BPM)</label>
                        <input type="number" value={tempo} onChange={e => setTempo(e.target.value ? Number(e.target.value) : "")}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm focus:border-[#00a8c6] focus:bg-white focus:outline-none" />
                    </div>
                    <div>
                        <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">Compás</label>
                        <select value={metricId} onChange={e => setMetricId(Number(e.target.value))}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#00a8c6] focus:bg-white focus:outline-none">
                            {catalogs.metrics.map((m: any) => <option key={m.id} value={m.id}>{m.name}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">Capotraste</label>
                        <input type="number" value={capoTasto} onChange={e => setCapoTasto(e.target.value ? Number(e.target.value) : "")}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm focus:border-[#00a8c6] focus:bg-white focus:outline-none" />
                    </div>
                    <div className="flex items-center pt-5">
                        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
                            <input type="checkbox" checked={isRepeatVerse} onChange={e => setIsRepeatVerse(e.target.checked)} className="accent-[#00a8c6]" />
                            Repetir Coro tras estrofa
                        </label>
                    </div>
                </div>

                {/* Pestañas Estilo Píldora */}
                <div className="mb-6 flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
                    {(["sections", "tabs", "categories", "links"] as const).map(tab => (
                        <button key={tab} type="button" onClick={() => setActiveTab(tab)}
                            className={`rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap transition sm:text-sm ${activeTab === tab ? "bg-[#00a8c6] text-white" : "text-slate-600 hover:bg-slate-100"
                                }`}>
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
                                        <select value={sec.typeSectionId}
                                            onChange={e => setSections(prev => prev.map((s, i) => i === sIdx ? { ...s, typeSectionId: Number(e.target.value) } : s))}
                                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-semibold text-slate-800">
                                            {catalogs.sectionTypes.map((ts: any) => <option key={ts.id} value={ts.id}>{ts.name} ({ts.shortName})</option>)}
                                        </select>
                                    </div>
                                    <button type="button" onClick={() => setSections(prev => prev.filter((_, i) => i !== sIdx))}
                                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600">
                                        <Trash2 size={14} /> Quitar
                                    </button>
                                </div>

                                <div className="space-y-2.5">
                                    {sec.details.map((det, dIdx) => {
                                        const key = `${sIdx}-${dIdx}`;
                                        return (
                                            <div key={dIdx} className="space-y-1.5">
                                                <div className="flex items-center gap-2">
                                                    <span className={`w-8 rounded-lg py-1.5 text-center text-xs font-extrabold ${det.typeDetailId === 1 ? "bg-[#00a8c6]/15 text-[#008da5]" :
                                                            det.typeDetailId === 2 ? "bg-purple-100 text-purple-700" : "bg-slate-100 text-slate-700"
                                                        }`}>
                                                        {det.typeDetailId === 1 ? "H" : det.typeDetailId === 2 ? "M" : "L"}
                                                    </span>
                                                    <input ref={el => { lineRefs.current[key] = el; }}
                                                        value={det.songText}
                                                        onChange={e => updateDetailText(sIdx, dIdx, e.target.value)}
                                                        className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-sm focus:border-[#00a8c6] focus:bg-white focus:outline-none" />
                                                    {det.typeDetailId === 3 && (
                                                        <button type="button" onClick={() => openVoiceSelector(key, sIdx, dIdx, det.songText)}
                                                            title="Selecciona texto con el cursor y asigna voz o persona"
                                                            className="inline-flex items-center gap-1 rounded-xl border border-[#00a8c6]/30 bg-[#00a8c6]/10 px-3 py-1.5 text-xs font-semibold text-[#008da5] hover:bg-[#00a8c6]/20">
                                                            <Mic size={14} /> Voz
                                                        </button>
                                                    )}
                                                </div>

                                                {voiceError[key] && (
                                                    <p className="pl-10 text-xs font-medium text-amber-700">{voiceError[key]}</p>
                                                )}

                                                {/* Etiquetas de voces asignadas a esta línea */}
                                                {det.voices && det.voices.length > 0 && (
                                                    <div className="flex flex-wrap gap-1.5 pl-10">
                                                        {det.voices.map((v, vIdx) => {
                                                            const vp = catalogs.voices.find((item: any) => item.id === v.voicePartId);
                                                            return (
                                                                <span key={vIdx} className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold"
                                                                    style={{ backgroundColor: `${vp?.colorHex || "#00a8c6"}20`, color: vp?.colorHex || "#008da5" }}>
                                                                    {vp?.name || "Voz"}: "{det.songText.slice(v.startIndex, v.endIndex)}"
                                                                    <button type="button" onClick={() => removeVoiceTag(sIdx, dIdx, vIdx)} className="ml-1 hover:opacity-70">×</button>
                                                                </span>
                                                            );
                                                        })}
                                                    </div>
                                                )}

                                                {/* Selector desplegable elegante (reemplaza al feo prompt) */}
                                                {voicePicker?.key === key && (
                                                    <div className="ml-10 rounded-2xl border border-[#00a8c6]/40 bg-slate-50 p-3.5 shadow-sm">
                                                        <div className="mb-2 flex items-center justify-between">
                                                            <span className="text-xs font-bold text-slate-700">
                                                                Asignar voz a: <span className="text-[#008da5]">"{voicePicker.selectedText}"</span>
                                                            </span>
                                                            <button type="button" onClick={() => setVoicePicker(null)} className="text-slate-400 hover:text-slate-700">
                                                                <X size={15} />
                                                            </button>
                                                        </div>
                                                        <div className="mb-3 flex flex-wrap gap-1.5">
                                                            {catalogs.voices.map((v: any) => (
                                                                <button key={v.id} type="button" onClick={() => applyVoiceToSelection(v.id)}
                                                                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-[#00a8c6]">
                                                                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: v.colorHex }} />
                                                                    {v.name}
                                                                </button>
                                                            ))}
                                                        </div>
                                                        <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-2.5">
                                                            <input value={newVoiceName} onChange={e => setNewVoiceName(e.target.value)}
                                                                placeholder="Nueva persona o voz (ej. Juan Solista)..."
                                                                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-[#00a8c6] focus:outline-none" />
                                                            <input type="color" value={newVoiceColor} onChange={e => setNewVoiceColor(e.target.value)}
                                                                className="h-8 w-9 cursor-pointer rounded-lg border border-slate-200 bg-white p-0.5" />
                                                            <button type="button" onClick={handleCreatePersonVoice}
                                                                className="inline-flex items-center gap-1 rounded-xl bg-[#00a8c6] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#008da5]">
                                                                <UserPlus size={14} /> Agregar y asignar
                                                            </button>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>

                                <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                                    <button type="button" onClick={() => addDetail(sIdx, 1)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">+ Armonía (H)</button>
                                    <button type="button" onClick={() => addDetail(sIdx, 2)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">+ Melodía (M)</button>
                                    <button type="button" onClick={() => addDetail(sIdx, 3)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">+ Letra (L)</button>
                                </div>
                            </div>
                        ))}
                        <button type="button" onClick={addSection}
                            className="flex w-full items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-slate-200 bg-white py-3.5 text-sm font-semibold text-slate-600 transition hover:border-[#00a8c6] hover:text-[#008da5]">
                            <Plus size={16} /> Agregar Nueva Sección
                        </button>
                    </div>
                )}

                {activeTab === "tabs" && (
                    <div className="space-y-4">
                        {tabs.map((tab, tIdx) => (
                            <div key={tIdx} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                                <div className="mb-3 flex flex-wrap gap-2">
                                    <input value={tab.instrument} onChange={e => setTabs(prev => prev.map((t, i) => i === tIdx ? { ...t, instrument: e.target.value } : t))}
                                        placeholder="Instrumento" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm" />
                                    <input value={tab.tuning ?? ""} onChange={e => setTabs(prev => prev.map((t, i) => i === tIdx ? { ...t, tuning: e.target.value } : t))}
                                        placeholder="Afinación" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm" />
                                    <button type="button" onClick={() => setTabs(prev => prev.filter((_, i) => i !== tIdx))} className="ml-auto text-xs font-semibold text-red-600">Eliminar</button>
                                </div>
                                <textarea value={tab.tabContent} onChange={e => setTabs(prev => prev.map((t, i) => i === tIdx ? { ...t, tabContent: e.target.value } : t))}
                                    rows={6} className="w-full rounded-xl bg-slate-900 p-3 font-mono text-xs text-amber-300" />
                            </div>
                        ))}
                        <button type="button" onClick={() => setTabs(prev => [...prev, {
                            instrument: "Guitarra", tuning: "E A D G B E", tabOrder: prev.length + 1,
                            tabContent: "e|---------------------------------|\nB|---------------------------------|\nG|---------------------------------|\nD|---------------------------------|\nA|---------------------------------|\nE|---------------------------------|"
                        }])} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">
                            <Plus size={15} /> Agregar Tablatura
                        </button>
                    </div>
                )}

                {activeTab === "categories" && (
                    <div className="grid max-h-96 grid-cols-2 gap-2 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-4">
                        {catalogs.categories.map((cat: any) => (
                            <label key={cat.id} className="flex cursor-pointer items-center gap-2 rounded-lg p-1.5 text-sm hover:bg-slate-50">
                                <input type="checkbox" checked={selectedCategoryIds.includes(cat.id)} className="accent-[#00a8c6]"
                                    onChange={() => setSelectedCategoryIds(prev => prev.includes(cat.id) ? prev.filter(c => c !== cat.id) : [...prev, cat.id])} />
                                <span className="text-slate-700">{cat.name}</span>
                            </label>
                        ))}
                    </div>
                )}

                {activeTab === "links" && (
                    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                        {links.map((link, lIdx) => (
                            <div key={lIdx} className="flex gap-2">
                                <input value={link.platformName} onChange={e => setLinks(prev => prev.map((l, i) => i === lIdx ? { ...l, platformName: e.target.value } : l))}
                                    placeholder="Plataforma (YouTube, Spotify)" className="w-1/3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
                                <input value={link.linkUrl} onChange={e => setLinks(prev => prev.map((l, i) => i === lIdx ? { ...l, linkUrl: e.target.value } : l))}
                                    placeholder="https://..." className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
                                <button type="button" onClick={() => setLinks(prev => prev.filter((_, i) => i !== lIdx))} className="px-2 text-slate-400 hover:text-red-600">✕</button>
                            </div>
                        ))}
                        <button type="button" onClick={() => setLinks(prev => [...prev, { platformName: "YouTube", linkUrl: "", priority: prev.length + 1 }])}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">
                            <Plus size={15} /> Agregar Enlace
                        </button>
                    </div>
                )}
            </div>
        </main>
    );
}

export default SongForm;
