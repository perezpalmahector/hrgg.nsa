import type { Song } from "@/components/choir/SongDetail";

export interface ExportSchemaSongItem {
  moment?: string | null;
  song: Song;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderSongBlockHtml(
  item: ExportSchemaSongItem,
  index?: number,
): string {
  const { song, moment } = item;
  const authors = song.authors?.map((a) => a.name).join(", ");
  const metaParts: string[] = [];
  if (song.tonality)
    metaParts.push(`Tono: <strong>${escapeHtml(song.tonality)}</strong>`);
  if (song.capotraste && song.capotraste > 0)
    metaParts.push(`Capo: Traste ${song.capotraste}`);
  if (authors) metaParts.push(`Autor: ${escapeHtml(authors)}`);

  const sectionsHtml = (song.sections ?? [])
    .map((sec) => {
      const linesHtml = (sec.lines ?? [])
        .filter((l) => ["H", "M", "L"].includes(l.type.toUpperCase()))
        .map((line) => {
          const t = line.type.toUpperCase();
          const cls = t === "H" ? "line-h" : t === "M" ? "line-m" : "line-l";
          return `<div class="${cls}">${escapeHtml(line.text || " ")}</div>`;
        })
        .join("");
      return `<div class="section-block">${linesHtml}</div>`;
    })
    .join("");

  return `
    <article class="song-card">
      <div class="song-header">
        ${moment ? `<div class="song-moment">${escapeHtml(moment)}</div>` : ""}
        <h2 class="song-title">${index !== undefined ? `${index + 1}. ` : ""}${escapeHtml(song.name)}</h2>
        ${metaParts.length ? `<div class="song-meta">${metaParts.join(" &nbsp;·&nbsp; ")}</div>` : ""}
      </div>
      <div class="song-columns">
        ${sectionsHtml}
      </div>
    </article>
  `;
}

const SHARED_PRINT_STYLES = `
  @page {
    size: letter landscape;
    margin: 1.2cm 1.4cm;
    mso-page-orientation: landscape;
  }
  body {
    font-family: Calibri, Arial, sans-serif;
    color: #1e293b;
    margin: 0;
    padding: 0;
  }
  .doc-header {
    border-bottom: 2px solid #008da5;
    padding-bottom: 8px;
    margin-bottom: 14px;
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
  }
  .parish-name {
    font-size: 13pt;
    font-weight: bold;
    color: #008da5;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .choir-name {
    font-size: 10.5pt;
    font-weight: bold;
    color: #334155;
    margin-top: 2px;
  }
  .schema-title {
    font-size: 14pt;
    font-weight: bold;
    color: #0f172a;
    text-align: right;
  }
  .song-card {
    page-break-inside: avoid;
    break-inside: avoid;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    padding: 10px 14px;
    margin-bottom: 14px;
  }
  .song-header {
    border-bottom: 1px solid #e2e8f0;
    padding-bottom: 5px;
    margin-bottom: 8px;
  }
  .song-moment {
    font-size: 8.5pt;
    font-weight: bold;
    text-transform: uppercase;
    color: #008da5;
  }
  .song-title {
    font-size: 12pt;
    font-weight: bold;
    margin: 2px 0;
    color: #0f172a;
  }
  .song-meta {
    font-size: 9pt;
    color: #475569;
  }
  .song-columns {
    column-count: 3;
    -moz-column-count: 3;
    -webkit-column-count: 3;
    column-gap: 18px;
    column-rule: 1px solid #e2e8f0;
  }
  .section-block {
    break-inside: avoid;
    page-break-inside: avoid;
    margin-bottom: 9px;
  }
  .line-h, .line-m, .line-l {
    font-family: "Courier New", Courier, monospace;
    white-space: pre;
    line-height: 1.2;
    margin: 0;
  }
  .line-h {
    font-size: 8.5pt;
    font-weight: bold;
    color: #8c6d23;
  }
  .line-m {
    font-size: 8pt;
    color: #64748b;
  }
  .line-l {
    font-size: 9.5pt;
    color: #0f172a;
    margin-bottom: 2px;
  }
`;

/** Descarga un archivo Word (.doc) tamaño Carta horizontal listo para imprimir a doble cara */
export function downloadSchemaWordDoc(params: {
  schemaName: string;
  choirName?: string | null;
  items: ExportSchemaSongItem[];
}) {
  const { schemaName, choirName, items } = params;
  const songsHtml = items
    .map((item, idx) => renderSongBlockHtml(item, idx))
    .join("\n");

  const wordHtml = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office"
          xmlns:w="urn:schemas-microsoft-com:office:word"
          xmlns="http://w3.org">
    <head>
      <meta charset="utf-8" />
      <title>${escapeHtml(schemaName)}</title>
      <!--[if gte mso 9]>
      <xml>
        <w:WordDocument>
          <w:View>Print</w:View>
          <w:Zoom>100</w:Zoom>
          <w:DoNotOptimizeForBrowser/>
        </w:WordDocument>
      </xml>
      <![endif]-->
      <style>
        @page Section1 {
          size: 11in 8.5in;
          mso-page-orientation: landscape;
          margin: 0.45in 0.55in 0.45in 0.55in;
          mso-mirror-margins: yes;
        }
        div.Section1 { page: Section1; }
        ${SHARED_PRINT_STYLES}
      </style>
    </head>
    <body>
      <div class="Section1">
        <div class="doc-header">
          <div>
            <div class="parish-name">Parroquia de Nuestra Señora de los Ángeles</div>
            <div class="choir-name">Coro: ${escapeHtml(choirName || "Coro Parroquial")}</div>
          </div>
          <div class="schema-title">${escapeHtml(schemaName)}</div>
        </div>
        ${songsHtml}
      </div>
    </body>
    </html>
  `;

  const blob = new Blob(["\ufeff", wordHtml], {
    type: "application/msword;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${schemaName.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ _-]/g, "").trim() || "Esquema"}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** Abre la vista de impresión / Guardar como PDF de un solo canto */
export function printSingleSongPdf(params: {
  song: Song;
  choirName?: string | null;
  moment?: string | null;
}) {
  const { song, choirName, moment } = params;
  const printWindow = window.open("", "_blank", "width=1024,height=768");
  if (!printWindow) return;

  const songHtml = renderSongBlockHtml({ song, moment });
  printWindow.document.write(`
    <!doctype html>
    <html lang="es">
    <head>
      <meta charset="utf-8" />
      <title>${escapeHtml(song.name)} - Parroquia de Nuestra Señora de los Ángeles</title>
      <style>${SHARED_PRINT_STYLES}</style>
    </head>
    <body>
      <div class="doc-header">
        <div>
          <div class="parish-name">Parroquia de Nuestra Señora de los Ángeles</div>
          <div class="choir-name">Coro: ${escapeHtml(choirName || "Coro Parroquial")}</div>
        </div>
        <div class="schema-title">${escapeHtml(song.name)}</div>
      </div>
      ${songHtml}
      <script>
        window.onload = function() {
          window.focus();
          window.print();
        };
      </script>
    </body>
    </html>
  `);
  printWindow.document.close();
}
