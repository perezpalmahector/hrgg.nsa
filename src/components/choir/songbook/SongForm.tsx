import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { songsService } from "@/services/songs.service";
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

    const assignVoice = (key: string, sIdx: number, dIdx: number, text: string) => {
        const input = lineRefs.current[key];
        const start = input?.selectionStart ?? 0;
        const end = input?.selectionEnd ?? 0;
        if (end <= start) {
            alert("Selecciona primero con el mouse la parte de la letra dentro del renglón.");
            return;
        }
        const options = catalogs.voices.map((v: any) => `${v.id}: ${v.name}`).join("\n");
        const chosenId = Number(prompt(`Elige el ID de la voz para "${text.slice(start, end)}":\n${options}`));
        if (!chosenId) return;

        setSections(prev => prev.map((sec, i) =>
            i === sIdx
                ? {
                    ...sec,
                    details: sec.details.map((d, j) =>
                        j === dIdx
                            ? { ...d, voices: [...(d.voices ?? []), { voicePartId: chosenId, startIndex: start, endIndex: end }] }
                            : d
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
        <div className="max-w-5xl mx-auto p-4 sm:p-6 pt-24">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b">
                <div className="flex items-center gap-3">
                    <Link to="/admin-intenciones" className="text-sm text-gray-600 hover:underline">← Volver</Link>
                    <h1 className="text-2xl font-bold">{id ? "Editar Canto" : "Nuevo Canto"}</h1>
                </div>
                <div className="flex gap-2">
                    <button type="button" onClick={() => setShowImporter(!showImporter)}
                        className="bg-amber-600 text-white px-3 py-2 rounded text-sm font-medium">
                        📋 Importar Texto (H.-/M.-/L.-)
                    </button>
                    <button type="button" onClick={handleSave} disabled={!name.trim() || loading}
                        className="bg-blue-600 text-white px-4 py-2 rounded text-sm font-medium disabled:opacity-50">
                        {loading ? "Guardando..." : "Guardar Canto"}
                    </button>
                </div>
            </div>

            {showImporter && (
                <div className="mb-6 p-4 bg-amber-50 border border-amber-300 rounded-lg">
                    <p className="text-sm font-semibold mb-2">Pega el canto con prefijos H.-, M.-, L.-:</p>
                    <textarea value={rawImportText} onChange={e => setRawImportText(e.target.value)} rows={8}
                        className="w-full font-mono text-xs p-3 border rounded bg-white" />
                    <div className="flex justify-end gap-2 mt-2">
                        <button type="button" onClick={() => setShowImporter(false)} className="px-3 py-1 border rounded text-sm">Cancelar</button>
                        <button type="button" onClick={handleImport} className="px-3 py-1 bg-amber-600 text-white rounded text-sm">Procesar Texto</button>
                    </div>
                </div>
            )}

            {/* Cabecera Musical */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-gray-50 p-4 rounded-lg border mb-6">
                <div className="md:col-span-2">
                    <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">Nombre *</label>
                    <input value={name} onChange={e => setName(e.target.value)} className="w-full border p-2 rounded bg-white" />
                </div>
                <div>
                    <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">Tono</label>
                    <input value={chord} onChange={e => setChord(e.target.value)} className="w-full border p-2 rounded bg-white" />
                </div>
                <div>
                    <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">Versión de</label>
                    <select value={masterId ?? ""} onChange={e => setMasterId(e.target.value ? Number(e.target.value) : null)}
                        className="w-full border p-2 rounded bg-white">
                        <option value="">-- Canto independiente --</option>
                        {catalogs.masters.map((m: any) => <option key={m.id} value={m.id}>{m.canonical_name}</option>)}
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">Tempo (BPM)</label>
                    <input type="number" value={tempo} onChange={e => setTempo(e.target.value ? Number(e.target.value) : "")}
                        className="w-full border p-2 rounded bg-white" />
                </div>
                <div>
                    <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">Compás</label>
                    <select value={metricId} onChange={e => setMetricId(Number(e.target.value))} className="w-full border p-2 rounded bg-white">
                        {catalogs.metrics.map((m: any) => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">Capotraste</label>
                    <input type="number" value={capoTasto} onChange={e => setCapoTasto(e.target.value ? Number(e.target.value) : "")}
                        className="w-full border p-2 rounded bg-white" />
                </div>
                <div className="flex items-center pt-5">
                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                        <input type="checkbox" checked={isRepeatVerse} onChange={e => setIsRepeatVerse(e.target.checked)} />
                        Repetir Coro tras estrofa
                    </label>
                </div>
            </div>

            {/* Pestañas */}
            <div className="flex border-b mb-6 gap-2 overflow-x-auto">
                {(["sections", "tabs", "categories", "links"] as const).map(tab => (
                    <button key={tab} type="button" onClick={() => setActiveTab(tab)}
                        className={`px-4 py-2 border-b-2 font-medium text-sm whitespace-nowrap ${activeTab === tab ? "border-blue-600 text-blue-600" : "border-transparent"}`}>
                        {tab === "sections" && `📝 Secciones (${sections.length})`}
                        {tab === "tabs" && `🎸 Tablaturas (${tabs.length})`}
                        {tab === "categories" && `🏷️ Categorías (${selectedCategoryIds.length})`}
                        {tab === "links" && `🔗 Enlaces (${links.length})`}
                    </button>
                ))}
            </div>

            {/* Pestaña Secciones */}
            {activeTab === "sections" && (
                <div className="space-y-6">
                    {sections.map((sec, sIdx) => (
                        <div key={sIdx} className="border rounded-lg p-4 bg-white shadow-sm">
                            <div className="flex items-center justify-between pb-3 mb-3 border-b">
                                <div className="flex items-center gap-2">
                                    <span className="font-bold text-sm text-gray-500">#{sIdx + 1}</span>
                                    <select value={sec.typeSectionId}
                                        onChange={e => setSections(prev => prev.map((s, i) => i === sIdx ? { ...s, typeSectionId: Number(e.target.value) } : s))}
                                        className="border p-1.5 rounded text-sm">
                                        {catalogs.sectionTypes.map((ts: any) => <option key={ts.id} value={ts.id}>{ts.name} ({ts.shortName})</option>)}
                                    </select>
                                </div>
                                <button type="button" onClick={() => setSections(prev => prev.filter((_, i) => i !== sIdx))}
                                    className="text-red-600 text-xs border border-red-200 px-2 py-1 rounded">
                                    Eliminar sección
                                </button>
                            </div>

                            <div className="space-y-2">
                                {sec.details.map((det, dIdx) => {
                                    const key = `${sIdx}-${dIdx}`;
                                    return (
                                        <div key={dIdx} className="flex items-center gap-2">
                                            <span className="w-8 text-center text-xs font-bold py-1 rounded bg-gray-100">
                                                {det.typeDetailId === 1 ? "H" : det.typeDetailId === 2 ? "M" : "L"}
                                            </span>
                                            <input ref={el => { lineRefs.current[key] = el; }}
                                                value={det.songText}
                                                onChange={e => updateDetailText(sIdx, dIdx, e.target.value)}
                                                className="flex-1 font-mono text-sm border p-1.5 rounded" />
                                            {det.typeDetailId === 3 && (
                                                <button type="button" onClick={() => assignVoice(key, sIdx, dIdx, det.songText)}
                                                    className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-300 px-2 py-1.5 rounded">
                                                    🎤 Voz
                                                </button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="flex gap-2 mt-3 pt-2 border-t">
                                <button type="button" onClick={() => addDetail(sIdx, 1)} className="text-xs border px-2 py-1 rounded">+ Armonía (H)</button>
                                <button type="button" onClick={() => addDetail(sIdx, 2)} className="text-xs border px-2 py-1 rounded">+ Melodía (M)</button>
                                <button type="button" onClick={() => addDetail(sIdx, 3)} className="text-xs border px-2 py-1 rounded">+ Letra (L)</button>
                            </div>
                        </div>
                    ))}
                    <button type="button" onClick={addSection} className="w-full py-3 border-2 border-dashed rounded-lg text-sm font-medium text-gray-600">
                        + Agregar Nueva Sección
                    </button>
                </div>
            )}

            {activeTab === "tabs" && (
                <div className="space-y-4">
                    {tabs.map((tab, tIdx) => (
                        <div key={tIdx} className="border rounded-lg p-4 bg-white">
                            <div className="flex gap-2 mb-2">
                                <input value={tab.instrument}
                                    onChange={e => setTabs(prev => prev.map((t, i) => i === tIdx ? { ...t, instrument: e.target.value } : t))}
                                    placeholder="Instrumento" className="border p-1.5 rounded text-sm" />
                                <input value={tab.tuning ?? ""}
                                    onChange={e => setTabs(prev => prev.map((t, i) => i === tIdx ? { ...t, tuning: e.target.value } : t))}
                                    placeholder="Afinación" className="border p-1.5 rounded text-sm" />
                                <button type="button" onClick={() => setTabs(prev => prev.filter((_, i) => i !== tIdx))} className="ml-auto text-red-600 text-xs">Eliminar</button>
                            </div>
                            <textarea value={tab.tabContent}
                                onChange={e => setTabs(prev => prev.map((t, i) => i === tIdx ? { ...t, tabContent: e.target.value } : t))}
                                rows={6} className="w-full font-mono text-xs p-2 border rounded bg-slate-900 text-amber-300" />
                        </div>
                    ))}
                    <button type="button" onClick={() => setTabs(prev => [...prev, {
                        instrument: "Guitarra", tuning: "E A D G B E", tabOrder: prev.length + 1,
                        tabContent: "e|---------------------------------|\nB|---------------------------------|\nG|---------------------------------|\nD|---------------------------------|\nA|---------------------------------|\nE|---------------------------------|"
                    }])} className="border px-4 py-2 rounded text-sm">+ Agregar Tablatura</button>
                </div>
            )}

            {activeTab === "categories" && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-96 overflow-y-auto p-3 border rounded">
                    {catalogs.categories.map((cat: any) => (
                        <label key={cat.id} className="flex items-center gap-2 text-sm p-1 cursor-pointer">
                            <input type="checkbox"
                                checked={selectedCategoryIds.includes(cat.id)}
                                onChange={() => setSelectedCategoryIds(prev => prev.includes(cat.id) ? prev.filter(c => c !== cat.id) : [...prev, cat.id])} />
                            <span>{cat.name}</span>
                        </label>
                    ))}
                </div>
            )}

            {activeTab === "links" && (
                <div className="space-y-3">
                    {links.map((link, lIdx) => (
                        <div key={lIdx} className="flex gap-2">
                            <input value={link.platformName}
                                onChange={e => setLinks(prev => prev.map((l, i) => i === lIdx ? { ...l, platformName: e.target.value } : l))}
                                placeholder="Plataforma (YouTube, Spotify, PDF)" className="w-1/3 border p-2 rounded text-sm" />
                            <input value={link.linkUrl}
                                onChange={e => setLinks(prev => prev.map((l, i) => i === lIdx ? { ...l, linkUrl: e.target.value } : l))}
                                placeholder="https://..." className="flex-1 border p-2 rounded text-sm" />
                            <button type="button" onClick={() => setLinks(prev => prev.filter((_, i) => i !== lIdx))} className="text-red-600 px-2">✕</button>
                        </div>
                    ))}
                    <button type="button" onClick={() => setLinks(prev => [...prev, { platformName: "YouTube", linkUrl: "", priority: prev.length + 1 }])}
                        className="border px-4 py-2 rounded text-sm">+ Agregar Enlace</button>
                </div>
            )}
        </div>
    );
}

export default SongForm;
