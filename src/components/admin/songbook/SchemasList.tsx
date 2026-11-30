import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Plus, Search, Edit3, ListMusic, Trash2 } from "lucide-react";
import { supabase } from "@/services/supabaseClient";
import { schemasService } from "@/services/schemas.service";

interface SchemaSummary {
    playId: number;
    slugPlayList: string;
    name: string;
    songCount: number;
}

export function SchemasList() {
    const [schemas, setSchemas] = useState<SchemaSummary[]>([]);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadSchemas();
    }, []);

    async function loadSchemas() {
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from("playlists")
                .select("playId:id, slugPlayList:slug, name, playlist_songs(id)")
                .eq("is_active", true)
                .order("id", { ascending: true });

            if (error) throw error;
            setSchemas(
                (data ?? []).map((row: any) => ({
                    playId: row.playId,
                    slugPlayList: row.slugPlayList,
                    name: row.name,
                    songCount: row.playlist_songs?.length ?? 0,
                }))
            );
        } finally {
            setLoading(false);
        }
    }

    async function handleDelete(id: number, name: string) {
        if (!window.confirm(`¿Deseas desactivar el esquema "${name}"?`)) return;
        await schemasService.deleteSchema(id);
        loadSchemas();
    }

    const filtered = schemas.filter(
        (s) =>
            s.name.toLowerCase().includes(search.toLowerCase()) ||
            s.slugPlayList.toLowerCase().includes(search.toLowerCase())
    );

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

                <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                    <div className="relative">
                        <Search
                            size={16}
                            className="absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
                        />
                        <input
                            type="text"
                            placeholder="Buscar esquema por nombre o código (slug)..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm focus:border-[#00a8c6] focus:bg-white focus:outline-none"
                        />
                    </div>
                </div>

                {loading ? (
                    <p className="py-12 text-center text-sm text-slate-400">Cargando esquemas...</p>
                ) : filtered.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center">
                        <ListMusic size={28} className="mx-auto mb-2 text-slate-300" />
                        <p className="text-sm text-slate-500">No se encontraron esquemas.</p>
                    </div>
                ) : (
                    <div className="space-y-2.5">
                        {filtered.map((sc) => (
                            <div
                                key={sc.playId}
                                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-[#00a8c6]/40"
                            >
                                <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="rounded-lg bg-amber-50 px-2.5 py-0.5 font-mono text-xs font-bold text-amber-800 border border-amber-200">
                                            {sc.slugPlayList}
                                        </span>
                                        <span className="text-xs font-semibold text-slate-500">
                                            · {sc.songCount} {sc.songCount === 1 ? "canto" : "cantos"}
                                        </span>
                                    </div>
                                    <h2 className="mt-1 truncate text-base font-bold text-slate-900">
                                        {sc.name}
                                    </h2>
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => handleDelete(sc.playId, sc.name)}
                                        className="rounded-xl border border-slate-200 p-2 text-slate-400 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                                        title="Eliminar esquema"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                    <Link
                                        to={`/admin-schemas/edit/${sc.slugPlayList}`}
                                        className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                                    >
                                        <Edit3 size={14} /> Editar
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </main>
    );
}

export default SchemasList;
