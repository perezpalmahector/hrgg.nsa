import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search, Plus, Music, Edit3, ArrowLeft, ChevronLeft, ChevronRight, X } from "lucide-react";
import { songsService } from "@/services/songs.service";
import { supabase } from "@/services/supabaseClient";
import type { Song } from "@/services/models/music.model";

const PAGE_SIZE = 12;

function normalizeText(str: string) {
    return str
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
}

export function SongsList() {
    const [songs, setSongs] = useState<Song[]>([]);
    const [search, setSearch] = useState("");
    const [selectedChord, setSelectedChord] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("");
    const [selectedAuthor, setSelectedAuthor] = useState("");
    const [currentPage, setCurrentPage] = useState(1);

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

    // Opciones dinámicas para los filtros
    const uniqueChords = useMemo(
        () => Array.from(new Set(songs.map((s) => s.chord).filter(Boolean))).sort(),
        [songs]
    );

    const uniqueCategories = useMemo(() => {
        const names = new Set<string>();
        songs.forEach((s) => s.categories?.forEach((c) => names.add(c.name)));
        return Array.from(names).sort();
    }, [songs]);

    const uniqueAuthors = useMemo(() => {
        const names = new Set<string>();
        songs.forEach((s) => s.authors?.forEach((a) => names.add(a.name)));
        return Array.from(names).sort();
    }, [songs]);

    // Filtrado combinado
    const filteredSongs = useMemo(() => {
        const term = normalizeText(search.trim());
        return songs.filter((song) => {
            const matchesText =
                !term ||
                normalizeText(song.name).includes(term) ||
                song.authors?.some((a) => normalizeText(a.name).includes(term));

            const matchesChord =
                !selectedChord || song.chord.toLowerCase() === selectedChord.toLowerCase();

            const matchesCategory =
                !selectedCategory ||
                song.categories?.some((c) => c.name === selectedCategory);

            const matchesAuthor =
                !selectedAuthor ||
                song.authors?.some((a) => a.name === selectedAuthor);

            return matchesText && matchesChord && matchesCategory && matchesAuthor;
        });
    }, [songs, search, selectedChord, selectedCategory, selectedAuthor]);

    // Reiniciar a página 1 cuando cambia algún filtro
    useEffect(() => {
        setCurrentPage(1);
    }, [search, selectedChord, selectedCategory, selectedAuthor]);

    const totalPages = Math.max(1, Math.ceil(filteredSongs.length / PAGE_SIZE));
    const paginatedSongs = useMemo(() => {
        const start = (currentPage - 1) * PAGE_SIZE;
        return filteredSongs.slice(start, start + PAGE_SIZE);
    }, [filteredSongs, currentPage]);

    const hasActiveFilters = Boolean(search || selectedChord || selectedCategory || selectedAuthor);

    const clearFilters = () => {
        setSearch("");
        setSelectedChord("");
        setSelectedCategory("");
        setSelectedAuthor("");
    };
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
                                    to="/admin"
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

                {/* Barra de Búsqueda y Filtros */}
                <div className="mb-6 space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                    <div className="relative">
                        <Search
                            size={16}
                            className="absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
                        />
                        <input
                            type="text"
                            placeholder="Buscar por nombre del canto o autor..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm focus:border-[#00a8c6] focus:bg-white focus:outline-none"
                        />
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-3">
                        <select
                            value={selectedCategory}
                            onChange={(e) => setSelectedCategory(e.target.value)}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#00a8c6] focus:bg-white focus:outline-none sm:text-sm"
                        >
                            <option value="">Todos los tipos / momentos</option>
                            {uniqueCategories.map((cat) => (
                                <option key={cat} value={cat}>
                                    {cat}
                                </option>
                            ))}
                        </select>

                        <select
                            value={selectedAuthor}
                            onChange={(e) => setSelectedAuthor(e.target.value)}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#00a8c6] focus:bg-white focus:outline-none sm:text-sm"
                        >
                            <option value="">Todos los autores</option>
                            {uniqueAuthors.map((auth) => (
                                <option key={auth} value={auth}>
                                    {auth}
                                </option>
                            ))}
                        </select>

                        <select
                            value={selectedChord}
                            onChange={(e) => setSelectedChord(e.target.value)}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#00a8c6] focus:bg-white focus:outline-none sm:text-sm"
                        >
                            <option value="">Todos los tonos</option>
                            {uniqueChords.map((c) => (
                                <option key={c} value={c}>
                                    Tono: {c}
                                </option>
                            ))}
                        </select>
                    </div>

                    {hasActiveFilters && (
                        <div className="flex justify-end">
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#00a8c6]"
                            >
                                <X size={13} /> Limpiar filtros
                            </button>
                        </div>
                    )}
                </div>

                {/* Lista Paginada de Cantos */}
                {loading ? (
                    <p className="py-12 text-center text-sm text-slate-400">
                        Cargando cancionero...
                    </p>
                ) : paginatedSongs.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center">
                        <Music size={28} className="mx-auto mb-2 text-slate-300" />
                        <p className="text-sm text-slate-500">
                            No se encontraron cantos con esos filtros.
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="space-y-2.5">
                            {paginatedSongs.map((song) => (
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
                                                {song.categories.slice(0, 5).map((cat) => (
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

                        {/* Controles de Paginación */}
                        {totalPages > 1 && (
                            <div className="mt-6 flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-600 shadow-xs sm:text-sm">
                                <button
                                    type="button"
                                    disabled={currentPage === 1}
                                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 transition hover:bg-slate-100 disabled:opacity-40"
                                >
                                    <ChevronLeft size={15} /> Anterior
                                </button>

                                <span>
                                    Página <strong className="text-slate-900">{currentPage}</strong> de{" "}
                                    <strong className="text-slate-900">{totalPages}</strong>
                                </span>

                                <button
                                    type="button"
                                    disabled={currentPage === totalPages}
                                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 transition hover:bg-slate-100 disabled:opacity-40"
                                >
                                    Siguiente <ChevronRight size={15} />
                                </button>
                            </div>
                        )}
                    </>
                )}
            </div>
        </main>
    );
}

export default SongsList;
