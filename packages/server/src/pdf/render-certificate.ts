// sort-imports-ignore
import "../konva/pdf-backend.ts";
import {
  createPdfImage,
  domCanvasToPdfCanvas,
  pdfImageToDomImage,
  toPdfBytes,
} from "@graffiti/pdf-canvas/index";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { DOCUMENT_STATUS } from "@graffiti/shared/constants/document.ts";
import { getSignatureFontFamily } from "@graffiti/shared/constants/pdf.ts";
import { SigningStatus } from "@graffiti/shared/records/enums.ts";
import type { Envelope, Field, Signature } from "@graffiti/shared/records/rows.ts";
import type {
  TDocumentAuditLog,
  TDocumentAuditLogBaseSchema,
} from "@graffiti/shared/types/document-audit-logs.ts";
import {
  formatDocumentAuditLogAction,
  getAuditLogFileHash,
} from "@graffiti/shared/utils/document-audit-logs.ts";
import Konva from "konva";
import { DateTime } from "luxon";
import { UAParser } from "ua-parser-js";
import { encode } from "uqr";

import { withPdfFonts } from "./fonts.ts";
import { LOGO_PNG_BASE64 } from "./logo-image.ts";

type ColumnWidths = [number, number, number];

type BaseAuditLog = Pick<TDocumentAuditLogBaseSchema, "createdAt" | "ipAddress" | "userAgent">;

type CertificateRecipient = {
  id: number;
  name: string;
  email: string;
  roleName: string;
  signingReason: string;
  rejectionReason: string | null;
  signingStatus: SigningStatus;
  signatureField?: Pick<Field, "id" | "recipientId"> & {
    signature?: Pick<Signature, "signatureImageAsBase64" | "typedSignature"> | null;
  };
  authLevel: string;
  logs: {
    emailed: BaseAuditLog | null;
    sent: BaseAuditLog | null;
    opened: BaseAuditLog | null;
    completed: BaseAuditLog | null;
    rejected: BaseAuditLog | null;
  };
};

type CertificateEnvelope = Pick<Envelope, "id" | "title" | "status" | "createdAt" | "qrToken">;

type GenerateCertificateOptions = {
  envelope: CertificateEnvelope;
  recipients: Array<CertificateRecipient>;
  /** Everything that happened to the document, oldest first. */
  history: Array<TDocumentAuditLog>;
  envelopeOwner: {
    name: string;
    email: string;
  };
  pageWidth: number;
  pageHeight: number;
};

// Helper function to get device info from user agent
const getDevice = (userAgent?: string | null): string => {
  if (!userAgent) {
    return "Unknown";
  }

  const parser = new UAParser(userAgent);

  parser.setUA(userAgent);

  const result = parser.getResult();

  return `${result.os.name} - ${result.browser.name} ${result.browser.version}`;
};

const textMutedForegroundLight = "#929DAE";
const textMutedForeground = "#64748B";
const textRejectedRed = "#dc2626";
const textBase = 10;
const textSm = 9;
const textXs = 8;
const fontMedium = "500";

const signerColumnPercentages: ColumnWidths = [30, 30, 40];
const historyColumnPercentages: ColumnWidths = [28, 42, 30];
const rowPadding = 12;
const tableHeaderHeight = 38;
const pageTopMargin = 72;
const pageBottomMargin = 24;
const contentMaxWidth = 768;
const sectionGap = 20;
const qrSize = 72;

const titleFontSize = 18;

type RenderLabelAndTextOptions = {
  label: string;
  text: string;
  width: number;
  y?: number;
  labelFill?: string;
  valueFill?: string;
};

const renderLabelAndText = (options: RenderLabelAndTextOptions) => {
  const { width, y } = options;

  const group = new Konva.Group({
    y,
  });

  const labelFill = options.labelFill ?? textMutedForeground;
  const valueFill = options.valueFill ?? textMutedForeground;

  const label = new Konva.Text({
    x: 0,
    y: 0,
    text: `${options.label}: `,
    fontStyle: fontMedium,
    fontFamily: "Inter",
    fill: labelFill,
    fontSize: textSm,
  });

  group.add(label);

  const value = new Konva.Text({
    x: label.width(),
    y: 0,
    width: width - label.width(),
    fontFamily: "Inter",
    text: options.text,
    fill: valueFill,
    wrap: "char",
    fontSize: textSm,
  });

  group.add(value);

  return group;
};

