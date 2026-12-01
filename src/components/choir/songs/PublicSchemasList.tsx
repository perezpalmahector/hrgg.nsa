import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, Music, Search, Users, X } from "lucide-react";
import { schemasService } from "@/services/schemas.service";

function normalizeText(str: string) {
    return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function PublicSchemasList() {
    const [schemas, setSchemas] = useState<any[]>([]);
    const [search, setSearch] = useState("");
    const [selectedSeason, setSelectedSeason] = useState("");
    const [selectedChoir, setSelectedChoir] = useState("");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        schemasService
            .getSchemas()
            .then(setSchemas)
            .finally(() => setLoading(false));
    }, []);

    const uniqueSeasons = useMemo(
        () => Array.from(new Set(schemas.map((s) => s.liturgicalSeason).filter(Boolean))).sort(),
        [schemas]
    );

    const uniqueChoirs = useMemo(
        () => Array.from(new Set(schemas.map((s) => s.choirGroup?.name).filter(Boolean))).sort(),
        [schemas]
    );

    const filteredSchemas = useMemo(() => {
        const term = normalizeText(search.trim());
        return schemas.filter((item) => {
            const matchesText =
                !term ||
                normalizeText(item.name || "").includes(term) ||
                normalizeText(item.liturgicalSeason || "").includes(term) ||
                normalizeText(item.choirGroup?.name || "").includes(term);

            const matchesSeason = !selectedSeason || item.liturgicalSeason === selectedSeason;
            const matchesChoir = !selectedChoir || item.choirGroup?.name === selectedChoir;

            return matchesText && matchesSeason && matchesChoir;
        });
    }, [schemas, search, selectedSeason, selectedChoir]);

    const hasFilters = Boolean(search || selectedSeason || selectedChoir);

    const clearFilters = () => {
        setSearch("");
        setSelectedSeason("");
        setSelectedChoir("");
    };

    return (
        <main className="min-h-[75vh] bg-slate-50 py-8 pt-24">
            <div className="mx-auto max-w-4xl px-4 sm:px-6">
                <div className="mb-6">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#00a8c6]">
                        Ministerio de Música
                    </p>
                    <h1 className="text-2xl font-bold text-slate-900">
                        Esquemas de Celebración
                    </h1>
                </div>

                {/* Filtros públicos */}
                <div className="mb-4 space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                    <div className="relative">
                        <Search size={16} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Buscar esquema, tiempo litúrgico o coro..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm focus:border-[#00a8c6] focus:bg-white focus:outline-none"
                        />
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-2">
                        <select
                            value={selectedSeason}
                            onChange={(e) => setSelectedSeason(e.target.value)}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#00a8c6] focus:bg-white focus:outline-none sm:text-sm"
                        >
                            <option value="">Todos los tiempos litúrgicos</option>
                            {uniqueSeasons.map((season) => (
                                <option key={season} value={season}>{season}</option>
                            ))}
                        </select>

                        <select
                            value={selectedChoir}
                            onChange={(e) => setSelectedChoir(e.target.value)}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#00a8c6] focus:bg-white focus:outline-none sm:text-sm"
                        >
                            <option value="">Todos los coros</option>
                            {uniqueChoirs.map((choir) => (
                                <option key={choir} value={choir}>{choir}</option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="mb-3 flex items-center justify-between px-1 text-xs font-semibold text-slate-500">
                    <span>
                        {loading ? "Cargando esquemas..." : `${filteredSchemas.length} esquemas disponibles`}
                    </span>
                    {hasFilters && (
                        <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1 text-[#008da5] hover:underline">
                            <X size={13} /> Limpiar filtros
                        </button>
                    )}
                </div>

                {loading ? (
                    <p className="py-12 text-center text-sm text-slate-400">Cargando esquemas...</p>
                ) : filteredSchemas.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center">
                        <Music size={28} className="mx-auto mb-2 text-slate-300" />
                        <p className="text-sm text-slate-500">No se encontraron esquemas con esos criterios.</p>
                    </div>
                ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                        {filteredSchemas.map((schema) => (
                            <Link
                                key={schema.playId}
                                to={`/esquema/${schema.slugPlayList}`}
                                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-[#00a8c6]/50 hover:shadow-sm"
                            >
                                <div>
                                    <div className="mb-2 flex flex-wrap gap-1.5">
                                        {schema.liturgicalSeason && (
                                            <span className="inline-flex items-center gap-1 rounded-lg bg-[#00a8c6]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#008da5]">
                                                <Calendar size={12} /> {schema.liturgicalSeason}
                                            </span>
                                        )}
                                        {schema.schemeYear && (
                                            <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                                                Ciclo {schema.schemeYear}
                                            </span>
                                        )}
                                    </div>
                                    <h2 className="text-base font-bold text-slate-900">{schema.name}</h2>
                                </div>

                                {schema.choirGroup?.name && (
                                    <div className="mt-3 flex items-center gap-1.5 border-t border-slate-100 pt-2.5 text-xs font-medium text-slate-500">
                                        <Users size={13} className="text-emerald-600" />
                                        <span>{schema.choirGroup.name}</span>
                                    </div>
                                )}
                            </Link>
                        ))}
                    </div>
                )}
            </div>
        </main>
    );
}

export default PublicSchemasList;
