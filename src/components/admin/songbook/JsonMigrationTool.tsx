import { useState } from "react";
import { Upload, CheckCircle2, AlertCircle } from "lucide-react";
import { supabase } from "@/services/supabaseClient";

export function JsonMigrationTool() {
    const [songsJson, setSongsJson] = useState<any[] | null>(null);
    const [schemasJson, setSchemasJson] = useState<any[] | null>(null);
    const [status, setStatus] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleFile = (e: React.ChangeEvent<HTMLInputElement>, type: "songs" | "schemas") => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            try {
                const parsed = JSON.parse(String(ev.target?.result));
                if (type === "songs") setSongsJson(parsed);
                else setSchemasJson(parsed);
                setError("");
            } catch {
                setError(`El archivo de ${type} no es un JSON válido.`);
            }
        };
        reader.readAsText(file);
    };

    const runMigration = async () => {
        if (!songsJson && !schemasJson) return;
        setLoading(true);
        setError("");
        try {
            // 1. Migrar Cantos
            if (songsJson?.length) {
                const { data: catRows } = await supabase.from("song_types").select("id, name");
                const catMap = new Map((catRows ?? []).map((c) => [c.name.toLowerCase().trim(), c.id]));

                for (let i = 0; i < songsJson.length; i++) {
                    const s = songsJson[i];
                    setStatus(`Importando canto ${i + 1}/${songsJson.length}: ${s.name}...`);

                    // Autores
                    const authorIds: number[] = [];
                    for (const a of s.authors ?? []) {
                        if (!a.name) continue;
                        const { data: found } = await supabase.from("authors").select("id").eq("name", a.name).maybeSingle();
                        if (found) authorIds.push(found.id);
                        else {
                            const { data: created } = await supabase.from("authors").insert({ name: a.name }).select("id").single();
                            if (created) authorIds.push(created.id);
                        }
                    }

                    // Categorías
                    const categoryIds = (s.categories ?? [])
                        .map((c: any) => catMap.get(String(c.name ?? "").toLowerCase().trim()))
                        .filter(Boolean);

                    // Secciones y líneas
                    const sections = (s.sections ?? [])
                        .filter((sec: any) => Array.isArray(sec.lines) && sec.lines.length > 0)
                        .map((sec: any, sIdx: number) => ({
                            typeSectionId: sec.type === "chorus" ? 4 : sec.type === "intro" ? 1 : 2,
                            sectionNumber: sec.number ?? sIdx + 1,
                            sectionOrder: sec.order ?? sIdx + 1,
                            details: sec.lines.map((l: any, lIdx: number) => ({
                                typeDetailId: l.type === "H" ? 1 : l.type === "M" ? 2 : 3,
                                lineOrder: l.order ?? lIdx + 1,
                                songText: l.text ?? "",
                            })),
                        }));

                    await supabase.rpc("save_full_song", {
                        payload: {
                            id: s.id,
                            slug: s.slug,
                            name: s.name,
                            chord: s.tonality || "C",
                            tempo: s.tempo ?? null,
                            metricId: 1,
                            capoTasto: s.CapoTasto ?? s.capoTasto ?? null,
                            isRepeatVerse: Boolean(s.IsRepeatVerse ?? s.isRepeatVerse ?? false),
                            authorIds,
                            categoryIds,
                            sections,
                            links: (s.songlinks ?? []).map((lk: any, idx: number) => ({
                                platformName: lk.platformName,
                                linkUrl: lk.linkUrl,
                                priority: lk.priority ?? idx + 1,
                            })),
                        },
                    });
                }
            }

            // 2. Migrar Esquemas / Playlists
            if (schemasJson?.length) {
                for (let i = 0; i < schemasJson.length; i++) {
                    const sc = schemasJson[i];
                    setStatus(`Importando esquema ${i + 1}/${schemasJson.length}: ${sc.name}...`);

                    const { data: pl } = await supabase
                        .from("playlists")
                        .upsert({ id: sc.playId, slug: sc.slugPlayList, name: sc.name, is_active: true }, { onConflict: "slug" })
                        .select("id")
                        .single();

                    if (pl && Array.isArray(sc.songs)) {
                        await supabase.from("playlist_songs").delete().eq("playlist_id", pl.id);
                        const rows = sc.songs.map((item: any, idx: number) => ({
                            playlist_id: pl.id,
                            song_id: item.id,
                            position: idx + 1,
                        }));
                        if (rows.length) await supabase.from("playlist_songs").insert(rows);
                    }
                }
            }

            setStatus("¡Migración completada con éxito! Todos tus cantos y esquemas ya están en Supabase.");
        } catch (err: any) {
            setError(err.message || "Error durante la migración.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#00a8c6]">
                Herramienta Super Admin
            </p>
            <h2 className="mt-1 text-lg font-bold text-slate-900">
                Importación Masiva desde JSON Histórico
            </h2>
            <p className="mt-1 mb-4 text-xs text-slate-500">
                Selecciona tus archivos <code>songs.json</code> y <code>schemas.json</code> para cargarlos en Supabase conservando sus IDs y slugs.
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold text-slate-700 hover:border-[#00a8c6]">
                    <Upload size={16} className="text-[#00a8c6]" />
                    <span>{songsJson ? `songs.json (${songsJson.length} cantos)` : "Seleccionar songs.json"}</span>
                    <input type="file" accept=".json" onChange={(e) => handleFile(e, "songs")} className="hidden" />
                </label>

                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold text-slate-700 hover:border-[#00a8c6]">
                    <Upload size={16} className="text-emerald-600" />
                    <span>{schemasJson ? `schemas.json (${schemasJson.length} esquemas)` : "Seleccionar schemas.json"}</span>
                    <input type="file" accept=".json" onChange={(e) => handleFile(e, "schemas")} className="hidden" />
                </label>
            </div>

            {error && (
                <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-red-50 p-3 text-xs font-medium text-red-700">
                    <AlertCircle size={15} /> {error}
                </p>
            )}

            {status && (
                <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
                    <CheckCircle2 size={15} /> {status}
                </p>
            )}

            <button
                type="button"
                disabled={loading || (!songsJson && !schemasJson)}
                onClick={runMigration}
                className="mt-4 rounded-xl bg-[#00a8c6] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#008da5] disabled:opacity-40 sm:text-sm"
            >
                {loading ? "Importando..." : "Ejecutar Importación a Supabase"}
            </button>
        </div>
    );
}
