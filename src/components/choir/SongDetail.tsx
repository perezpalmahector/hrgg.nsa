import {
    BookOpen,
    ChevronLeft,
    ChevronRight,
    ExternalLink,
    FastForward,
    Music2,
    Pause,
    Play,
    RotateCcw,
    X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { transposeText, transposeTonality } from "@/services/utils/music-transpose.util";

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
    onClose: () => void;
    onNavigate?: (song: Song, mode: "lyrics" | "full") => void;
};

export function SongDetail({
    song,
    songs = [],
    mode = "lyrics",
    onClose,
    onNavigate,
}: SongDetailProps) {
    const scrollRef = useRef<HTMLDivElement | null>(null);
    const animationRef = useRef<number | null>(null);
    const lastTimeRef = useRef<number | null>(null);

    const [isAutoScrolling, setIsAutoScrolling] = useState(false);
    const [speed, setSpeed] = useState(20);
    const [transpose, setTranspose] = useState(0);

    const [showMelody, setShowMelody] = useState(true);
    const [showArrangement, setShowArrangement] = useState(true);
    const [showHarmonyAllVerses, setShowHarmonyAllVerses] = useState(false);
    const [showMelodyAllVerses, setShowMelodyAllVerses] = useState(false);
    const [selectedArrangementId, setSelectedArrangementId] = useState<number | "all">("all");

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
        setTranspose(0);
        setShowHarmonyAllVerses(false);
        setShowMelodyAllVerses(false);
        const choirMatch =
            song?.arrangements?.find((a) => a.choirId === song?.choirId) ??
            song?.arrangements?.find((a) => a.isDefault) ??
            song?.arrangements?.at(0);
        setSelectedArrangementId(choirMatch ? choirMatch.id : "all");
    }, [song?.id, song?.choirId]);

    const filteredSections = useMemo(() => {
        if (!song?.sections) return [];

        let verseCount = 0;

        return song.sections
            .map((section) => {
                const isVerse = section.type.toLowerCase() === "verse";
                if (isVerse) {
                    verseCount += 1;
                }

                const isSubsequentVerse = isStrophicSong && isVerse && verseCount > 1;
                const sectionLines = Array.isArray(section.lines) ? section.lines : [];

                const lines =
                    mode === "lyrics"
                        ? sectionLines.filter((line) => line.type.toUpperCase() === "L")
                        : sectionLines.filter((line) => {
                            const type = line.type.toUpperCase();

                            if (type === "H" && isSubsequentVerse && !showHarmonyAllVerses) {
                                return false;
                            }

                            if (type === "M") {
                                if (!showMelody) return false;
                                if (isSubsequentVerse && !showMelodyAllVerses) return false;
                            }

                            if (type === "A") {
                                if (!showArrangement) return false;
                                if (
                                    selectedArrangementId !== "all" &&
                                    line.arrangementId !== selectedArrangementId
                                ) {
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
                                            Mostrar armonía en todas las estrofas
                                        </label>
                                        <label style={{ display: "inline-flex", alignItems: "center", gap: "4px", cursor: "pointer", fontSize: "12px", fontWeight: 600, color: "#566a72" }}>
                                            <input
                                                type="checkbox"
                                                checked={showMelodyAllVerses}
                                                onChange={() => setShowMelodyAllVerses((v) => !v)}
                                            />
                                            Mostrar melodía en todas las estrofas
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
                                            <button
                                                type="button"
                                                onClick={() => setTranspose((v) => v - 1)}
                                                title="Bajar medio tono"
                                            >
                                                -½
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setTranspose(0)}
                                                title="Restablecer tonalidad original"
                                            >
                                                {transpose > 0 ? `+${transpose}` : transpose}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setTranspose((v) => v + 1)}
                                                title="Subir medio tono"
                                            >
                                                +½
                                            </button>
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
                                        <a
                                            key={link.linkId}
                                            href={link.linkUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="choir-song-link"
                                        >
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
                                        const isArrangementLine = upperType === "A";
                                        const displayedText = isLyricsLine
                                            ? line.text
                                            : transposeText(line.text, transpose);

                                        const arrangementName =
                                            isArrangementLine && selectedArrangementId === "all"
                                                ? song.arrangements?.find((a) => a.id === line.arrangementId)?.name
                                                : null;

                                        return (
                                            <div
                                                key={line.id}
                                                className={`choir-song-line choir-song-line-${line.type.toLowerCase()}`}
                                                style={
                                                    isArrangementLine
                                                        ? { color: "#047857", fontWeight: 600 }
                                                        : undefined
                                                }
                                            >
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

