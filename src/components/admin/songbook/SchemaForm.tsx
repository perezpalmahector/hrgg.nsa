import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
    ArrowLeft,
    Plus,
    Save,
    ArrowUp,
    ArrowDown,
    Trash2,
    ListMusic,
    Eye,
    Edit3,
    FileText,
} from "lucide-react";
import { schemasService } from "@/services/schemas.service";
import { songsService } from "@/services/songs.service";
import {
    pastoralGroupsService,
    type PastoralGroup,
} from "@/services/pastoral-groups.service";
import { downloadSchemaWordDoc } from "@/services/utils/song-export.util";
import { mapSupabaseSongToDetailSong } from "@/services/utils/song-mapper.util";
import type { Song } from "@/services/models/music.model";


interface SelectedSchemaItem {
    songId: number;
    songName: string;
    chord: string;
    liturgicalMoment: string;
}

const LITURGICAL_SEASONS = [
    "Tiempo Ordinario",
    "Adviento",
    "Navidad",
    "Cuaresma",
    "Semana Santa",
    "Pascua",
    "Festividad / Solemnidad",
    "Misa Exequial / Difuntos",
    "Hora Santa / Adoración",
];

export function SchemaForm() {
    const { slug } = useParams();
    const navigate = useNavigate();

    const [schemaId, setSchemaId] = useState<number | undefined>(undefined);
    const [currentSlug, setCurrentSlug] = useState("");
    const [name, setName] = useState("");
    const [liturgicalSeason, setLiturgicalSeason] = useState("");
    const [schemeYear, setSchemeYear] = useState<number | "">("");
    const [choirGroupId, setChoirGroupId] = useState<number | "">("");

    const [choirs, setChoirs] = useState<PastoralGroup[]>([]);
    const [allSongs, setAllSongs] = useState<Song[]>([]);
    const [items, setItems] = useState<SelectedSchemaItem[]>([]);
    const [selectedSongId, setSelectedSongId] = useState<number | "">("");
    const [momentInput, setMomentInput] = useState("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        songsService.getSongs().then(setAllSongs);
        pastoralGroupsService.getChoirsOnly().then(setChoirs);

        if (slug) {
            schemasService.getSchemaBySlug(slug).then((schema) => {
                setSchemaId(schema.playId);
                setCurrentSlug(schema.slugPlayList);
                setName(schema.name);
                setLiturgicalSeason(schema.liturgicalSeason ?? "");
                setSchemeYear(schema.schemeYear ?? "");
                setChoirGroupId(schema.choirGroupId ?? "");
                setItems(
                    schema.items.map((it) => ({
                        songId: it.song.id,
                        songName: it.song.name,
                        chord: it.song.chord,
                        liturgicalMoment: it.liturgicalMoment ?? "",
                    }))
                );
            });
        }
    }, [slug]);

    const handleAddSong = () => {
        if (!selectedSongId) return;
        const found = allSongs.find((s) => s.id === Number(selectedSongId));
        if (!found) return;
        setItems((prev) => [
            ...prev,
            {
                songId: found.id,
                songName: found.name,
                chord: found.chord,
                liturgicalMoment: momentInput.trim(),
            },
        ]);
        setSelectedSongId("");
        setMomentInput("");
    };

    const moveItem = (index: number, dir: -1 | 1) => {
        setItems((prev) => {
            const copy = [...prev];
            const target = index + dir;
            [copy[index], copy[target]] = [copy[target], copy[index]];
            return copy;
        });
    };

    const handleSave = async () => {
        if (!name.trim()) return;
        setLoading(true);
        try {
            const generatedSlug =
                currentSlug ||
                crypto.randomUUID().replace(/-/g, "").substring(0, 12).toUpperCase();
            await schemasService.saveSchema(
                {
                    id: schemaId,
                    name,
                    slug: generatedSlug,
                    liturgicalSeason: liturgicalSeason || null,
                    schemeYear: schemeYear === "" ? null : Number(schemeYear),
                    choirGroupId: choirGroupId === "" ? null : Number(choirGroupId),
                },
                items.map((it) => ({
                    songId: it.songId,
                    liturgicalMoment: it.liturgicalMoment,
                }))
            );
            navigate("/admin-schemas");
        } finally {
            setLoading(false);
        }
    };
    const handleExportWordFromForm = async () => {
        if (items.length === 0) return;
        const selectedChoirName =
            choirs.find((c) => c.id === Number(choirGroupId))?.name ?? null;

        const fullSongs = await Promise.all(
            items.map(async (it) => {
                const rawSong = await songsService.getSongById(it.songId);
                return {
                    moment: it.liturgicalMoment || null,
                    song: mapSupabaseSongToDetailSong(
                        {
                            id: rawSong.id,
                            slug: rawSong.slug,
                            name: rawSong.name,
                            chord: rawSong.chord,
                            capo_tasto: rawSong.capoTasto,
                            is_strophic: rawSong.isStrophic,
                            melody_note_duration: rawSong.melodyNoteDuration,
                            authors: rawSong.authors,
                            sections: (rawSong.sections ?? []).map((sec) => ({
                                id: sec.id,
                                type_section_id: sec.typeSectionId,
                                section_number: sec.sectionNumber,
                                section_order: sec.sectionOrder,
                                details: (sec.details ?? []).map((det) => ({
                                    id: det.id,
                                    type_detail_id: det.typeDetailId,
                                    arrangement_id: det.arrangementId,
                                    line_order: det.lineOrder,
                                    song_text: det.songText,
                                })),
                            })),
                        },
                        choirGroupId ? Number(choirGroupId) : undefined
                    ),
                };
            })
        );

        downloadSchemaWordDoc({
            schemaName: name.trim() || "Esquema de Misa",
            choirName: selectedChoirName,
            items: fullSongs,
        });
    };
    return (
        <main className="min-h-[75vh] bg-slate-50 py-8 pt-24">
            <div className="mx-auto max-w-3xl px-4 sm:px-6">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#00a8c6]">
                            Ministerio de Música
                        </p>
                        <h1 className="text-2xl font-bold text-slate-900">
                            {slug ? "Editar Esquema de Misa" : "Nuevo Esquema de Misa"}
                        </h1>
                    </div>

                    <div className="flex items-center gap-2">
                        <Link
                            to="/admin-schemas"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 sm:text-sm"
                        >
                            <ArrowLeft size={15} /> Esquemas
                        </Link>
                        {items.length > 0 && (
                            <button
                                type="button"
                                onClick={handleExportWordFromForm}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 sm:text-sm"
                                title="Descargar Word tamaño carta doble cara"
                            >
                                <FileText size={15} /> Word
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={handleSave}
                            disabled={!name.trim() || loading}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#00a8c6] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#008da5] disabled:opacity-50 sm:text-sm"
                        >
                            <Save size={15} /> {loading ? "Guardando..." : "Guardar Esquema"}
                        </button>
                    </div>
                </div>

                {/* Metadatos del Esquema */}
                <div className="mb-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <div>
                        <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                            Nombre del Esquema (Ej. Domingo XXII Tiempo Ordinario) *
                        </label>
                        <input
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Escribe el nombre de la celebración..."
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#00a8c6] focus:bg-white focus:outline-none"
                        />
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                        <div>
                            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">
                                Tiempo Litúrgico (Opcional)
                            </label>
                            <select
                                value={liturgicalSeason}
                                onChange={(e) => setLiturgicalSeason(e.target.value)}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 focus:border-[#00a8c6] focus:bg-white focus:outline-none"
                            >
                                <option value="">-- Sin especificar --</option>
                                {LITURGICAL_SEASONS.map((season) => (
                                    <option key={season} value={season}>
                                        {season}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">
                                Año (Opcional)
                            </label>
                            <input
                                type="number"
                                min={2020}
                                max={2100}
                                value={schemeYear}
                                onChange={(e) =>
                                    setSchemeYear(e.target.value ? Number(e.target.value) : "")
                                }
                                placeholder="Ej. 2026"
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#00a8c6] focus:bg-white focus:outline-none"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">
                                Coro (Opcional)
                            </label>
                            <select
                                value={choirGroupId}
                                onChange={(e) =>
                                    setChoirGroupId(e.target.value ? Number(e.target.value) : "")
                                }
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 focus:border-[#00a8c6] focus:bg-white focus:outline-none"
                            >
                                <option value="">-- General / Cualquier coro --</option>
                                {choirs.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>

                {/* Selector para agregar cantos */}
                <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                        + Agregar canto al esquema
                    </p>
                    <div className="grid gap-2.5 sm:grid-cols-[180px_1fr_auto]">
                        <input
                            value={momentInput}
                            onChange={(e) => setMomentInput(e.target.value)}
                            placeholder="Momento (Entrada, Gloria...)"
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-[#00a8c6] focus:bg-white focus:outline-none"
                        />
                        <select
                            value={selectedSongId}
                            onChange={(e) =>
                                setSelectedSongId(e.target.value ? Number(e.target.value) : "")
                            }
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-[#00a8c6] focus:bg-white focus:outline-none"
                        >
                            <option value="">-- Selecciona un canto --</option>
                            {allSongs.map((s) => (
                                <option key={s.id} value={s.id}>
                                    {s.name} ({s.chord})
                                </option>
                            ))}
                        </select>
                        <button
                            type="button"
                            onClick={handleAddSong}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
                        >
                            <Plus size={16} /> Agregar
                        </button>
                    </div>
                </div>
                {/* Lista de cantos del esquema con links directos a Ver y Editar */}
                <div className="space-y-2.5">
                    {items.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center">
                            <ListMusic size={28} className="mx-auto mb-2 text-slate-300" />
                            <p className="text-sm text-slate-500">
                                Aún no hay cantos agregados a este esquema.
                            </p>
                        </div>
                    ) : (
                        items.map((it, idx) => (
                            <div
                                key={idx}
                                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                            >
                                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-600">
                                        {idx + 1}
                                    </span>
                                    {it.liturgicalMoment && (
                                        <span className="rounded-lg bg-[#00a8c6]/15 px-2.5 py-0.5 text-xs font-extrabold text-[#008da5]">
                                            {it.liturgicalMoment}
                                        </span>
                                    )}
                                    <Link
                                        to={`/song/${it.songId}`}
                                        target="_blank"
                                        className="font-bold text-slate-900 hover:text-[#008da5] hover:underline"
                                        title="Abrir vista completa del canto"
                                    >
                                        {it.songName}
                                    </Link>
                                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-500">
                                        {it.chord}
                                    </span>
                                </div>

                                <div className="flex items-center gap-1.5">
                                    <Link
                                        to={`/song/${it.songId}`}
                                        target="_blank"
                                        className="rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-100 hover:text-[#008da5]"
                                        title="Ver canto"
                                    >
                                        <Eye size={15} />
                                    </Link>
                                    <Link
                                        to={`/admin-songs/edit/${it.songId}`}
                                        target="_blank"
                                        className="rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-100 hover:text-amber-700"
                                        title="Editar canto y arreglos de voces"
                                    >
                                        <Edit3 size={15} />
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={() => moveItem(idx, -1)}
                                        disabled={idx === 0}
                                        className="rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-100 disabled:opacity-30"
                                        title="Subir"
                                    >
                                        <ArrowUp size={15} />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => moveItem(idx, 1)}
                                        disabled={idx === items.length - 1}
                                        className="rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-100 disabled:opacity-30"
                                        title="Bajar"
                                    >
                                        <ArrowDown size={15} />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setItems((prev) => prev.filter((_, i) => i !== idx))
                                        }
                                        className="rounded-xl border border-slate-200 p-2 text-slate-400 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                                        title="Quitar del esquema"
                                    >
                                        <Trash2 size={15} />
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </main>
    );
}

export default SchemaForm;
