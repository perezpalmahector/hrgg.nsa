import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Plus, Edit3, Trash2, Users, Music, Save, X } from "lucide-react";
import {
    pastoralGroupsService,
    type PastoralGroup,
    type PastoralGroupType,
} from "@/services/pastoral-groups.service";

const EMPTY_GROUP: PastoralGroup = {
    groupCode: "",
    parentId: null,
    groupType: "pastoral",
    name: "",
    slug: "",
    coordinator: "",
    image: "",
    numberImages: 0,
    gallery: [],
    description: "",
    message: "",
    youtubePlaylist: "",
    sortOrder: 1,
};

function toSlug(text: string) {
    return text
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
}

export function PastoralGroupsManager() {
    const [groups, setGroups] = useState<PastoralGroup[]>([]);
    const [loading, setLoading] = useState(true);
    const [filterType, setFilterType] = useState<"all" | PastoralGroupType>("all");
    const [editing, setEditing] = useState<PastoralGroup | null>(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        loadGroups();
    }, []);

    async function loadGroups() {
        setLoading(true);
        try {
            const data = await pastoralGroupsService.getAll();
            setGroups(data);
        } finally {
            setLoading(false);
        }
    }

    const hierarchicalList = useMemo(() => {
        const result: { item: PastoralGroup; depth: number }[] = [];
        const visit = (parentId: number | null, depth: number) => {
            const children = groups.filter((g) => (g.parentId ?? null) === parentId);
            for (const child of children) {
                result.push({ item: child, depth });
                visit(child.id!, depth + 1);
            }
        };
        visit(null, 0);
        return result.filter(
            ({ item }) => filterType === "all" || item.groupType === filterType
        );
    }, [groups, filterType]);

    const handleOpenNew = (parent?: PastoralGroup) => {
        setEditing({
            ...EMPTY_GROUP,
            parentId: parent?.id ?? null,
            groupType: parent?.groupCode === "3" ? "coro" : "pastoral",
            groupCode: parent ? `${parent.groupCode}_` : "",
        });
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editing || !editing.name.trim() || !editing.groupCode.trim()) return;
        setSaving(true);
        try {
            await pastoralGroupsService.save({
                ...editing,
                slug: editing.slug.trim() || toSlug(editing.name),
            });
            setEditing(null);
            await loadGroups();
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (g: PastoralGroup) => {
        if (!g.id || !window.confirm(`¿Deseas desactivar "${g.name}"?`)) return;
        await pastoralGroupsService.remove(g.id);
        loadGroups();
    };
    return (
        <main className="min-h-[75vh] bg-slate-50 py-8 pt-24">
            <div className="mx-auto max-w-5xl px-4 sm:px-6">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#00a8c6]">
                            Organización Parroquial
                        </p>
                        <h1 className="text-2xl font-bold text-slate-900">
                            Grupos Pastorales y Coros
                        </h1>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            to="/admin"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 sm:text-sm"
                        >
                            <ArrowLeft size={15} /> Panel
                        </Link>
                        <button
                            type="button"
                            onClick={() => handleOpenNew()}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#00a8c6] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#008da5] sm:text-sm"
                        >
                            <Plus size={16} /> Nuevo Grupo
                        </button>
                    </div>
                </div>

                {/* Filtro por Tipo */}
                <div className="mb-5 flex gap-2">
                    {(["all", "coro", "pastoral"] as const).map((t) => (
                        <button
                            key={t}
                            type="button"
                            onClick={() => setFilterType(t)}
                            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${filterType === t
                                    ? "bg-slate-900 text-white"
                                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                                }`}
                        >
                            {t === "all" && "Todos"}
                            {t === "coro" && "Solo Coros"}
                            {t === "pastoral" && "Grupos Pastorales"}
                        </button>
                    ))}
                </div>

                {/* Formulario de Alta y Edición */}
                {editing && (
                    <form
                        onSubmit={handleSave}
                        className="mb-6 space-y-4 rounded-2xl border border-[#00a8c6]/40 bg-white p-5 shadow-sm"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <h2 className="text-base font-bold text-slate-900">
                                {editing.id ? `Editar: ${editing.name}` : "Nuevo Grupo / Coro"}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setEditing(null)}
                                className="text-slate-400 hover:text-slate-700"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3">
                            <div>
                                <label className="mb-1 block text-xs font-bold text-slate-600">
                                    Tipo de Grupo *
                                </label>
                                <select
                                    value={editing.groupType}
                                    onChange={(e) =>
                                        setEditing({
                                            ...editing,
                                            groupType: e.target.value as PastoralGroupType,
                                        })
                                    }
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold"
                                >
                                    <option value="pastoral">Grupo Pastoral</option>
                                    <option value="coro">Coro (Ministerio de Música)</option>
                                </select>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-bold text-slate-600">
                                    Código Jerárquico (ej. 3, 3_1) *
                                </label>
                                <input
                                    required
                                    value={editing.groupCode}
                                    onChange={(e) => setEditing({ ...editing, groupCode: e.target.value })}
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-bold text-slate-600">
                                    Grupo Padre (Opcional)
                                </label>
                                <select
                                    value={editing.parentId ?? ""}
                                    onChange={(e) =>
                                        setEditing({
                                            ...editing,
                                            parentId: e.target.value ? Number(e.target.value) : null,
                                        })
                                    }
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                                >
                                    <option value="">-- Grupo Principal (Raíz) --</option>
                                    {groups
                                        .filter((g) => g.id !== editing.id)
                                        .map((g) => (
                                            <option key={g.id} value={g.id}>
                                                {g.groupCode} · {g.name}
                                            </option>
                                        ))}
                                </select>
                            </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3">
                            <div className="sm:col-span-2">
                                <label className="mb-1 block text-xs font-bold text-slate-600">
                                    Nombre del Grupo / Coro *
                                </label>
                                <input
                                    required
                                    value={editing.name}
                                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-bold text-slate-600">
                                    Coordinador(es)
                                </label>
                                <input
                                    value={editing.coordinator ?? ""}
                                    onChange={(e) => setEditing({ ...editing, coordinator: e.target.value })}
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                                />
                            </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3">
                            <div>
                                <label className="mb-1 block text-xs font-bold text-slate-600">
                                    Imagen Principal (archivo)
                                </label>
                                <input
                                    value={editing.image ?? ""}
                                    onChange={(e) => setEditing({ ...editing, image: e.target.value })}
                                    placeholder="Ej. Voces_del_Señor.png"
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-bold text-slate-600">
                                    Número de Imágenes (Galería)
                                </label>
                                <input
                                    type="number"
                                    min={0}
                                    value={editing.numberImages}
                                    onChange={(e) =>
                                        setEditing({ ...editing, numberImages: Number(e.target.value) })
                                    }
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-bold text-slate-600">
                                    Orden
                                </label>
                                <input
                                    type="number"
                                    min={1}
                                    value={editing.sortOrder}
                                    onChange={(e) =>
                                        setEditing({ ...editing, sortOrder: Number(e.target.value) })
                                    }
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                                />
                            </div>
                        </div>

                        {/* Playlist SOLO visible si el tipo es Coro */}
                        {editing.groupType === "coro" && (
                            <div>
                                <label className="mb-1 block text-xs font-bold text-[#008da5]">
                                    Playlist de YouTube (Exclusivo de Coros)
                                </label>
                                <input
                                    value={editing.youtubePlaylist ?? ""}
                                    onChange={(e) =>
                                        setEditing({ ...editing, youtubePlaylist: e.target.value })
                                    }
                                    placeholder="https://youtube.com..."
                                    className="w-full rounded-xl border border-[#00a8c6]/40 bg-cyan-50/30 px-3 py-2 text-sm"
                                />
                            </div>
                        )}

                        <div>
                            <label className="mb-1 block text-xs font-bold text-slate-600">
                                Descripción corta
                            </label>
                            <textarea
                                rows={2}
                                value={editing.description ?? ""}
                                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-bold text-slate-600">
                                Mensaje / Invitación (acepta HTML)
                            </label>
                            <textarea
                                rows={4}
                                value={editing.message ?? ""}
                                onChange={(e) => setEditing({ ...editing, message: e.target.value })}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs"
                            />
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setEditing(null)}
                                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                disabled={saving}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-[#00a8c6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#008da5]"
                            >
                                <Save size={15} /> {saving ? "Guardando..." : "Guardar Grupo"}
                            </button>
                        </div>
                    </form>
                )}

                {/* Listado Jerárquico */}
                {loading ? (
                    <p className="py-12 text-center text-sm text-slate-400">Cargando grupos...</p>
                ) : (
                    <div className="space-y-2.5">
                        {hierarchicalList.map(({ item, depth }) => (
                            <div
                                key={item.id}
                                style={{ marginLeft: `${depth * 24}px` }}
                                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                            >
                                <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-600">
                                            {item.groupCode}
                                        </span>
                                        <span
                                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${item.groupType === "coro"
                                                    ? "bg-[#00a8c6]/15 text-[#008da5]"
                                                    : "bg-indigo-50 text-indigo-700"
                                                }`}
                                        >
                                            {item.groupType === "coro" ? <Music size={12} /> : <Users size={12} />}
                                            {item.groupType === "coro" ? "Coro" : "Grupo Pastoral"}
                                        </span>
                                        {item.coordinator && (
                                            <span className="text-xs text-slate-500">· Coord: {item.coordinator}</span>
                                        )}
                                    </div>
                                    <h2 className="mt-1 text-base font-bold text-slate-900">{item.name}</h2>
                                    {item.description && (
                                        <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{item.description}</p>
                                    )}
                                </div>

                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => handleOpenNew(item)}
                                        className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                                        title="Agregar subgrupo dentro de este grupo"
                                    >
                                        + Subgrupo
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setEditing(item)}
                                        className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                                        title="Editar"
                                    >
                                        <Edit3 size={15} />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDelete(item)}
                                        className="rounded-xl border border-slate-200 p-2 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                                        title="Eliminar"
                                    >
                                        <Trash2 size={15} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </main>
    );
}

export default PastoralGroupsManager;