type RenderRowHeaderOptions = {
  columnWidths: ColumnWidths;
  titles: [string, string, string];
};

const renderRowHeader = (options: RenderRowHeaderOptions) => {
  const { columnWidths, titles } = options;

  const columnOneWidth = columnWidths[0];
  const columnTwoWidth = columnWidths[1];
  const columnThreeWidth = columnWidths[2];

  const headerRow = new Konva.Group();

  const headerFontStyling = {
    fontFamily: "Inter",
    fontSize: 11,
    fontStyle: fontMedium,
    verticalAlign: "middle",
    fill: textMutedForeground,
    height: tableHeaderHeight,
  };

  const header1 = new Konva.Text({
    x: rowPadding,
    width: columnOneWidth,
    text: titles[0],
    ...headerFontStyling,
  });
  headerRow.add(header1);

  const header2 = new Konva.Text({
    x: columnOneWidth + rowPadding,
    width: columnTwoWidth,
    text: titles[1],
    ...headerFontStyling,
  });
  headerRow.add(header2);

  const header3 = new Konva.Text({
    x: columnOneWidth + columnTwoWidth + rowPadding,
    width: columnThreeWidth,
    text: titles[2],
    ...headerFontStyling,
  });
  headerRow.add(header3);

  return headerRow;
};

const columnPadding = 10;

type RenderColumnOptions = {
  recipient: CertificateRecipient;
  width: number;
  envelopeOwner: {
    name: string;
    email: string;
  };
};

const renderColumnOne = (options: RenderColumnOptions) => {
  const { recipient, width } = options;

  const columnGroup = new Konva.Group();

  const textSectionPadding = 8;

  const textFontStyling = {
    x: 0,
    fontFamily: "Inter",
    wrap: "char",
    lineHeight: 1.2,
    fill: textMutedForeground,
    width: width - columnPadding,
  };

  if (recipient.name) {
    const nameText = new Konva.Text({
      y: 0,
      text: recipient.name,
      fontSize: textBase,
      ...textFontStyling,
      fontStyle: fontMedium,
    });

    columnGroup.add(nameText);
  }

  const emailText = new Konva.Text({
    y: columnGroup.getClientRect().height,
    text: recipient.email,
    fontSize: textBase,
    ...textFontStyling,
  });

  columnGroup.add(emailText);

  const roleText = new Konva.Text({
    y: columnGroup.getClientRect().height + textSectionPadding,
    text: recipient.roleName,
    fontSize: textSm,
    ...textFontStyling,
  });
  columnGroup.add(roleText);

  const authLabel = new Konva.Text({
    y: columnGroup.getClientRect().height + textSectionPadding,
    text: `${"Authentication Level"}:`,
    fontSize: textSm,
    fontStyle: fontMedium,
    ...textFontStyling,
  });
  columnGroup.add(authLabel);

  const authValue = new Konva.Text({
    y: columnGroup.getClientRect().height,
    text: recipient.authLevel,
    fontSize: textSm,
    ...textFontStyling,
  });
  columnGroup.add(authValue);

  return columnGroup;
};

