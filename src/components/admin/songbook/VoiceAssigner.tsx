import { useEffect, useState } from "react";
import { UserPlus, X } from "lucide-react";
import { supabase } from "@/services/supabaseClient";
import {
    pastoralGroupsService,
    type PastoralGroup,
} from "@/services/pastoral-groups.service";

interface VoiceAssignerProps {
    selectedText: string;
    voices: any[];
    onSelectVoice: (
        voicePartId: number,
        choirId: number | null,
        arrangementName: string
    ) => void;
    onVoiceCreated: (newVoice: any) => void;
    onClose: () => void;
}

export function VoiceAssigner({
    selectedText,
    voices,
    onSelectVoice,
    onVoiceCreated,
    onClose,
}: VoiceAssignerProps) {
    const [choirs, setChoirs] = useState<PastoralGroup[]>([]);
    const [selectedChoirId, setSelectedChoirId] = useState<number | null>(null);
    const [arrangementName, setArrangementName] = useState("Arreglo Principal");
    const [newVoiceName, setNewVoiceName] = useState("");
    const [newVoiceColor, setNewVoiceColor] = useState("#00a8c6");

    useEffect(() => {
        pastoralGroupsService.getChoirsOnly().then(setChoirs);
    }, []);

    const filteredVoices = voices.filter(
        (v) =>
            v.choirId === null ||
            v.choirId === undefined ||
            v.choirId === selectedChoirId
    );

    const handleCreatePerson = async () => {
        if (!newVoiceName.trim()) return;
        const { data, error } = await supabase
            .from("voice_parts")
            .insert({
                name: newVoiceName.trim(),
                color_hex: newVoiceColor,
                is_soloist: true,
                choir_id: selectedChoirId,
            })
            .select("id, name, colorHex:color_hex, isSoloist:is_soloist, choirId:choir_id")
            .single();

        if (!error && data) {
            onVoiceCreated(data);
            setNewVoiceName("");
            onSelectVoice(
                data.id,
                selectedChoirId,
                arrangementName.trim() || "Arreglo Principal"
            );
        }
    };

    return (
        <div className="ml-10 rounded-2xl border border-[#00a8c6]/40 bg-slate-50 p-3.5 shadow-sm">
            <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">
                    Asignar voz a: <span className="text-[#008da5]">"{selectedText}"</span>
                </span>
                <button
                    type="button"
                    onClick={onClose}
                    className="text-slate-400 hover:text-slate-700"
                >
                    <X size={15} />
                </button>
            </div>

            <div className="mb-2.5 grid gap-2 sm:grid-cols-2">
                <select
                    value={selectedChoirId ?? ""}
                    onChange={(e) =>
                        setSelectedChoirId(e.target.value ? Number(e.target.value) : null)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#00a8c6] focus:outline-none"
                >
                    <option value="">Todos los coros (Voz general)</option>
                    {choirs.map((c) => (
                        <option key={c.id} value={c.id}>
                            Solo para: {c.name}
                        </option>
                    ))}
                </select>

                <input
                    value={arrangementName}
                    onChange={(e) => setArrangementName(e.target.value)}
                    placeholder="Nombre del arreglo (ej. Dominical, Solemne)..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-[#00a8c6] focus:outline-none"
                />
            </div>

            <div className="mb-3 flex flex-wrap gap-1.5">
                {filteredVoices.map((v: any) => (
                    <button
                        key={v.id}
                        type="button"
                        onClick={() =>
                            onSelectVoice(
                                v.id,
                                selectedChoirId,
                                arrangementName.trim() || "Arreglo Principal"
                            )
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-[#00a8c6]"
                    >
                        <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: v.colorHex }}
                        />
                        {v.name}
                    </button>
                ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-2.5">
                <input
                    value={newVoiceName}
                    onChange={(e) => setNewVoiceName(e.target.value)}
                    placeholder="Nueva persona o voz (ej. Juan Solista)..."
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-[#00a8c6] focus:outline-none"
                />
                <input
                    type="color"
                    value={newVoiceColor}
                    onChange={(e) => setNewVoiceColor(e.target.value)}
                    className="h-8 w-9 cursor-pointer rounded-lg border border-slate-200 bg-white p-0.5"
                />
                <button
                    type="button"
                    onClick={handleCreatePerson}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#00a8c6] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#008da5]"
                >
                    <UserPlus size={14} /> Agregar y asignar
                </button>
            </div>
        </div>
    );
}
