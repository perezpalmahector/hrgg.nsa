import { jsPDF } from "jspdf";
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  Packer,
  PageNumber,
  PageOrientation,
  Paragraph,
  TabStopPosition,
  TabStopType,
  TextRun,
} from "docx";
import type { Song } from "@/components/choir/SongDetail";

export interface ExportSchemaSongItem {
  position?: number;
  moment?: string | null;
  song: Song;
}

/**
 * Genera y descarga un archivo .docx nativo real en tamaño Carta horizontal,
 * encabezado compacto repetido en cada hoja y 3 columnas reales siguiendo el
 * orden del esquema, ajustando el tamaño de letra si el canto tiene líneas largas.
 */
export async function downloadSchemaWordDoc(params: {
  schemaName: string;
  choirName?: string | null;
  items: ExportSchemaSongItem[];
}) {
  const { schemaName, choirName, items } = params;
  const orderedItems = [...items].sort(
    (a, b) => (a.position ?? 0) - (b.position ?? 0),
  );

  // Dimensiones Carta en twips (1 pulgada = 1440 twips): 11" x 8.5"
  const PAGE_WIDTH = 15840;
  const PAGE_HEIGHT = 12240;
  const MARGIN_TOP = 720; // 0.50 in
  const MARGIN_BOTTOM = 600; // 0.42 in
  const MARGIN_SIDE = 576; // 0.40 in

  const children: Paragraph[] = [];

  orderedItems.forEach((item, idx) => {
    const { song, moment } = item;
    const authors = song.authors?.map((a) => a.name).join(", ");
    const metaParts: string[] = [];
    if (song.tonality) metaParts.push(`Tono: ${song.tonality}`);
    if (song.capotraste && song.capotraste > 0)
      metaParts.push(`Capo: ${song.capotraste}`);
    if (authors) metaParts.push(authors);

    if (moment) {
      children.push(
        new Paragraph({
          keepNext: true,
          spacing: { before: idx === 0 ? 0 : 140, after: 20 },
          children: [
            new TextRun({
              text: moment.toUpperCase(),
              bold: true,
              size: 15,
              color: "008DA5",
              font: "Calibri",
            }),
          ],
        }),
      );
    }

    children.push(
      new Paragraph({
        keepNext: true,
        spacing: { before: moment ? 0 : idx === 0 ? 0 : 140, after: 20 },
        children: [
          new TextRun({
            text: `${idx + 1}. ${song.name}`,
            bold: true,
            size: 20,
            color: "0F172A",
            font: "Calibri",
          }),
        ],
      }),
    );

    if (metaParts.length > 0) {
      children.push(
        new Paragraph({
          keepNext: true,
          spacing: { before: 0, after: 60 },
          border: {
            bottom: {
              style: BorderStyle.SINGLE,
              size: 4,
              color: "CBD5E1",
            },
          },
          children: [
            new TextRun({
              text: metaParts.join("  ·  "),
              size: 15,
              color: "475569",
              font: "Calibri",
            }),
          ],
        }),
      );
    }

    const allSongLines = (song.sections ?? []).flatMap((s) =>
      (s.lines ?? []).filter((l) =>
        ["H", "M", "L"].includes(l.type.toUpperCase()),
      ),
    );
    const maxLineLen = allSongLines.reduce(
      (max, l) => Math.max(max, (l.text ?? "").length),
      0,
    );
    const scaleFactor = maxLineLen > 44 ? Math.max(0.68, 44 / maxLineLen) : 1;
    const lineHeightTwips = Math.round(220 * scaleFactor);

    (song.sections ?? []).forEach((sec) => {
      const validLines = (sec.lines ?? []).filter((l) =>
        ["H", "M", "L"].includes(l.type.toUpperCase()),
      );

      validLines.forEach((line, lineIdx) => {
        const t = line.type.toUpperCase();
        const isLastInSection = lineIdx === validLines.length - 1;

        const color = t === "H" ? "8C6D23" : t === "M" ? "64748B" : "0F172A";
        const baseSize = t === "H" ? 15 : t === "M" ? 14 : 16;
        const size = Math.max(10, Math.round(baseSize * scaleFactor));

        children.push(
          new Paragraph({
            keepNext: !isLastInSection,
            spacing: {
              before: 0,
              after: isLastInSection ? Math.round(90 * scaleFactor) : 0,
              line: lineHeightTwips,
            },
            children: [
              new TextRun({
                text: line.text || " ",
                bold: t === "H",
                size,
                color,
                font: "Courier New",
              }),
            ],
          }),
        );
      });
    });
  });

  const wordDoc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: PAGE_WIDTH,
              height: PAGE_HEIGHT,
              orientation: PageOrientation.LANDSCAPE,
            },
            margin: {
              top: MARGIN_TOP,
              bottom: MARGIN_BOTTOM,
              left: MARGIN_SIDE,
              right: MARGIN_SIDE,
              header: 280,
              footer: 240,
            },
          },
          column: {
            count: 3,
            space: 280,
            separate: true,
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                tabStops: [
                  {
                    type: TabStopType.RIGHT,
                    position: TabStopPosition.MAX,
                  },
                ],
                border: {
                  bottom: {
                    style: BorderStyle.SINGLE,
                    size: 6,
                    color: "008DA5",
                  },
                },
                spacing: { after: 60 },
                children: [
                  new TextRun({
                    text: "PARROQUIA DE NUESTRA SEÑORA DE LOS ÁNGELES",
                    bold: true,
                    size: 16,
                    color: "008DA5",
                    font: "Calibri",
                  }),
                  new TextRun({
                    text: `  |  ${choirName || "Coro Parroquial"}`,
                    size: 16,
                    color: "334155",
                    font: "Calibri",
                  }),
                  new TextRun({
                    text: `\t${schemaName}`,
                    bold: true,
                    size: 17,
                    color: "0F172A",
                    font: "Calibri",
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: "Página ",
                    size: 14,
                    color: "64748B",
                    font: "Calibri",
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 14,
                    color: "64748B",
                    font: "Calibri",
                  }),
                  new TextRun({
                    text: " de ",
                    size: 14,
                    color: "64748B",
                    font: "Calibri",
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    size: 14,
                    color: "64748B",
                    font: "Calibri",
                  }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(wordDoc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${
    schemaName.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ _-]/g, "").trim() || "Esquema"
  }.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
/**
 * Genera y descarga directamente un archivo PDF (.pdf) tamaño Carta horizontal
 * con diseño limpio en 2 columnas, encabezado de la parroquia y coro,
 * ajustando el tamaño de letra si el canto tiene líneas largas.
 */
export function printSingleSongPdf(params: {
  song: Song;
  choirName?: string | null;
  moment?: string | null;
}) {
  const { song, choirName, moment } = params;
  const pdfDoc = new jsPDF({
    orientation: "landscape",
    unit: "pt",
    format: "letter",
  });

  const pageWidth = pdfDoc.internal.pageSize.getWidth();
  const pageHeight = pdfDoc.internal.pageSize.getHeight();
  const marginX = 34;
  const marginTop = 30;
  const marginBottom = 30;
  const colGap = 24;
  const colWidth = (pageWidth - marginX * 2 - colGap) / 2;

  const drawHeader = () => {
    pdfDoc.setFont("helvetica", "bold");
    pdfDoc.setFontSize(8.5);
    pdfDoc.setTextColor(0, 141, 165);
    pdfDoc.text(
      "PARROQUIA DE NUESTRA SEÑORA DE LOS ÁNGELES",
      marginX,
      marginTop,
    );

    pdfDoc.setFont("helvetica", "bold");
    pdfDoc.setFontSize(8.5);
    pdfDoc.setTextColor(51, 65, 85);
    pdfDoc.text(
      choirName || "Ministerio de Música",
      pageWidth - marginX,
      marginTop,
      {
        align: "right",
      },
    );

    pdfDoc.setDrawColor(0, 141, 165);
    pdfDoc.setLineWidth(1.2);
    pdfDoc.line(marginX, marginTop + 5, pageWidth - marginX, marginTop + 5);
  };

  drawHeader();

  let cursorY = marginTop + 18;

  const authors = song.authors?.map((a) => a.name).join(", ");
  const metaParts: string[] = [];
  if (song.tonality) metaParts.push(`Tonalidad: ${song.tonality}`);
  if (song.capotraste && song.capotraste > 0)
    metaParts.push(`Capo: Traste ${song.capotraste}`);
  if (authors) metaParts.push(`Autor: ${authors}`);

  const boxHeight = (moment ? 12 : 0) + 18 + (metaParts.length ? 14 : 0) + 10;
  pdfDoc.setFillColor(248, 250, 252);
  pdfDoc.setDrawColor(226, 232, 240);
  pdfDoc.roundedRect(
    marginX,
    cursorY,
    pageWidth - marginX * 2,
    boxHeight,
    4,
    4,
    "FD",
  );

  pdfDoc.setFillColor(0, 168, 198);
  pdfDoc.rect(marginX, cursorY, 3.5, boxHeight, "F");

  let innerY = cursorY + 12;
  if (moment) {
    pdfDoc.setFont("helvetica", "bold");
    pdfDoc.setFontSize(7.5);
    pdfDoc.setTextColor(0, 141, 165);
    pdfDoc.text(moment.toUpperCase(), marginX + 12, innerY);
    innerY += 12;
  }

  pdfDoc.setFont("helvetica", "bold");
  pdfDoc.setFontSize(13.5);
  pdfDoc.setTextColor(15, 23, 42);
  pdfDoc.text(song.name, marginX + 12, innerY);

  if (metaParts.length > 0) {
    innerY += 13;
    pdfDoc.setFont("helvetica", "normal");
    pdfDoc.setFontSize(8.5);
    pdfDoc.setTextColor(71, 85, 105);
    pdfDoc.text(metaParts.join("   ·   "), marginX + 12, innerY);
  }

  cursorY += boxHeight + 14;

  let colIndex = 0;
  let colStartY = cursorY;
  let y = colStartY;

  const drawColumnDivider = (fromY: number, toY: number) => {
    const midX = marginX + colWidth + colGap / 2;
    pdfDoc.setDrawColor(226, 232, 240);
    pdfDoc.setLineWidth(0.6);
    pdfDoc.line(midX, fromY, midX, toY);
  };

  const allPdfLines = (song.sections ?? []).flatMap((s) =>
    (s.lines ?? []).filter((l) =>
      ["H", "M", "L"].includes(l.type.toUpperCase()),
    ),
  );
  const maxPdfLineLen = allPdfLines.reduce(
    (max, l) => Math.max(max, (l.text ?? "").length),
    0,
  );
  // En 2 columnas Carta horizontal caben ~68 chars a 8.6pt; escala si excede
  const pdfScale = maxPdfLineLen > 68 ? Math.max(0.68, 68 / maxPdfLineLen) : 1;
  const pdfLineStep = 10.2 * pdfScale;

  for (const sec of song.sections ?? []) {
    const validLines = (sec.lines ?? []).filter((l) =>
      ["H", "M", "L"].includes(l.type.toUpperCase()),
    );
    if (validLines.length === 0) continue;

    const sectionHeight = validLines.length * (pdfLineStep + 0.3) + 8;

    if (y + sectionHeight > pageHeight - marginBottom) {
      if (colIndex === 0) {
        drawColumnDivider(colStartY, pageHeight - marginBottom);
        colIndex = 1;
        y = colStartY;
      } else {
        pdfDoc.addPage();
        drawHeader();
        colIndex = 0;
        colStartY = marginTop + 18;
        y = colStartY;
      }
    }

    const colX = marginX + colIndex * (colWidth + colGap);

    for (const line of validLines) {
      const t = line.type.toUpperCase();
      if (t === "H") {
        pdfDoc.setFont("courier", "bold");
        pdfDoc.setFontSize(8.2 * pdfScale);
        pdfDoc.setTextColor(140, 109, 35);
      } else if (t === "M") {
        pdfDoc.setFont("courier", "normal");
        pdfDoc.setFontSize(7.6 * pdfScale);
        pdfDoc.setTextColor(100, 116, 139);
      } else {
        pdfDoc.setFont("courier", "normal");
        pdfDoc.setFontSize(8.6 * pdfScale);
        pdfDoc.setTextColor(15, 23, 42);
      }

      pdfDoc.text(line.text || " ", colX, y);
      y += pdfLineStep;
    }

    y += 7 * pdfScale;
  }

  if (colIndex === 1) {
    drawColumnDivider(colStartY, Math.max(colStartY + 20, y));
  }

  const fileName =
    song.name.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ _-]/g, "").trim() || "Canto";
  pdfDoc.save(`${fileName}.pdf`);
}
