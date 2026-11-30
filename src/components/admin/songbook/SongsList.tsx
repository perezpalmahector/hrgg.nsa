import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search, Plus, Music, Edit3, ArrowLeft } from "lucide-react";
import { songsService } from "@/services/songs.service";
import { supabase } from "@/services/supabaseClient";
import type { Song } from "@/services/models/music.model";

export function SongsList() {
    const [songs, setSongs] = useState<Song[]>([]);
    const [search, setSearch] = useState("");
    const [selectedChord, setSelectedChord] = useState("");
    const [isAdmin, setIsAdmin] = useState(false);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        supabase.auth.getSession().then(({ data }) => setIsAdmin(!!data.session));
        loadSongs();
    }, []);

    async function loadSongs() {
        setLoading(true);
        try {
            const data = await songsService.getSongs();
            setSongs(data);
        } finally {
            setLoading(false);
        }
    }

    async function handleSearch(term: string) {
        setSearch(term);
        if (!term.trim()) {
            loadSongs();
            return;
        }
        const results = await songsService.searchSongs(term);
        setSongs(results);
    }

    const filteredSongs = selectedChord
        ? songs.filter((s) => s.chord.toLowerCase() === selectedChord.toLowerCase())
        : songs;

    const uniqueChords = Array.from(new Set(songs.map((s) => s.chord))).sort();

    return (
        <main className="min-h-[75vh] bg-slate-50 py-8 pt-24">
            <div className="mx-auto max-w-4xl px-4 sm:px-6">
                {/* Cabecera */}
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#00a8c6]">
                            Ministerio de Música
                        </p>
                        <h1 className="text-2xl font-bold text-slate-900">
                            Cancionero Parroquial ({filteredSongs.length})
                        </h1>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {isAdmin && (
                            <>
                                <Link
                                    to="/admin-intenciones"
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 sm:text-sm"
                                >
                                    <ArrowLeft size={15} /> Panel
                                </Link>
                                <Link
                                    to="/admin-songs/new"
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#00a8c6] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#008da5] sm:text-sm"
                                >
                                    <Plus size={16} /> Nuevo Canto
                                </Link>
                            </>
                        )}
                    </div>
                </div>

                {/* Barra de Búsqueda y Filtro de Tono */}
                <div className="mb-6 grid gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-[1fr_160px]">
                    <div className="relative">
                        <Search
                            size={16}
                            className="absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
                        />
                        <input
                            type="text"
                            placeholder="Buscar canto por nombre (ej. Señor, Aleluya, María)..."
                            value={search}
                            onChange={(e) => handleSearch(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm focus:border-[#00a8c6] focus:bg-white focus:outline-none"
                        />
                    </div>

                    <select
                        value={selectedChord}
                        onChange={(e) => setSelectedChord(e.target.value)}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-700 focus:border-[#00a8c6] focus:bg-white focus:outline-none"
                    >
                        <option value="">Todos los tonos</option>
                        {uniqueChords.map((c) => (
                            <option key={c} value={c}>
                                Tono: {c}
                            </option>
                        ))}
                    </select>
                </div>

                {/* Lista de Cantos */}
                {loading ? (
                    <p className="py-12 text-center text-sm text-slate-400">
                        Cargando cancionero...
                    </p>
                ) : filteredSongs.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center">
                        <Music size={28} className="mx-auto mb-2 text-slate-300" />
                        <p className="text-sm text-slate-500">
                            No se encontraron cantos con ese criterio.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-2.5">
                        {filteredSongs.map((song) => (
                            <div
                                key={song.id}
                                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-[#00a8c6]/40"
                            >
                                <Link to={`/song/${song.id}`} className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="rounded-lg bg-[#00a8c6]/15 px-2.5 py-0.5 text-xs font-extrabold text-[#008da5]">
                                            {song.chord}
                                        </span>
                                        {song.authors?.length > 0 && (
                                            <span className="text-xs text-slate-400">
                                                · {song.authors.map((a) => a.name).join(", ")}
                                            </span>
                                        )}
                                    </div>
                                    <h2 className="mt-1 truncate text-base font-bold text-slate-900 hover:text-[#008da5]">
                                        {song.name}
                                    </h2>
                                    {song.categories && song.categories.length > 0 && (
                                        <div className="mt-1.5 flex flex-wrap gap-1">
                                            {song.categories.slice(0, 4).map((cat) => (
                                                <span
                                                    key={cat.id}
                                                    className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                                                >
                                                    {cat.name}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </Link>

                                {isAdmin && (
                                    <Link
                                        to={`/admin-songs/edit/${song.id}`}
                                        className="rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                                        title="Editar canto"
                                    >
                                        <Edit3 size={16} />
                                    </Link>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </main>
    );
}

export default SongsList;
