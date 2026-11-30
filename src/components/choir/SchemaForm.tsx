import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { schemasService } from "@/services/schemas.service";
import { songsService } from "@/services/songs.service";
import type { Song } from "@/services/models/music.model";

interface SelectedSchemaItem {
    songId: number;
    songName: string;
    chord: string;
    liturgicalMoment: string;
}

export function SchemaForm() {
    const { slug } = useParams();
    const navigate = useNavigate();

    const [schemaId, setSchemaId] = useState<number | undefined>(undefined);
    const [currentSlug, setCurrentSlug] = useState("");
    const [name, setName] = useState("");
    const [allSongs, setAllSongs] = useState<Song[]>([]);
    const [items, setItems] = useState<SelectedSchemaItem[]>([]);
    const [selectedSongId, setSelectedSongId] = useState<number | "">("");
    const [momentInput, setMomentInput] = useState("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        songsService.getSongs().then(setAllSongs);
        if (slug) {
            schemasService.getSchemaBySlug(slug).then(schema => {
                setSchemaId(schema.playId);
                setCurrentSlug(schema.slugPlayList);
                setName(schema.name);
                setItems(schema.items.map(it => ({
                    songId: it.song.id,
                    songName: it.song.name,
                    chord: it.song.chord,
                    liturgicalMoment: it.liturgicalMoment ?? ""
                })));
            });
        }
    }, [slug]);

    const handleAddSong = () => {
        if (!selectedSongId) return;
        const found = allSongs.find(s => s.id === Number(selectedSongId));
        if (!found) return;
        setItems(prev => [...prev, {
            songId: found.id, songName: found.name, chord: found.chord, liturgicalMoment: momentInput.trim()
        }]);
        setSelectedSongId("");
        setMomentInput("");
    };

    const moveItem = (index: number, dir: -1 | 1) => {
        setItems(prev => {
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
            const generatedSlug = currentSlug || crypto.randomUUID().replace(/-/g, "").substring(0, 12).toUpperCase();
            await schemasService.saveSchema(
                { id: schemaId, name, slug: generatedSlug },
                items.map(it => ({ songId: it.songId, liturgicalMoment: it.liturgicalMoment }))
            );
            navigate("/admin-intenciones");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-3xl mx-auto p-4 sm:p-6 pt-24">
            <div className="flex items-center justify-between mb-6 pb-4 border-b">
                <div className="flex items-center gap-3">
                    <Link to="/admin-intenciones" className="text-sm text-gray-600 hover:underline">← Volver</Link>
                    <h1 className="text-2xl font-bold">{slug ? "Editar Esquema" : "Nuevo Esquema de Misa"}</h1>
                </div>
                <button type="button" onClick={handleSave} disabled={!name.trim() || loading}
                    className="bg-blue-600 text-white px-4 py-2 rounded text-sm font-medium disabled:opacity-50">
                    {loading ? "Guardando..." : "Guardar Esquema"}
                </button>
            </div>

            <div className="mb-6">
                <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">Nombre del Esquema *</label>
                <input value={name} onChange={e => setName(e.target.value)} className="w-full border p-2.5 rounded bg-white" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 mb-6 p-3 bg-gray-50 border rounded-lg">
                <input value={momentInput} onChange={e => setMomentInput(e.target.value)}
                    placeholder="Momento (Entrada, Comunión)" className="sm:col-span-4 border p-2 rounded text-sm bg-white" />
                <select value={selectedSongId} onChange={e => setSelectedSongId(e.target.value ? Number(e.target.value) : "")}
                    className="sm:col-span-6 border p-2 rounded text-sm bg-white">
                    <option value="">-- Selecciona un canto --</option>
                    {allSongs.map(s => <option key={s.id} value={s.id}>{s.name} ({s.chord})</option>)}
                </select>
                <button type="button" onClick={handleAddSong}
                    className="sm:col-span-2 bg-emerald-600 text-white px-3 py-2 rounded text-sm font-medium">
                    + Agregar
                </button>
            </div>

            <div className="border rounded-lg divide-y bg-white">
                {items.length === 0 ? (
                    <p className="p-6 text-center text-sm text-gray-500">Aún no hay cantos en este esquema.</p>
                ) : (
                    items.map((it, idx) => (
                        <div key={idx} className="p-3 flex items-center justify-between gap-2">
                            <div>
                                <span className="font-bold text-sm mr-2">{idx + 1}.</span>
                                {it.liturgicalMoment && (
                                    <span className="text-xs font-semibold px-2 py-0.5 bg-blue-100 text-blue-800 rounded mr-2">
                                        {it.liturgicalMoment}
                                    </span>
                                )}
                                <span className="font-medium">{it.songName}</span>
                                <span className="text-xs text-gray-500 ml-2">({it.chord})</span>
                            </div>
                            <div className="flex items-center gap-1">
                                <button type="button" onClick={() => moveItem(idx, -1)} disabled={idx === 0} className="px-2 py-1 border rounded text-xs">↑</button>
                                <button type="button" onClick={() => moveItem(idx, 1)} disabled={idx === items.length - 1} className="px-2 py-1 border rounded text-xs">↓</button>
                                <button type="button" onClick={() => setItems(prev => prev.filter((_, i) => i !== idx))} className="px-2 py-1 text-red-600 text-xs">✕</button>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}

export default SchemaForm;