const renderColumnTwo = (options: RenderColumnOptions) => {
  const { recipient, width } = options;

  // Column 2: Signature
  const column = new Konva.Group();

  const columnWidth = width - columnPadding;

  const isRejected = Boolean(recipient.logs.rejected);

  if (recipient.signatureField?.id) {
    // Signature container with green border
    const signatureContainer = new Konva.Group({ x: 0, y: 0 });

    const minSignatureHeight = 40;
    const maxSignatureWidth = 100;

    // Signature content
    if (recipient.signatureField?.signature?.signatureImageAsBase64) {
      const img = pdfImageToDomImage(
        createPdfImage(recipient.signatureField?.signature?.signatureImageAsBase64),
      );

      const signatureImage = new Konva.Image({
        image: img,
        x: 4,
        y: 4,
        width: maxSignatureWidth,
        height: maxSignatureWidth * (img.height / img.width),
      });

      signatureContainer.add(signatureImage);
    } else if (recipient.signatureField?.signature?.typedSignature) {
      const typedSig = new Konva.Text({
        x: 2,
        text: recipient.signatureField?.signature?.typedSignature,
        padding: 4,
        fontFamily: getSignatureFontFamily(recipient.signatureField?.signature?.typedSignature),
        fontSize: 16,
        align: "center",
        verticalAlign: "middle",
        width: maxSignatureWidth,
      });

      if (typedSig.getClientRect().height < minSignatureHeight) {
        typedSig.setAttrs({
          height: minSignatureHeight,
        });
      }

      signatureContainer.add(typedSig);
    }

    // Do not add the signature container for rejected recipients.
    if (!isRejected) {
      column.add(signatureContainer);
    }

    const signatureHeight = Math.max(signatureContainer.getClientRect().height, minSignatureHeight);

    const signatureBorder = new Konva.Rect({
      x: 2,
      y: 2,
      width: maxSignatureWidth,
      height: signatureHeight,
      stroke: "rgba(122, 196, 85, 0.6)",
      strokeWidth: 1,
      cornerRadius: 8,
    });
    signatureContainer.add(signatureBorder);

    const signatureShadow = new Konva.Rect({
      x: 0,
      y: 0,
      width: maxSignatureWidth + 4,
      height: signatureHeight + 4,
      stroke: "rgba(122, 196, 85, 0.1)",
      strokeWidth: 4,
      cornerRadius: 8,
    });
    signatureContainer.add(signatureShadow);

    // Signature ID
    const sigIdLabel = new Konva.Text({
      x: 0,
      y: isRejected ? 0 : signatureHeight + 10,
      text: `${"Signature ID"}:`,
      fill: textMutedForeground,
      width: columnWidth,
      fontFamily: "Inter",
      fontSize: textSm,
      fontStyle: fontMedium,
      lineHeight: 1.4,
    });
    column.add(sigIdLabel);

    const sigIdValue = new Konva.Text({
      x: 0,
      y: column.getClientRect().height,
      text: recipient.signatureField.id.replace(/^field_/, "").toUpperCase(),
      fill: textMutedForeground,
      fontFamily: "monospace",
      fontSize: textSm,
      width: columnWidth,
      wrap: "char",
    });
    column.add(sigIdValue);
  } else {
    const naText = new Konva.Text({
      x: 0,
      y: 0,
      text: "N/A",
      fill: textMutedForeground,
      fontFamily: "Inter",
      fontSize: textSm,
    });
    column.add(naText);
  }

  const relevantLog = isRejected ? recipient.logs.rejected : recipient.logs.completed;

  const ipLabelAndText = renderLabelAndText({
    label: "IP Address",
    text: relevantLog?.ipAddress ?? "Unknown",
    width,
    y: column.getClientRect().height + 6,
  });
  column.add(ipLabelAndText);

  const deviceLabelAndText = renderLabelAndText({
    label: "Device",
    text: getDevice(relevantLog?.userAgent),
    width,
    y: column.getClientRect().height + 6,
  });
  column.add(deviceLabelAndText);

  return column;
};

const formatMoment = (moment: Date) =>
  DateTime.fromJSDate(moment).setLocale("en-US").toFormat("yyyy-MM-dd hh:mm:ss a (ZZZZ)");

