import {
    BookOpen,
    ChevronLeft,
    ChevronRight,
    ExternalLink,
    FastForward,
    Music2,
    Pause,
    Play,
    Printer,
    RotateCcw,
    X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { transposeText, transposeTonality } from "@/services/utils/music-transpose.util";
import {
    extractMelodyNotes,
    playMelodyLine,
    playSingleMelodyNote,
    splitMelodyChunkToNotes,
} from "@/services/utils/melody-player.util";
import { printSingleSongPdf } from "@/services/utils/song-export.util";


type SongLink = { linkId: number; platformName: string; linkUrl: string };
type SongAuthor = { name: string };
type SongPerformer = { name: string };
type SongCategory = { id?: number; name?: string };

export type SongArrangementItem = {
    id: number;
    choirId?: number | null;
    name: string;
    description?: string;
    isDefault?: boolean;
};

export type SongLineVoice = {
    startIndex: number;
    endIndex: number;
    voiceName?: string;
    colorHex?: string;
    arrangementName?: string | null;
};

type SongLine = {
    id: number;
    type: string;
    arrangementId?: number | null;
    order: number;
    text: string;
    noteDurations?: number[] | null;
    voices?: SongLineVoice[];
};

type SongSection = {
    id: number;
    type: string;
    order: number;
    number?: number;
    lines: SongLine[];
};

export type Song = {
    id: number;
    slug: string;
    name: string;
    choirId?: number;
    isStrophic?: boolean;
    melodyNoteDuration?: number;
    tonality?: string;
    capotraste?: number;
    arrangements?: SongArrangementItem[];
    songlinks?: SongLink[];
    authors?: SongAuthor[];
    performers?: SongPerformer[];
    categories?: SongCategory[];
    sections?: SongSection[];
};

type SongDetailProps = {
    song: Song | null;
    songs?: Song[];
    mode?: "lyrics" | "full";
    choirName?: string;
    onClose: () => void;
    onNavigate?: (song: Song, mode: "lyrics" | "full") => void;
};

export function SongDetail({
    song,
    songs = [],
    mode = "lyrics",
    choirName,
    onClose,
    onNavigate,
}: SongDetailProps) {
    const scrollRef = useRef<HTMLDivElement | null>(null);
    const animationRef = useRef<number | null>(null);
    const lastTimeRef = useRef<number | null>(null);
    const stopMelodyRef = useRef<(() => void) | null>(null);

    const [isAutoScrolling, setIsAutoScrolling] = useState(false);
    const [speed, setSpeed] = useState(20);
    const [transpose, setTranspose] = useState(0);

    const [showMelody, setShowMelody] = useState(true);
    const [showArrangement, setShowArrangement] = useState(true);
    const [showHarmonyAllVerses, setShowHarmonyAllVerses] = useState(false);
    const [showMelodyAllVerses, setShowMelodyAllVerses] = useState(false);
    const [selectedArrangementId, setSelectedArrangementId] = useState<number | "all">("all");

    const [playingLineId, setPlayingLineId] = useState<number | null>(null);
    const [stepNoteState, setStepNoteState] = useState<{
        lineId: number;
        index: number;
        label: string;
    } | null>(null);

    const currentIndex = useMemo(
        () => (song ? songs.findIndex((item) => item.id === song.id || item.slug === song.slug) : -1),
        [song, songs]
    );

    const hasNavigation = currentIndex >= 0 && songs.length > 1;
    const previousIndex = currentIndex === 0 ? songs.length - 1 : currentIndex - 1;
    const nextIndex = currentIndex === songs.length - 1 ? 0 : currentIndex + 1;

    const capo =
        typeof song?.capotraste === "number" && Number.isFinite(song.capotraste)
            ? Math.max(0, Math.round(song.capotraste))
            : null;

    const displayedTonality = song?.tonality ? transposeTonality(song.tonality, transpose) : undefined;
    const soundingTonality = song?.tonality ? transposeTonality(song.tonality, transpose + (capo ?? 0)) : undefined;

    const isStrophicSong = song?.isStrophic ?? true;

    useEffect(() => {
        stopMelodyRef.current?.();
        setPlayingLineId(null);
        setStepNoteState(null);
        setTranspose(0);
        setShowHarmonyAllVerses(false);
        setShowMelodyAllVerses(false);
        const choirMatch =
            song?.arrangements?.find((a) => a.choirId === song?.choirId) ??
            song?.arrangements?.find((a) => a.isDefault) ??
            song?.arrangements?.at(0);
        setSelectedArrangementId(choirMatch ? choirMatch.id : "all");
    }, [song?.id, song?.choirId]);

    useEffect(() => {
        return () => {
            stopMelodyRef.current?.();
        };
    }, []);
    const filteredSections = useMemo(() => {
        if (!song?.sections) return [];

        const verses = song.sections.filter((s) => s.type.toLowerCase() === "verse");
        const firstVerse = verses[0];
        const firstVerseH = (firstVerse?.lines ?? []).filter((l) => l.type.toUpperCase() === "H");
        const firstVerseM = (firstVerse?.lines ?? []).filter((l) => l.type.toUpperCase() === "M");

        let verseIndex = -1;

        return song.sections
            .map((section) => {
                const isVerse = section.type.toLowerCase() === "verse";
                if (isVerse) verseIndex += 1;

                const rawLines = Array.isArray(section.lines) ? section.lines : [];

                if (mode === "lyrics") {
                    return {
                        ...section,
                        lines: rawLines.filter((line) => line.type.toUpperCase() === "L"),
                    };
                }

                let workingLines = [...rawLines];
                if (isStrophicSong && isVerse && verseIndex > 0) {
                    const groups: { h?: SongLine; m?: SongLine; a: SongLine[]; l?: SongLine }[] = [];
                    let current: { h?: SongLine; m?: SongLine; a: SongLine[]; l?: SongLine } = { a: [] };

                    for (const line of workingLines) {
                        const t = line.type.toUpperCase();
                        if (t === "H") {
                            if (current.h || current.l) { groups.push(current); current = { a: [] }; }
                            current.h = line;
                        } else if (t === "M") {
                            if (current.m || current.l) { groups.push(current); current = { a: [] }; }
                            current.m = line;
                        } else if (t === "A") {
                            if (current.l) { groups.push(current); current = { a: [] }; }
                            current.a.push(line);
                        } else if (t === "L") {
                            current.l = line;
                            groups.push(current);
                            current = { a: [] };
                        }
                    }
                    if (current.h || current.m || current.a.length > 0 || current.l) {
                        groups.push(current);
                    }

                    const rebuilt: SongLine[] = [];
                    groups.forEach((grp, idx) => {
                        const effectiveH =
                            grp.h ??
                            (showHarmonyAllVerses && firstVerseH[idx]
                                ? { ...firstVerseH[idx], id: Number(`${section.id}${idx}1`) }
                                : undefined);

                        const effectiveM =
                            grp.m ??
                            (showMelody && showMelodyAllVerses && firstVerseM[idx]
                                ? { ...firstVerseM[idx], id: Number(`${section.id}${idx}2`) }
                                : undefined);

                        if (effectiveH) rebuilt.push(effectiveH);
                        if (effectiveM) rebuilt.push(effectiveM);
                        rebuilt.push(...grp.a);
                        if (grp.l) rebuilt.push(grp.l);
                    });

                    workingLines = rebuilt;
                }


                const lines = workingLines.filter((line) => {
                    const type = line.type.toUpperCase();
                    if (type === "M" && !showMelody) return false;
                    if (type === "A") {
                        if (!showArrangement) return false;
                        if (selectedArrangementId !== "all" && line.arrangementId !== selectedArrangementId) {
                            return false;
                        }
                    }
                    return true;
                });

                return { ...section, lines };
            })
            .filter((section) => section.lines.length > 0);
    }, [
        song,
        mode,
        isStrophicSong,
        showMelody,
        showArrangement,
        showHarmonyAllVerses,
        showMelodyAllVerses,
        selectedArrangementId,
    ]);

    useEffect(() => {
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = "";
        };
    }, []);

    useEffect(() => {
        setIsAutoScrolling(false);
        lastTimeRef.current = null;
        if (animationRef.current !== null) {
            cancelAnimationFrame(animationRef.current);
            animationRef.current = null;
        }
        if (scrollRef.current) scrollRef.current.scrollTop = 0;
    }, [song?.id, mode]);

    useEffect(() => {
        if (!isAutoScrolling) {
            if (animationRef.current !== null) {
                cancelAnimationFrame(animationRef.current);
                animationRef.current = null;
            }
            lastTimeRef.current = null;
            return;
        }

        const scroll = (timestamp: number) => {
            const element = scrollRef.current;
            if (!element) return;
            if (lastTimeRef.current === null) lastTimeRef.current = timestamp;
            const delta = timestamp - lastTimeRef.current;
            lastTimeRef.current = timestamp;
            element.scrollTop += (speed * delta) / 1000;

            if (element.scrollTop + element.clientHeight >= element.scrollHeight - 2) {
                setIsAutoScrolling(false);
                lastTimeRef.current = null;
                animationRef.current = null;
                return;
            }
            animationRef.current = requestAnimationFrame(scroll);
        };

        animationRef.current = requestAnimationFrame(scroll);
        return () => {
            if (animationRef.current !== null) cancelAnimationFrame(animationRef.current);
            animationRef.current = null;
            lastTimeRef.current = null;
        };
    }, [isAutoScrolling, speed]);

    if (!song) return null;

    const activeArrangementName =
        selectedArrangementId !== "all"
            ? song.arrangements?.find((a) => a.id === selectedArrangementId)?.name
            : null;

    const renderLyricsWithVoices = (text: string, voices?: SongLineVoice[]) => {
        const visibleVoices = (voices ?? []).filter(
            (v) =>
                !activeArrangementName ||
                !v.arrangementName ||
                v.arrangementName === activeArrangementName
        );
        if (visibleVoices.length === 0) return text;

        const points = new Set<number>([0, text.length]);
        visibleVoices.forEach((v) => {
            points.add(Math.max(0, Math.min(text.length, v.startIndex)));
            points.add(Math.max(0, Math.min(text.length, v.endIndex)));
        });

        const sortedPoints = Array.from(points).sort((a, b) => a - b);
        const parts: React.ReactNode[] = [];

        for (let i = 0; i < sortedPoints.length - 1; i++) {
            const start = sortedPoints[i];
            const end = sortedPoints[i + 1];
            if (end <= start) continue;

            const activeVoices = visibleVoices.filter(
                (v) => v.startIndex <= start && v.endIndex >= end
            );

            if (activeVoices.length === 0) {
                parts.push(<span key={`t-${i}`}>{text.slice(start, end)}</span>);
            } else {
                const names = Array.from(
                    new Set(activeVoices.map((v) => v.voiceName).filter(Boolean))
                ).join(" + ");
                const color = activeVoices[0]?.colorHex || "#00a8c6";
                parts.push(
                    <span
                        key={`v-${i}`}
                        className="choir-voice-segment"
                        style={{
                            backgroundColor: `${color}22`,
                            borderBottom: `2px solid ${color}`,
                            borderRadius: "4px",
                            padding: "0 2px",
                            fontWeight: 600,
                        }}
                    >
                        {names && (
                            <sup
                                className="choir-voice-badge"
                                style={{ color, fontSize: "0.72em", fontWeight: 700, marginRight: "2px" }}
                            >
                                [{names}]
                            </sup>
                        )}
                        {text.slice(start, end)}
                    </span>
                );
            }
        }
        return parts;
    };
    return (
        <div
            className="choir-song-detail-overlay"
            role="dialog"
            aria-modal="true"
            aria-label={`Detalle del canto ${song.name}`}
            onClick={onClose}
        >
            <div className="choir-song-detail" onClick={(e) => e.stopPropagation()}>
                <header className="choir-song-detail-header">
                    <div className="choir-song-detail-heading">
                        <div className="choir-song-detail-icon">
                            {mode === "lyrics" ? <BookOpen size={24} /> : <Music2 size={24} />}
                        </div>
                        <div>
                            <span>{mode === "lyrics" ? "Letra del canto" : "Detalle del canto"}</span>
                            <h2>{song.name}</h2>
                        </div>
                    </div>
                    <button type="button" className="choir-song-detail-close" onClick={onClose} aria-label="Cerrar detalle">
                        <X size={24} strokeWidth={2} />
                    </button>
                </header>

                {hasNavigation && (
                    <div className="choir-song-navigation">
                        <button type="button" onClick={() => onNavigate?.(songs[previousIndex], mode)} className="choir-song-navigation-button">
                            <ChevronLeft size={18} />
                            <span>Anterior</span>
                        </button>
                        <span className="choir-song-navigation-position">{currentIndex + 1} / {songs.length}</span>
                        <button type="button" onClick={() => onNavigate?.(songs[nextIndex], mode)} className="choir-song-navigation-button">
                            <span>Siguiente</span>
                            <ChevronRight size={18} />
                        </button>
                    </div>
                )}

                <div className="choir-song-detail-toolbar">
                    <div className="choir-song-detail-mode" style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}>
                        {mode === "lyrics" ? (
                            <span>Solo letra</span>
                        ) : (
                            <>
                                <label style={{ display: "inline-flex", alignItems: "center", gap: "4px", cursor: "pointer", fontSize: "12px", fontWeight: 600, color: "#7e22ce" }}>
                                    <input
                                        type="checkbox"
                                        checked={showMelody}
                                        onChange={() => setShowMelody((v) => !v)}
                                    />
                                    Melodía (M)
                                </label>
                                <label style={{ display: "inline-flex", alignItems: "center", gap: "4px", cursor: "pointer", fontSize: "12px", fontWeight: 600, color: "#047857" }}>
                                    <input
                                        type="checkbox"
                                        checked={showArrangement}
                                        onChange={() => setShowArrangement((v) => !v)}
                                    />
                                    Arreglo (A)
                                </label>
                                {isStrophicSong && (
                                    <>
                                        <label style={{ display: "inline-flex", alignItems: "center", gap: "4px", cursor: "pointer", fontSize: "12px", fontWeight: 600, color: "#8c6d23" }}>
                                            <input
                                                type="checkbox"
                                                checked={showHarmonyAllVerses}
                                                onChange={() => setShowHarmonyAllVerses((v) => !v)}
                                            />
                                            Armonía en todas las estrofas
                                        </label>
                                        <label style={{ display: "inline-flex", alignItems: "center", gap: "4px", cursor: "pointer", fontSize: "12px", fontWeight: 600, color: "#566a72" }}>
                                            <input
                                                type="checkbox"
                                                checked={showMelodyAllVerses}
                                                onChange={() => setShowMelodyAllVerses((v) => !v)}
                                            />
                                            Melodía en todas las estrofas
                                        </label>
                                    </>
                                )}
                                {song.arrangements && song.arrangements.length > 0 && showArrangement && (
                                    <select
                                        value={selectedArrangementId}
                                        onChange={(e) =>
                                            setSelectedArrangementId(
                                                e.target.value === "all" ? "all" : Number(e.target.value)
                                            )
                                        }
                                        style={{
                                            fontSize: "12px",
                                            padding: "2px 8px",
                                            borderRadius: "8px",
                                            border: "1px solid #a7f3d0",
                                            backgroundColor: "#ecfdf5",
                                            color: "#065f46",
                                            fontWeight: 600,
                                        }}
                                    >
                                        <option value="all">Todos los arreglos</option>
                                        {song.arrangements.map((arr) => (
                                            <option key={arr.id} value={arr.id}>
                                                {arr.name}
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </>
                        )}
                    </div>
                    <div className="choir-song-scroll-controls">
                        <button
                            type="button"
                            className="choir-song-scroll-button"
                            onClick={() => printSingleSongPdf({ song, choirName })}
                            title="Imprimir / Guardar PDF del canto"
                        >
                            <Printer size={17} />
                        </button>
                        <button type="button" className="choir-song-scroll-button" onClick={() => { setIsAutoScrolling(false); scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" }); }} title="Volver al inicio">
                            <RotateCcw size={17} />
                        </button>
                        <button type="button" className={`choir-song-scroll-play ${isAutoScrolling ? "is-running" : ""}`} onClick={() => setIsAutoScrolling((v) => !v)}>
                            {isAutoScrolling ? <><Pause size={17} /><span>Pausar</span></> : <><Play size={17} /><span>Desplazar</span></>}
                        </button>
                        <label className="choir-song-speed">
                            <FastForward size={15} />
                            <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
                                <option value={14}>Lento</option>
                                <option value={20}>Normal</option>
                                <option value={30}>Rápido</option>
                                <option value={42}>Muy rápido</option>
                            </select>
                        </label>
                    </div>
                </div>

                <div ref={scrollRef} className="choir-song-detail-body">
                    {mode === "full" && (
                        <>
                            <div className="choir-song-meta">
                                {displayedTonality && (
                                    <div className="choir-song-meta-item">
                                        <span>Tonalidad</span>
                                        <strong>{displayedTonality}</strong>
                                        <div className="choir-song-transpose">
                                            <button type="button" onClick={() => setTranspose((v) => v - 1)} title="Bajar medio tono">-½</button>
                                            <button type="button" onClick={() => setTranspose(0)} title="Restablecer tonalidad original">
                                                {transpose > 0 ? `+${transpose}` : transpose}
                                            </button>
                                            <button type="button" onClick={() => setTranspose((v) => v + 1)} title="Subir medio tono">+½</button>
                                        </div>
                                    </div>
                                )}
                                {capo !== null && capo > 0 && (
                                    <div className="choir-song-meta-item">
                                        <span>Capotraste</span>
                                        <strong>Traste {capo} {soundingTonality ? `(Suena ${soundingTonality})` : ""}</strong>
                                    </div>
                                )}
                                {song.authors && song.authors.length > 0 && (
                                    <div className="choir-song-meta-item">
                                        <span>Autor</span>
                                        <strong>{song.authors.map((a) => a.name).join(", ")}</strong>
                                    </div>
                                )}
                            </div>

                            {song.songlinks && song.songlinks.length > 0 && (
                                <div className="choir-song-links">
                                    {song.songlinks.map((link) => (
                                        <a key={link.linkId} href={link.linkUrl} target="_blank" rel="noopener noreferrer" className="choir-song-link">
                                            <ExternalLink size={16} />
                                            <span>{link.platformName}</span>
                                        </a>
                                    ))}
                                </div>
                            )}
                        </>
                    )}

                    <div className="choir-song-content">
                        {filteredSections.map((section) => (
                            <section key={section.id} className="choir-song-section">
                                <div className="choir-song-lines">
                                    {section.lines.map((line) => {
                                        const upperType = line.type.toUpperCase();
                                        const isLyricsLine = upperType === "L";
                                        const isMelodyLine = upperType === "M";
                                        const isArrangementLine = upperType === "A";
                                        const displayedText = isLyricsLine
                                            ? line.text
                                            : transposeText(line.text, transpose);

                                        const arrangementName =
                                            isArrangementLine && selectedArrangementId === "all"
                                                ? song.arrangements?.find((a) => a.id === line.arrangementId)?.name
                                                : null;

                                        const isPlayingThisLine = playingLineId === line.id;
                                        const defaultDur = song.melodyNoteDuration ?? 0.3;

                                        const handlePlayFullLine = () => {
                                            stopMelodyRef.current?.();
                                            setStepNoteState(null);
                                            if (isPlayingThisLine) {
                                                setPlayingLineId(null);
                                                return;
                                            }
                                            setPlayingLineId(line.id);
                                            stopMelodyRef.current = playMelodyLine(
                                                displayedText,
                                                line.noteDurations,
                                                defaultDur,
                                                () => setPlayingLineId(null)
                                            );
                                        };

                                        const handlePlayStepNote = () => {
                                            stopMelodyRef.current?.();
                                            setPlayingLineId(null);
                                            const notes = extractMelodyNotes(displayedText);
                                            if (notes.length === 0) return;

                                            const nextIdx =
                                                stepNoteState?.lineId === line.id
                                                    ? (stepNoteState.index + 1) % notes.length
                                                    : 0;
                                            const noteToken = notes[nextIdx];
                                            const dur = line.noteDurations?.[nextIdx] ?? defaultDur;

                                            playSingleMelodyNote(noteToken, dur);
                                            setStepNoteState({
                                                lineId: line.id,
                                                index: nextIdx,
                                                label: `${nextIdx + 1}/${notes.length} ${noteToken}`,
                                            });
                                        };

                                        const renderMelodyWithHighlight = (text: string) => {
                                            if (stepNoteState?.lineId !== line.id) return text;
                                            let noteCounter = -1;
                                            return text.split(/(\s+)/).map((part, idx) => {
                                                if (!part || /^\s+$/.test(part)) {
                                                    return <span key={idx}>{part}</span>;
                                                }
                                                const subNotes = splitMelodyChunkToNotes(part);
                                                if (subNotes.length === 0) {
                                                    return <span key={idx}>{part}</span>;
                                                }
                                                return (
                                                    <span key={idx}>
                                                        {subNotes.map((subNote, sIdx) => {
                                                            noteCounter += 1;
                                                            const isCurrent = noteCounter === stepNoteState.index;
                                                            if (!isCurrent) {
                                                                return <span key={sIdx}>{subNote}</span>;
                                                            }
                                                            return (
                                                                <span
                                                                    key={sIdx}
                                                                    style={{
                                                                        display: "inline-block",
                                                                        transform: "scale(1.38)",
                                                                        transformOrigin: "center bottom",
                                                                        backgroundColor: "#fef08a",
                                                                        color: "#854d0e",
                                                                        border: "1px solid #eab308",
                                                                        borderRadius: "4px",
                                                                        padding: "0 2px",
                                                                        fontWeight: 900,
                                                                        boxShadow: "0 2px 6px rgba(234,179,8,0.35)",
                                                                    }}
                                                                >
                                                                    {subNote}
                                                                </span>
                                                            );
                                                        })}
                                                    </span>
                                                );
                                            });
                                        };

                                        return (
                                            <div
                                                key={line.id}
                                                className={`choir-song-line choir-song-line-${line.type.toLowerCase()}`}
                                                style={isArrangementLine ? { color: "#047857", fontWeight: 600 } : undefined}
                                            >
                                                {isMelodyLine && (
                                                    <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", marginRight: "6px", fontFamily: "sans-serif" }}>
                                                        <button
                                                            type="button"
                                                            onClick={handlePlayFullLine}
                                                            title={isPlayingThisLine ? "Detener línea" : "Reproducir línea de melodía"}
                                                            style={{
                                                                padding: "1px 6px",
                                                                borderRadius: "5px",
                                                                border: "1px solid #cbd5e1",
                                                                backgroundColor: isPlayingThisLine ? "#00a8c6" : "#f8fafc",
                                                                color: isPlayingThisLine ? "#ffffff" : "#008da9",
                                                                fontSize: "0.72em",
                                                                fontWeight: 700,
                                                                cursor: "pointer",
                                                            }}
                                                        >
                                                            {isPlayingThisLine ? "■" : "▶"}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={handlePlayStepNote}
                                                            title="Reproducir nota por nota"
                                                            style={{
                                                                padding: "1px 6px",
                                                                borderRadius: "5px",
                                                                border: "1px solid #cbd5e1",
                                                                backgroundColor: stepNoteState?.lineId === line.id ? "#e0f2fe" : "#f8fafc",
                                                                color: "#0369a1",
                                                                fontSize: "0.72em",
                                                                fontWeight: 700,
                                                                cursor: "pointer",
                                                            }}
                                                        >
                                                            ⏭{stepNoteState?.lineId === line.id ? ` ${stepNoteState.label}` : ""}
                                                        </button>
                                                    </span>
                                                )}
                                                {arrangementName && (
                                                    <span
                                                        style={{
                                                            display: "inline-block",
                                                            marginRight: "6px",
                                                            padding: "1px 6px",
                                                            borderRadius: "4px",
                                                            backgroundColor: "#d1fae5",
                                                            color: "#065f46",
                                                            fontSize: "0.72em",
                                                            fontWeight: 700,
                                                        }}
                                                    >
                                                        {arrangementName}
                                                    </span>
                                                )}
                                                {isLyricsLine
                                                    ? renderLyricsWithVoices(displayedText, line.voices)
                                                    : isMelodyLine
                                                        ? renderMelodyWithHighlight(displayedText)
                                                        : displayedText}

                                            </div>
                                        );
                                    })}
                                </div>
                            </section>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default SongDetail;
