import { jsPDF } from "jspdf";
import type { Song } from "@/components/choir/SongDetail";

export interface ExportSchemaSongItem {
  position?: number;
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

function renderSongSectionsHtml(song: Song): string {
  return (song.sections ?? [])
    .map((sec) => {
      const linesHtml = (sec.lines ?? [])
        .filter((l) => ["H", "M", "L"].includes(l.type.toUpperCase()))
        .map((line) => {
          const t = line.type.toUpperCase();
          const cls = t === "H" ? "line-h" : t === "M" ? "line-m" : "line-l";
          return `<p class="${cls}">${escapeHtml(line.text || " ")}</p>`;
        })
        .join("");
      return `<div class="section-block">${linesHtml}</div>`;
    })
    .join("");
}

/**
 * Descarga un archivo Word (.doc) en tamaño Carta horizontal,
 * con encabezado compacto repetido en cada hoja y flujo continuo en 3 columnas
 * siguiendo el orden estricto del esquema.
 */
export function downloadSchemaWordDoc(params: {
  schemaName: string;
  choirName?: string | null;
  items: ExportSchemaSongItem[];
}) {
  const { schemaName, choirName, items } = params;
  const orderedItems = [...items].sort(
    (a, b) => (a.position ?? 0) - (b.position ?? 0),
  );

  const songsHtml = orderedItems
    .map((item, idx) => {
      const { song, moment } = item;
      const authors = song.authors?.map((a) => a.name).join(", ");
      const meta: string[] = [];
      if (song.tonality) meta.push(`Tono: <b>${escapeHtml(song.tonality)}</b>`);
      if (song.capotraste && song.capotraste > 0)
        meta.push(`Capo: ${song.capotraste}`);
      if (authors) meta.push(escapeHtml(authors));

      return `
        <div class="song-block">
          <div class="song-head">
            ${moment ? `<div class="song-moment">${escapeHtml(moment)}</div>` : ""}
            <div class="song-title">${idx + 1}. ${escapeHtml(song.name)}</div>
            ${meta.length ? `<div class="song-meta">${meta.join(" · ")}</div>` : ""}
          </div>
          ${renderSongSectionsHtml(song)}
        </div>
      `;
    })
    .join("\n");

  const safeChoir = escapeHtml(choirName || "Coro Parroquial");
  const safeSchema = escapeHtml(schemaName);

  const wordHtml = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office"
          xmlns:w="urn:schemas-microsoft-com:office:word"
          xmlns="http://w3.org">
    <head>
      <meta charset="utf-8" />
      <title>${safeSchema}</title>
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
          margin: 0.55in 0.4in 0.45in 0.4in;
          mso-header-margin: 0.22in;
          mso-footer-margin: 0.2in;
          mso-mirror-margins: yes;
          mso-columns: 3 0.22in;
          mso-column-separator: single;
          mso-header: h1;
          mso-footer: f1;
        }
        div.Section1 {
          page: Section1;
          column-count: 3;
          column-gap: 16pt;
          column-rule: 0.5pt solid #cbd5e1;
        }
        body {
          font-family: Calibri, Arial, sans-serif;
          color: #0f172a;
          margin: 0;
          padding: 0;
        }
        table.hf-table {
          width: 100%;
          border-collapse: collapse;
          border-bottom: 1pt solid #008da5;
          font-size: 8pt;
          color: #334155;
        }
        table.hf-table td { padding-bottom: 2pt; }
        .hf-parish { font-weight: bold; color: #008da5; text-transform: uppercase; }
        .hf-right { text-align: right; font-weight: bold; color: #0f172a; }
        .footer-text { font-size: 7.5pt; color: #64748b; text-align: right; border-top: 0.5pt solid #e2e8f0; padding-top: 2pt; }
        .song-block { margin-bottom: 10pt; }
        .song-head { keep-with-next: always; page-break-after: avoid; border-bottom: 0.75pt solid #94a3b8; padding-bottom: 2pt; margin-bottom: 4pt; }
        .song-moment { font-size: 7.5pt; font-weight: bold; text-transform: uppercase; color: #008da5; margin: 0; }
        .song-title { font-size: 10pt; font-weight: bold; color: #0f172a; margin: 0; }
        .song-meta { font-size: 7.5pt; color: #475569; margin: 0; }
        .section-block { keep-together: always; page-break-inside: avoid; break-inside: avoid; margin-bottom: 6pt; }
        p.line-h, p.line-m, p.line-l { font-family: "Courier New", Courier, monospace; white-space: pre; margin: 0; padding: 0; line-height: 1.12; }
        p.line-h { font-size: 7.5pt; font-weight: bold; color: #8c6d23; }
        p.line-m { font-size: 7pt; color: #64748b; }
        p.line-l { font-size: 8.2pt; color: #0f172a; }
      </style>
    </head>
    <body>
      <div class="Section1">
        ${songsHtml}
      </div>
      <div style="mso-element:header" id="h1">
        <table class="hf-table">
          <tr>
            <td><span class="hf-parish">Parroquia de Nuestra Señora de los Ángeles</span> &nbsp;|&nbsp; ${safeChoir}</td>
            <td class="hf-right">${safeSchema}</td>
          </tr>
        </table>
      </div>
      <div style="mso-element:footer" id="f1">
        <div class="footer-text">
          Página <span style="mso-field-code:' PAGE '"></span> de <span style="mso-field-code:' NUMPAGES '"></span>
        </div>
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
  a.download = `${
    schemaName.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ _-]/g, "").trim() || "Esquema"
  }.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
/**
 * Genera y descarga directamente un archivo PDF (.pdf) tamaño Carta
 * con diseño limpio en 2 columnas, encabezado de la parroquia y coro.
 */
export function printSingleSongPdf(params: {
  song: Song;
  choirName?: string | null;
  moment?: string | null;
}) {
  const { song, choirName, moment } = params;
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: "letter",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 34;
  const marginTop = 34;
  const marginBottom = 34;
  const colGap = 20;
  const colWidth = (pageWidth - marginX * 2 - colGap) / 2;

  const drawHeader = () => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(0, 141, 165);
    doc.text("PARROQUIA DE NUESTRA SEÑORA DE LOS ÁNGELES", marginX, marginTop);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text(
      choirName || "Ministerio de Música",
      pageWidth - marginX,
      marginTop,
      {
        align: "right",
      },
    );

    doc.setDrawColor(0, 141, 165);
    doc.setLineWidth(1.2);
    doc.line(marginX, marginTop + 5, pageWidth - marginX, marginTop + 5);
  };

  drawHeader();

  let cursorY = marginTop + 20;

  const authors = song.authors?.map((a) => a.name).join(", ");
  const metaParts: string[] = [];
  if (song.tonality) metaParts.push(`Tonalidad: ${song.tonality}`);
  if (song.capotraste && song.capotraste > 0)
    metaParts.push(`Capo: Traste ${song.capotraste}`);
  if (authors) metaParts.push(`Autor: ${authors}`);

  const boxHeight = (moment ? 12 : 0) + 18 + (metaParts.length ? 14 : 0) + 12;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(
    marginX,
    cursorY,
    pageWidth - marginX * 2,
    boxHeight,
    4,
    4,
    "FD",
  );

  doc.setFillColor(0, 168, 198);
  doc.rect(marginX, cursorY, 3.5, boxHeight, "F");

  let innerY = cursorY + 13;
  if (moment) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(0, 141, 165);
    doc.text(moment.toUpperCase(), marginX + 12, innerY);
    innerY += 13;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text(song.name, marginX + 12, innerY);

  if (metaParts.length > 0) {
    innerY += 14;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(metaParts.join("   ·   "), marginX + 12, innerY);
  }

  cursorY += boxHeight + 16;

  let colIndex = 0;
  let colStartY = cursorY;
  let y = colStartY;

  const drawColumnDivider = (fromY: number, toY: number) => {
    const midX = marginX + colWidth + colGap / 2;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.6);
    doc.line(midX, fromY, midX, toY);
  };

  for (const sec of song.sections ?? []) {
    const validLines = (sec.lines ?? []).filter((l) =>
      ["H", "M", "L"].includes(l.type.toUpperCase()),
    );
    if (validLines.length === 0) continue;

    const sectionHeight = validLines.length * 10.5 + 8;

    if (y + sectionHeight > pageHeight - marginBottom) {
      if (colIndex === 0) {
        drawColumnDivider(colStartY, pageHeight - marginBottom);
        colIndex = 1;
        y = colStartY;
      } else {
        doc.addPage();
        drawHeader();
        colIndex = 0;
        colStartY = marginTop + 20;
        y = colStartY;
      }
    }

    const colX = marginX + colIndex * (colWidth + colGap);

    for (const line of validLines) {
      const t = line.type.toUpperCase();
      if (t === "H") {
        doc.setFont("courier", "bold");
        doc.setFontSize(8.2);
        doc.setTextColor(140, 109, 35);
      } else if (t === "M") {
        doc.setFont("courier", "normal");
        doc.setFontSize(7.6);
        doc.setTextColor(100, 116, 139);
      } else {
        doc.setFont("courier", "normal");
        doc.setFontSize(8.6);
        doc.setTextColor(15, 23, 42);
      }

      doc.text(line.text || " ", colX, y);
      y += 10.2;
    }

    y += 7;
  }

  if (colIndex === 1) {
    drawColumnDivider(colStartY, Math.max(colStartY + 20, y));
  }

  const fileName =
    song.name.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ _-]/g, "").trim() || "Canto";
  doc.save(`${fileName}.pdf`);
}