const renderColumnThree = (options: RenderColumnOptions) => {
  const { recipient, width, envelopeOwner } = options;

  const column = new Konva.Group();

  type DetailItem = {
    label: string;
    value: string;
    labelFill?: string;
    valueFill?: string;
  };

  const itemsToRender: Array<DetailItem> = [
    {
      label: "Sent",
      value: recipient.logs.emailed
        ? formatMoment(recipient.logs.emailed.createdAt)
        : recipient.logs.sent
          ? formatMoment(recipient.logs.sent.createdAt)
          : "Unknown",
    },
    {
      label: "Viewed",
      value: recipient.logs.opened ? formatMoment(recipient.logs.opened.createdAt) : "Unknown",
    },
  ];

  if (recipient.logs.rejected) {
    itemsToRender.push({
      label: "Rejected",
      value: formatMoment(recipient.logs.rejected.createdAt),
      labelFill: textRejectedRed,
      valueFill: textRejectedRed,
    });
  } else {
    itemsToRender.push({
      label: "Signed",
      value: recipient.logs.completed
        ? formatMoment(recipient.logs.completed.createdAt)
        : "Unknown",
    });
  }

  const isOwner = recipient.email.toLowerCase() === envelopeOwner.email.toLowerCase();

  itemsToRender.push({
    label: "Reason",
    value:
      recipient.signingStatus === SigningStatus.REJECTED
        ? recipient.rejectionReason || ""
        : isOwner
          ? "I am the owner of this document"
          : recipient.signingReason,
  });

  for (const [index, item] of itemsToRender.entries()) {
    const labelAndText = renderLabelAndText({
      label: item.label,
      text: item.value,
      width,
      y: column.getClientRect().height + (index === 0 ? 0 : 8),
      labelFill: item.labelFill,
      valueFill: item.valueFill,
    });
    column.add(labelAndText);
  }

  return column;
};

type RenderSignerRowOptions = {
  recipient: CertificateRecipient;
  columnWidths: ColumnWidths;
  envelopeOwner: {
    name: string;
    email: string;
  };
};

const renderSignerRow = (options: RenderSignerRowOptions) => {
  const { recipient, columnWidths, envelopeOwner } = options;

  const rowGroup = new Konva.Group();

  const width = columnWidths[0] + columnWidths[1] + columnWidths[2];

  // Draw top border line.
  const borderLine = new Konva.Line({
    points: [0, 0, width + rowPadding * 2, 0],
    stroke: "#e5e7eb",
    strokeWidth: 1,
  });

  rowGroup.add(borderLine);

  // Column 1: Signer Events
  const columnGroup = renderColumnOne({
    recipient,
    width: columnWidths[0],
    envelopeOwner,
  });
  columnGroup.setAttrs({
    x: rowPadding,
    y: rowPadding,
  } satisfies Partial<Konva.GroupConfig>);
  rowGroup.add(columnGroup);

  const columnTwoGroup = renderColumnTwo({
    recipient,
    width: columnWidths[1],
    envelopeOwner,
  });
  columnTwoGroup.setAttrs({
    x: rowPadding + columnWidths[0],
    y: rowPadding,
  } satisfies Partial<Konva.GroupConfig>);
  rowGroup.add(columnTwoGroup);

  // Column 3: Details
  const columnThreeGroup = renderColumnThree({
    recipient,
    width: columnWidths[2],
    envelopeOwner,
  });
  columnThreeGroup.setAttrs({
    x: rowPadding + columnWidths[0] + columnWidths[1],
    y: rowPadding,
  } satisfies Partial<Konva.GroupConfig>);
  rowGroup.add(columnThreeGroup);

  const rowBottomPadding = new Konva.Rect({
    x: 0,
    y: rowGroup.getClientRect().height,
    width: rowGroup.getClientRect().width,
    height: rowPadding,
  });
  rowGroup.add(rowBottomPadding);

  return rowGroup;
};

type RenderHistoryRowOptions = {
  event: TDocumentAuditLog;
  columnWidths: ColumnWidths;
};

const renderHistoryRow = ({ event, columnWidths }: RenderHistoryRowOptions) => {
  const row = new Konva.Group();

  const [dateWidth, eventWidth, personWidth] = columnWidths;
  const fileHash = getAuditLogFileHash(event);

  const cells = [
    {
      x: 0,
      width: dateWidth,
      text: formatMoment(event.createdAt),
      wrap: "word",
    },
    {
      x: dateWidth,
      width: eventWidth,
      text: [formatDocumentAuditLogAction(event).description, fileHash && `SHA-256: ${fileHash}`]
        .filter(Boolean)
        .join("\n"),
      wrap: "word",
    },
    {
      x: dateWidth + eventWidth,
      width: personWidth,
      text: [event.email, event.ipAddress].filter(Boolean).join("\n") || "N/A",
      wrap: "char",
    },
  ].map(
    ({ x, width, ...cell }) =>
      new Konva.Text({
        ...cell,
        x: x + rowPadding,
        y: historyRowPadding,
        width: width - columnPadding,
        fontFamily: "Inter",
        fontSize: textXs,
        lineHeight: 1.3,
        fill: textMutedForeground,
      }),
  );

  row.add(
    new Konva.Line({
      points: [0, 0, dateWidth + eventWidth + personWidth + rowPadding * 2, 0],
      stroke: "#e5e7eb",
      strokeWidth: 1,
    }),
    ...cells,
  );

  return {
    row,
    height: Math.max(...cells.map((cell) => cell.height())) + historyRowPadding * 2,
  };
};

