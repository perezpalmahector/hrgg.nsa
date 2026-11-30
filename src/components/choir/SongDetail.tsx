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

export type SongLineVoice = {
    startIndex: number;
    endIndex: number;
    voiceName?: string;
    colorHex?: string;
};

type SongLine = {
    id: number;
    type: string;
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
    tonality?: string;
    capotraste?: number;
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

    useEffect(() => setTranspose(0), [song?.id]);

    const filteredSections = useMemo(() => {
        if (!song?.sections) return [];
        return song.sections
            .map((section) => {
                const sectionLines = Array.isArray(section.lines) ? section.lines : [];
                const lines =
                    mode === "lyrics"
                        ? sectionLines.filter((line) => line.type.toUpperCase() === "L")
                        : sectionLines;
                return { ...section, lines };
            })
            .filter((section) => section.lines.length > 0);
    }, [song, mode]);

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

    const renderLyricsWithVoices = (text: string, voices?: SongLineVoice[]) => {
        if (!voices || voices.length === 0) return text;
        const sorted = [...voices].sort((a, b) => a.startIndex - b.startIndex);
        const parts: React.ReactNode[] = [];
        let cursor = 0;

        sorted.forEach((v, idx) => {
            if (v.startIndex > cursor) {
                parts.push(<span key={`t-${idx}`}>{text.slice(cursor, v.startIndex)}</span>);
            }
            const color = v.colorHex || "#00a8c6";
            parts.push(
                <span
                    key={`v-${idx}`}
                    style={{
                        backgroundColor: `${color}22`,
                        borderBottom: `2px solid ${color}`,
                        borderRadius: "4px",
                        padding: "0 3px",
                        fontWeight: 600,
                    }}
                >
                    {v.voiceName && (
                        <sup style={{ color, fontSize: "0.65em", fontWeight: 700, marginRight: "2px" }}>
                            [{v.voiceName}]
                        </sup>
                    )}
                    {text.slice(v.startIndex, v.endIndex)}
                </span>
            );
            cursor = v.endIndex;
        });

        if (cursor < text.length) parts.push(<span key="t-end">{text.slice(cursor)}</span>);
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
                    <div className="choir-song-detail-mode">
                        <span>{mode === "lyrics" ? "Solo letra" : "Letra + armonía + melodía"}</span>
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
                                            <button type="button" onClick={() => setTranspose((v) => v - 1)}>-½</button>
                                            <button type="button" onClick={() => setTranspose(0)}>0</button>
                                            <button type="button" onClick={() => setTranspose((v) => v + 1)}>+½</button>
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
                                        const isLyricsLine = line.type.toUpperCase() === "L";
                                        const displayedText = isLyricsLine
                                            ? line.text
                                            : transposeText(line.text, transpose);
                                        return (
                                            <div
                                                key={line.id}
                                                className={`choir-song-line choir-song-line-${line.type.toLowerCase()}`}
                                            >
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
