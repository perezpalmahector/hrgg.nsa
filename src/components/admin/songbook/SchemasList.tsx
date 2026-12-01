import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
    ArrowLeft,
    Plus,
    Search,
    Edit3,
    ListMusic,
    Trash2,
    X,
    ChevronDown,
    ChevronUp,
    Eye,
    FileText,
} from "lucide-react";
import { supabase } from "@/services/supabaseClient";
import { schemasService } from "@/services/schemas.service";
import { downloadSchemaWordDoc } from "@/services/utils/song-export.util";
import { mapSupabaseSongToDetailSong } from "@/services/utils/song-mapper.util";

interface SchemaSongPreview {
    position: number;
    liturgicalMoment: string | null;
    songId: number;
    songName: string;
    chord: string;
}

interface SchemaSummary {
    playId: number;
    slugPlayList: string;
    name: string;
    liturgicalSeason: string | null;
    schemeYear: number | null;
    choirName: string | null;
    songs: SchemaSongPreview[];
}

export function SchemasList() {
    const [schemas, setSchemas] = useState<SchemaSummary[]>([]);
    const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});
    const [search, setSearch] = useState("");
    const [selectedSeason, setSelectedSeason] = useState("");
    const [selectedYear, setSelectedYear] = useState<number | "">("");
    const [selectedChoir, setSelectedChoir] = useState("");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadSchemas();
    }, []);

    async function loadSchemas() {
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from("playlists")
                .select(`
          playId:id,
          slugPlayList:slug,
          name,
          liturgicalSeason:liturgical_season,
          schemeYear:scheme_year,
          choirGroup:pastoral_groups ( name ),
          playlist_songs (
            position,
            liturgicalMoment:liturgical_moment,
            song:songs ( id, name, chord )
          )
        `)
                .eq("is_active", true)
                .order("id", { ascending: true })
                .order("position", { referencedTable: "playlist_songs", ascending: true });

            if (error) throw error;
            setSchemas(
                (data ?? []).map((row: any) => ({
                    playId: row.playId,
                    slugPlayList: row.slugPlayList,
                    name: row.name,
                    liturgicalSeason: row.liturgicalSeason ?? null,
                    schemeYear: row.schemeYear ?? null,
                    choirName: row.choirGroup?.name ?? null,
                    songs: (row.playlist_songs ?? [])
                        .filter((ps: any) => ps.song)
                        .map((ps: any) => ({
                            position: ps.position,
                            liturgicalMoment: ps.liturgicalMoment ?? null,
                            songId: ps.song.id,
                            songName: ps.song.name,
                            chord: ps.song.chord,
                        })),
                }))
            );
        } finally {
            setLoading(false);
        }
    }

    const toggleExpand = (playId: number) => {
        setExpandedIds((prev) => ({ ...prev, [playId]: !prev[playId] }));
    };

    async function handleDelete(id: number, name: string) {
        if (!window.confirm(`¿Deseas desactivar el esquema "${name}"?`)) return;
        await schemasService.deleteSchema(id);
        loadSchemas();
    }
    async function handleExportWord(
        slug: string,
        fallbackName: string,
        fallbackChoir?: string | null
    ) {
        const full = await schemasService.getFullSchemaBySlug(slug);
        if (!full) return;
        const choirId = full.choir_group_id ?? undefined;
        const items = (full.playlist_songs ?? [])
            .filter((ps: any) => ps.song)
            .map((ps: any) => ({
                moment: ps.liturgical_moment,
                song: mapSupabaseSongToDetailSong(ps.song, choirId),
            }));
        downloadSchemaWordDoc({
            schemaName: full.name || fallbackName,
            choirName: (full as any).choirGroup?.name || fallbackChoir,
            items,
        });
    }
    const uniqueSeasons = useMemo(
        () =>
            Array.from(
                new Set(
                    schemas
                        .map((s) => s.liturgicalSeason)
                        .filter((v): v is string => Boolean(v))
                )
            ).sort((a, b) => a.localeCompare(b, "es")),
        [schemas]
    );

    const uniqueYears = useMemo(
        () =>
            Array.from(
                new Set(
                    schemas
                        .map((s) => s.schemeYear)
                        .filter((v): v is number => v !== null)
                )
            ).sort((a, b) => b - a),
        [schemas]
    );

    const uniqueChoirs = useMemo(
        () =>
            Array.from(
                new Set(
                    schemas
                        .map((s) => s.choirName)
                        .filter((v): v is string => Boolean(v))
                )
            ).sort((a, b) => a.localeCompare(b, "es")),
        [schemas]
    );

    const filtered = useMemo(() => {
        const term = search.trim().toLowerCase();
        return schemas.filter((s) => {
            const matchesText =
                !term ||
                s.name.toLowerCase().includes(term) ||
                s.slugPlayList.toLowerCase().includes(term) ||
                s.songs.some((sg) => sg.songName.toLowerCase().includes(term));

            const matchesSeason =
                !selectedSeason ||
                (selectedSeason === "__none__"
                    ? !s.liturgicalSeason
                    : s.liturgicalSeason === selectedSeason);

            const matchesYear =
                selectedYear === "" ||
                (selectedYear === -1
                    ? s.schemeYear === null
                    : s.schemeYear === Number(selectedYear));

            const matchesChoir = !selectedChoir || s.choirName === selectedChoir;

            return matchesText && matchesSeason && matchesYear && matchesChoir;
        });
    }, [schemas, search, selectedSeason, selectedYear, selectedChoir]);

    const hasFilters = Boolean(
        search || selectedSeason || selectedYear !== "" || selectedChoir
    );

    const clearFilters = () => {
        setSearch("");
        setSelectedSeason("");
        setSelectedYear("");
        setSelectedChoir("");
    };

    return (
        <main className="min-h-[75vh] bg-slate-50 py-8 pt-24">
            <div className="mx-auto max-w-4xl px-4 sm:px-6">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#00a8c6]">
                            Ministerio de Música
                        </p>
                        <h1 className="text-2xl font-bold text-slate-900">
                            Esquemas de Misa ({filtered.length})
                        </h1>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            to="/admin"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 sm:text-sm"
                        >
                            <ArrowLeft size={15} /> Panel
                        </Link>
                        <Link
                            to="/admin-schemas/new"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#00a8c6] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#008da5] sm:text-sm"
                        >
                            <Plus size={16} /> Nuevo Esquema
                        </Link>
                    </div>
                </div>

                {/* Barra de Búsqueda y Filtros */}
                <div className="mb-5 space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                    <div className="relative">
                        <Search
                            size={16}
                            className="absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
                        />
                        <input
                            type="text"
                            placeholder="Buscar esquema por nombre, código o canto incluido..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm focus:border-[#00a8c6] focus:bg-white focus:outline-none"
                        />
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-3">
                        <select
                            value={selectedSeason}
                            onChange={(e) => setSelectedSeason(e.target.value)}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#00a8c6] focus:bg-white focus:outline-none sm:text-sm"
                        >
                            <option value="">Todos los tiempos litúrgicos</option>
                            <option value="__none__">Sin tiempo especificado</option>
                            {uniqueSeasons.map((season) => (
                                <option key={season} value={season}>
                                    {season}
                                </option>
                            ))}
                        </select>

                        <select
                            value={selectedYear}
                            onChange={(e) =>
                                setSelectedYear(
                                    e.target.value === "" ? "" : Number(e.target.value)
                                )
                            }
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#00a8c6] focus:bg-white focus:outline-none sm:text-sm"
                        >
                            <option value="">Todos los años</option>
                            <option value={-1}>Sin año especificado</option>
                            {uniqueYears.map((yr) => (
                                <option key={yr} value={yr}>
                                    Año: {yr}
                                </option>
                            ))}
                        </select>

                        <select
                            value={selectedChoir}
                            onChange={(e) => setSelectedChoir(e.target.value)}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#00a8c6] focus:bg-white focus:outline-none sm:text-sm"
                        >
                            <option value="">Todos los coros</option>
                            {uniqueChoirs.map((ch) => (
                                <option key={ch} value={ch}>
                                    {ch}
                                </option>
                            ))}
                        </select>
                    </div>

                    {hasFilters && (
                        <div className="flex justify-end">
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#008da5] hover:underline"
                            >
                                <X size={13} /> Limpiar filtros
                            </button>
                        </div>
                    )}
                </div>
                {/* Listado de Esquemas */}
                {loading ? (
                    <p className="py-12 text-center text-sm text-slate-400">
                        Cargando esquemas...
                    </p>
                ) : filtered.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center">
                        <ListMusic size={28} className="mx-auto mb-2 text-slate-300" />
                        <p className="text-sm text-slate-500">
                            No se encontraron esquemas con esos filtros.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-2.5">
                        {filtered.map((sc) => {
                            const isExpanded = Boolean(expandedIds[sc.playId]);
                            return (
                                <div
                                    key={sc.playId}
                                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-[#00a8c6]/40"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-mono text-xs font-bold text-amber-800">
                                                    {sc.slugPlayList}
                                                </span>

                                                {sc.liturgicalSeason && (
                                                    <span className="rounded-lg bg-purple-50 px-2.5 py-0.5 text-xs font-bold text-purple-700">
                                                        {sc.liturgicalSeason}
                                                    </span>
                                                )}

                                                {sc.schemeYear && (
                                                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                                                        {sc.schemeYear}
                                                    </span>
                                                )}

                                                <span className="text-xs font-semibold text-slate-500">
                                                    · {sc.songs.length}{" "}
                                                    {sc.songs.length === 1 ? "canto" : "cantos"}
                                                </span>
                                            </div>

                                            <h2 className="mt-1 truncate text-base font-bold text-slate-900">
                                                {sc.name}
                                            </h2>

                                            {sc.choirName && (
                                                <p className="mt-0.5 text-xs font-medium text-[#008da5]">
                                                    Coro: {sc.choirName}
                                                </p>
                                            )}
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => toggleExpand(sc.playId)}
                                                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                                            >
                                                {isExpanded ? (
                                                    <>
                                                        <ChevronUp size={14} /> Ocultar cantos
                                                    </>
                                                ) : (
                                                    <>
                                                        <ChevronDown size={14} /> Ver cantos
                                                    </>
                                                )}
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => handleDelete(sc.playId, sc.name)}
                                                className="rounded-xl border border-slate-200 p-2 text-slate-400 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                                                title="Eliminar esquema"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleExportWord(sc.slugPlayList, sc.name, sc.choirName)}
                                                className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
                                                title="Descargar Word tamaño carta doble cara"
                                            >
                                                <FileText size={14} /> Word
                                            </button>
                                            <Link
                                                to={`/admin-schemas/edit/${sc.slugPlayList}`}
                                                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                                            >
                                                <Edit3 size={14} /> Editar
                                            </Link>
                                        </div>
                                    </div>

                                    {/* Lista desplegable de cantos del esquema */}
                                    {isExpanded && (
                                        <div className="mt-3 border-t border-slate-100 pt-3">
                                            {sc.songs.length === 0 ? (
                                                <p className="text-xs text-slate-400">
                                                    Este esquema aún no tiene cantos asignados.
                                                </p>
                                            ) : (
                                                <ol className="space-y-1.5">
                                                    {sc.songs.map((sg, idx) => (
                                                        <li
                                                            key={`${sc.playId}-${sg.songId}-${idx}`}
                                                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs"
                                                        >
                                                            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                                                                <span className="font-bold text-slate-400">
                                                                    {idx + 1}.
                                                                </span>
                                                                {sg.liturgicalMoment && (
                                                                    <span className="rounded-md bg-[#00a8c6]/15 px-2 py-0.5 font-bold text-[#008da5]">
                                                                        {sg.liturgicalMoment}
                                                                    </span>
                                                                )}
                                                                <Link
                                                                    to={`/song/${sg.songId}`}
                                                                    className="truncate font-semibold text-slate-800 hover:text-[#008da5] hover:underline"
                                                                >
                                                                    {sg.songName}
                                                                </Link>
                                                                <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-500">
                                                                    {sg.chord}
                                                                </span>
                                                            </div>

                                                            <div className="flex items-center gap-1.5">
                                                                <Link
                                                                    to={`/song/${sg.songId}`}
                                                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-[#008da5]"
                                                                >
                                                                    <Eye size={12} /> Ver
                                                                </Link>
                                                                <Link
                                                                    to={`/admin-songs/edit/${sg.songId}`}
                                                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-amber-700"
                                                                >
                                                                    <Edit3 size={12} /> Editar
                                                                </Link>
                                                            </div>
                                                        </li>
                                                    ))}
                                                </ol>
                                            )}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </main>
    );
}

export default SchemasList;