const historyRowPadding = 6;

const QR_QUIET_ZONE_MODULES = 1;

// Drawn as one filled path rather than an image, so it stays vector and has no seams between modules.
const renderQrCode = ({ text, size, x }: { text: string; size: number; x: number }) => {
  const matrix = encode(text, { ecc: "Q" }).data;
  const moduleSize = size / (matrix.length + QR_QUIET_ZONE_MODULES * 2);

  const group = new Konva.Group({ x, y: 0 });

  group.add(new Konva.Rect({ width: size, height: size, fill: "#fff" }));

  group.add(
    new Konva.Shape({
      width: size,
      height: size,
      fill: "#000",
      sceneFunc: (context, shape) => {
        context.beginPath();

        for (const [rowIndex, row] of matrix.entries()) {
          for (const [columnIndex, isDark] of row.entries()) {
            if (isDark) {
              context.rect(
                (columnIndex + QR_QUIET_ZONE_MODULES) * moduleSize,
                (rowIndex + QR_QUIET_ZONE_MODULES) * moduleSize,
                moduleSize,
                moduleSize,
              );
            }
          }
        }

        context.fillShape(shape);
      },
    }),
  );

  return group;
};

type RenderOverviewOptions = {
  envelope: CertificateEnvelope;
  envelopeOwner: GenerateCertificateOptions["envelopeOwner"];
  width: number;
};

/** What the certificate is about, beside the QR code that opens the sealed document. */
const renderOverview = ({ envelope, envelopeOwner, width }: RenderOverviewOptions) => {
  const overview = new Konva.Group();

  const facts = [
    { label: "Document", text: envelope.title },
    { label: "Envelope ID", text: envelope.id },
    { label: "Owner", text: `${envelopeOwner.name} (${envelopeOwner.email})` },
    { label: "Status", text: DOCUMENT_STATUS[envelope.status].description },
    { label: "Created", text: formatMoment(envelope.createdAt) },
  ];

  let height = 0;

  for (const { label, text } of facts) {
    const fact = renderLabelAndText({
      label,
      text,
      width: width - qrSize - rowPadding,
      y: height,
    });

    overview.add(fact);
    height += fact.getClientRect().height + 6;
  }

  if (envelope.qrToken) {
    overview.add(
      renderQrCode({
        text: `${getAppUrl()}/share/${envelope.qrToken}`,
        size: qrSize,
        x: width - qrSize,
      }),
    );
  }

  return { overview, height: Math.max(height, qrSize) };
};

type CertificateTable = {
  titles: [string, string, string];
  columnWidths: ColumnWidths;
  rows: Array<{ row: Konva.Group; height: number }>;
};

type LayOutPagesOptions = {
  overview: Konva.Group;
  overviewHeight: number;
  tables: Array<CertificateTable>;
  tableWidth: number;
  maxHeight: number;
};

/**
 * Puts the overview and then the tables on as few pages as they need. A table that runs on to another page starts
 * there with its header again.
 */
