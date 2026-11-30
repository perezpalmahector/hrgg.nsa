import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Calendar, Check, Clock, MapPin, Plus, Trash2 } from "lucide-react";
import { schedulesService } from "@/services/schedules.service";
import { schemasService } from "@/services/schemas.service";
import { parishData } from "@/services/parishData";

export function SchedulesManager() {
    const [schedules, setSchedules] = useState<any[]>([]);
    const [choirs, setChoirs] = useState<any[]>([]);
    const [schemas, setSchemas] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [savedId, setSavedId] = useState<number | null>(null);

    const [excScheduleId, setExcScheduleId] = useState<number | null>(null);
    const [excFrom, setExcFrom] = useState("");
    const [excTo, setExcTo] = useState("");
    const [excChoirId, setExcChoirId] = useState<number | "">("");
    const [excSlug, setExcSlug] = useState("");

    useEffect(() => {
        loadAll();
    }, []);

    async function loadAll() {
        setLoading(true);
        try {
            const [schData, chData, plData] = await Promise.all([
                schedulesService.getAllSchedules(),
                schedulesService.getChoirs(),
                schemasService.getSchemas(),
            ]);
            setSchedules(schData);
            setChoirs(chData);
            setSchemas(plData);
        } finally {
            setLoading(false);
        }
    }

    const getPlaceName = (placeId: number) =>
        parishData.places?.find((p) => p.placeId === placeId)?.placeName ?? "Parroquia";

    const groupedData = useMemo(() => {
        const serviceMap = new Map<
            number,
            { serviceId: number; serviceName: string; places: Map<number, { placeId: number; placeName: string; items: any[] }> }
        >();

        for (const row of schedules) {
            const sId = row.serviceId;
            const sName = row.service?.name ?? "Servicio";
            if (!serviceMap.has(sId)) {
                serviceMap.set(sId, { serviceId: sId, serviceName: sName, places: new Map() });
            }
            const sGroup = serviceMap.get(sId)!;
            if (!sGroup.places.has(row.placeId)) {
                sGroup.places.set(row.placeId, {
                    placeId: row.placeId,
                    placeName: getPlaceName(row.placeId),
                    items: [],
                });
            }
            sGroup.places.get(row.placeId)!.items.push(row);
        }

        return Array.from(serviceMap.values()).map((s) => ({
            ...s,
            places: Array.from(s.places.values()),
        }));
    }, [schedules]);

    const handleFieldChange = (id: number, field: "choirId" | "playlistSlug", value: any) => {
        setSchedules((prev) => prev.map((s) => (s.id === id ? { ...s, [field]: value } : s)));
    };

    const handleSaveRow = async (row: any) => {
        await schedulesService.updateScheduleAssignment(
            row.id,
            row.choirId ? Number(row.choirId) : null,
            row.playlistSlug || null
        );
        setSavedId(row.id);
        setTimeout(() => setSavedId(null), 2000);
    };

    const handleCreateException = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!excScheduleId || !excFrom || !excTo || !excSlug) return;
        await schedulesService.addException({
            scheduleId: excScheduleId,
            validFrom: excFrom,
            validTo: excTo,
            choirId: excChoirId ? Number(excChoirId) : null,
            playlistSlug: excSlug,
        });
        setExcScheduleId(null);
        setExcFrom("");
        setExcTo("");
        setExcChoirId("");
        setExcSlug("");
        loadAll();
    };

    const handleDeleteException = async (id: number) => {
        await schedulesService.deleteException(id);
        loadAll();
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
                            Horarios, Coros y Esquemas Asignados
                        </h1>
                    </div>

                    <Link
                        to="/admin"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 sm:text-sm"
                    >
                        <ArrowLeft size={15} /> Panel
                    </Link>
                </div>

                {loading ? (
                    <p className="py-12 text-center text-sm text-slate-400">Cargando horarios...</p>
                ) : (
                    <div className="space-y-8">
                        {groupedData.map((serviceGroup) => (
                            <section key={serviceGroup.serviceId} className="space-y-4">
                                <div className="border-b border-slate-200 pb-2">
                                    <h2 className="text-lg font-bold text-slate-900">
                                        {serviceGroup.serviceName}
                                    </h2>
                                </div>

                                {serviceGroup.places.map((placeGroup) => (
                                    <div key={placeGroup.placeId} className="space-y-3 sm:pl-3">
                                        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#008da5]">
                                            <MapPin size={14} />
                                            <span>{placeGroup.placeName}</span>
                                        </div>

                                        {placeGroup.items.map((row) => (
                                            <div
                                                key={row.id}
                                                className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                                            >
                                                {/* Fila 1: Día/Hora y Botones de Acción */}
                                                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                                                        <Clock size={15} className="shrink-0 text-[#00a8c6]" />
                                                        <span>
                                                            {row.dayName} · {row.startHour}{" "}
                                                            {row.endHour ? `- ${row.endHour}` : ""}
                                                        </span>
                                                    </div>

                                                    <div className="flex items-center gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setExcScheduleId(excScheduleId === row.id ? null : row.id)
                                                            }
                                                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
                                                            title="Programar excepción por fecha especial"
                                                        >
                                                            <Calendar size={14} />
                                                            <span>Excepción</span>
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() => handleSaveRow(row)}
                                                            className={`inline-flex items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-semibold text-white transition ${savedId === row.id
                                                                    ? "bg-emerald-600"
                                                                    : "bg-[#00a8c6] hover:bg-[#008da5]"
                                                                }`}
                                                        >
                                                            <Check size={14} />
                                                            <span>{savedId === row.id ? "Guardado" : "Guardar"}</span>
                                                        </button>
                                                    </div>
                                                </div>

                                                {/* Fila 2: Selectores de Coro y Esquema (50% / 50% sin desbordar) */}
                                                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                                    <div className="min-w-0">
                                                        <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                                                            Coro asignado
                                                        </label>
                                                        <select
                                                            value={row.choirId ?? ""}
                                                            onChange={(e) =>
                                                                handleFieldChange(
                                                                    row.id,
                                                                    "choirId",
                                                                    e.target.value ? Number(e.target.value) : null
                                                                )
                                                            }
                                                            className="w-full truncate rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#00a8c6] focus:bg-white focus:outline-none sm:text-sm"
                                                        >
                                                            <option value="">-- Sin coro --</option>
                                                            {choirs.map((c) => (
                                                                <option key={c.choirId} value={c.choirId}>
                                                                    {c.choirName}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </div>

                                                    <div className="min-w-0">
                                                        <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                                                            Esquema de cantos
                                                        </label>
                                                        <select
                                                            value={row.playlistSlug ?? ""}
                                                            onChange={(e) =>
                                                                handleFieldChange(row.id, "playlistSlug", e.target.value)
                                                            }
                                                            className="w-full truncate rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#00a8c6] focus:bg-white focus:outline-none sm:text-sm"
                                                        >
                                                            <option value="">-- Sin esquema --</option>
                                                            {schemas.map((sc) => (
                                                                <option key={sc.playId} value={sc.slugPlayList}>
                                                                    {sc.name}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                </div>

                                                {/* Lista de excepciones activas */}
                                                {row.exceptions?.length > 0 && (
                                                    <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3">
                                                        {row.exceptions.map((ex: any) => {
                                                            const scName =
                                                                schemas.find((s) => s.slugPlayList === ex.playlistSlug)?.name ??
                                                                ex.playlistSlug;
                                                            return (
                                                                <div
                                                                    key={ex.id}
                                                                    className="flex items-center justify-between gap-2 rounded-xl bg-amber-50/80 px-3 py-2 text-xs text-amber-900"
                                                                >
                                                                    <span className="min-w-0 flex-1 break-words">
                                                                        <strong>
                                                                            Excepción ({ex.validFrom} al {ex.validTo}):
                                                                        </strong>{" "}
                                                                        {scName}
                                                                    </span>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleDeleteException(ex.id)}
                                                                        className="shrink-0 rounded-lg p-1 text-amber-700 transition hover:bg-amber-100 hover:text-red-600"
                                                                        title="Eliminar excepción"
                                                                    >
                                                                        <Trash2 size={14} />
                                                                    </button>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                )}

                                                {/* Formulario responsivo para nueva excepción */}
                                                {excScheduleId === row.id && (
                                                    <form
                                                        onSubmit={handleCreateException}
                                                        className="mt-3 space-y-2.5 rounded-xl border border-amber-200 bg-amber-50/50 p-3"
                                                    >
                                                        <p className="text-[11px] font-bold uppercase tracking-wider text-amber-900">
                                                            Programar fecha especial
                                                        </p>
                                                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                                            <div className="min-w-0">
                                                                <label className="mb-0.5 block text-[10px] font-semibold text-amber-800">
                                                                    Desde
                                                                </label>
                                                                <input
                                                                    type="date"
                                                                    required
                                                                    value={excFrom}
                                                                    onChange={(e) => setExcFrom(e.target.value)}
                                                                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                                                                />
                                                            </div>
                                                            <div className="min-w-0">
                                                                <label className="mb-0.5 block text-[10px] font-semibold text-amber-800">
                                                                    Hasta
                                                                </label>
                                                                <input
                                                                    type="date"
                                                                    required
                                                                    value={excTo}
                                                                    onChange={(e) => setExcTo(e.target.value)}
                                                                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                                                                />
                                                            </div>

                                                            <div className="min-w-0">
                                                                <label className="mb-0.5 block text-[10px] font-semibold text-amber-800">
                                                                    Coro (opcional)
                                                                </label>
                                                                <select
                                                                    value={excChoirId}
                                                                    onChange={(e) =>
                                                                        setExcChoirId(e.target.value ? Number(e.target.value) : "")
                                                                    }
                                                                    className="w-full truncate rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                                                                >
                                                                    <option value="">Mismo coro asignado</option>
                                                                    {choirs.map((c) => (
                                                                        <option key={c.choirId} value={c.choirId}>
                                                                            {c.choirName}
                                                                        </option>
                                                                    ))}
                                                                </select>
                                                            </div>

                                                            <div className="min-w-0">
                                                                <label className="mb-0.5 block text-[10px] font-semibold text-amber-800">
                                                                    Esquema especial *
                                                                </label>
                                                                <select
                                                                    required
                                                                    value={excSlug}
                                                                    onChange={(e) => setExcSlug(e.target.value)}
                                                                    className="w-full truncate rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                                                                >
                                                                    <option value="">Selecciona esquema...</option>
                                                                    {schemas.map((sc) => (
                                                                        <option key={sc.playId} value={sc.slugPlayList}>
                                                                            {sc.name}
                                                                        </option>
                                                                    ))}
                                                                </select>
                                                            </div>
                                                        </div>

                                                        <div className="flex justify-end pt-1">
                                                            <button
                                                                type="submit"
                                                                className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-700"
                                                            >
                                                                <Plus size={14} /> Fijar excepción
                                                            </button>
                                                        </div>
                                                    </form>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                ))}
                            </section>
                        ))}
                    </div>
                )}
            </div>
        </main>
    );
}

export default SchedulesManager;