const layOutPages = ({
  overview,
  overviewHeight,
  tables,
  tableWidth,
  maxHeight,
}: LayOutPagesOptions) => {
  let page = new Konva.Group();
  let y = overviewHeight + sectionGap;

  const pages = [page];

  page.add(overview);

  const startPage = () => {
    page = new Konva.Group();
    y = 0;
    pages.push(page);
  };

  for (const { titles, columnWidths, rows } of tables) {
    let tableTop = y;

    const startTable = () => {
      tableTop = y;
      page.add(renderRowHeader({ titles, columnWidths }).y(y));
      y += tableHeaderHeight;
    };

    const endTable = () => {
      page.add(
        new Konva.Rect({
          y: tableTop,
          width: tableWidth,
          height: y - tableTop,
          stroke: "#e5e7eb",
          strokeWidth: 1.5,
          cornerRadius: 8,
        }),
      );
    };

    if (y > 0 && y + tableHeaderHeight + (rows.at(0)?.height ?? 0) > maxHeight) {
      startPage();
    }

    startTable();

    for (const [index, { row, height }] of rows.entries()) {
      if (index > 0 && y + height > maxHeight) {
        endTable();
        startPage();
        startTable();
      }

      page.add(row.y(y));
      y += height;
    }

    endTable();
    y += sectionGap;
  }

  return pages;
};

const renderLogo = () => {
  const img = pdfImageToDomImage(createPdfImage(LOGO_PNG_BASE64));

  return new Konva.Image({
    image: img,
    height: logoHeight,
    width: logoHeight * (img.width / img.height),
  });
};

const logoHeight = 14;

const getColumnWidths = (contentWidth: number, percentages: ColumnWidths): ColumnWidths => [
  (contentWidth * percentages[0]) / 100,
  (contentWidth * percentages[1]) / 100,
  (contentWidth * percentages[2]) / 100,
];

export const renderCertificate = async (options: GenerateCertificateOptions) => {
  return await withPdfFonts(() => drawCertificate(options));
};

const drawCertificate = async ({
  envelope,
  recipients,
  history,
  envelopeOwner,
  pageWidth,
  pageHeight,
}: GenerateCertificateOptions) => {
  const minimumMargin = 10;

  const tableWidth = Math.min(pageWidth - minimumMargin * 2, contentMaxWidth);
  const tableContentWidth = tableWidth - rowPadding * 2;
  const margin = (pageWidth - tableWidth) / 2;

  const signerColumnWidths = getColumnWidths(tableContentWidth, signerColumnPercentages);
  const historyColumnWidths = getColumnWidths(tableContentWidth, historyColumnPercentages);

  const stage = new Konva.Stage({ width: pageWidth, height: pageHeight });

  try {
    const { overview, height: overviewHeight } = renderOverview({
      envelope,
      envelopeOwner,
      width: tableWidth,
    });

    const contentPages = layOutPages({
      overview,
      overviewHeight,
      tables: [
        {
          titles: ["Signer Events", "Signature", "Details"],
          columnWidths: signerColumnWidths,
          rows: recipients.map((recipient) => {
            const row = renderSignerRow({
              recipient,
              columnWidths: signerColumnWidths,
              envelopeOwner,
            });

            return { row, height: row.getClientRect().height };
          }),
        },
        {
          titles: ["History", "Event", "By"],
          columnWidths: historyColumnWidths,
          rows: history.map((event) =>
            renderHistoryRow({
              event,
              columnWidths: historyColumnWidths,
            }),
          ),
        },
      ],
      tableWidth,
      maxHeight: pageHeight - pageTopMargin - pageBottomMargin,
    });

    const pages: Array<Uint8Array> = [];

    for (const content of contentPages) {
      stage.destroyChildren();

      const page = new Konva.Layer({ listening: false });
      const logo = renderLogo();

      page.add(
        new Konva.Text({
          x: margin,
          y: 0,
          height: pageTopMargin,
          verticalAlign: "middle",
          text: "Signing Certificate",
          fontFamily: "Inter",
          fontSize: titleFontSize,
          fontStyle: "700",
        }),
        logo.position({
          x: pageWidth - margin - logo.width(),
          y: (pageTopMargin - logoHeight) / 2,
        }),
        content.position({
          x: margin,
          y: pageTopMargin,
        }),
        new Konva.Text({
          x: margin,
          y: pageHeight - textXs - 10,
          text: `Envelope ID: ${envelope.id}`,
          fontFamily: "Inter",
          fontSize: textXs,
          fill: textMutedForegroundLight,
        }),
      );

      stage.add(page);

      pages.push(await toPdfBytes(domCanvasToPdfCanvas(page.canvas._canvas)));
    }

    return pages;
  } finally {
    stage.destroy();
  }
};
