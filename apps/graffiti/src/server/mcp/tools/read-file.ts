import { hasBrowser, openPage } from "@graffiti/server/browser/browser-run.ts";
import { toBase64 } from "@graffiti/server/buffer.ts";
import { transformImage } from "@graffiti/server/images/images.ts";
import { readPdfPages } from "@graffiti/server/pdf/read-pdf-pages.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "../../../../db/client";
import { fileVersions } from "../../../../db/schema/index";
import {
  DRAWN_PAGES_ELEMENT_ID,
  MAX_DRAWN_PAGES,
  readDrawnPages,
} from "../../../tools/files/drawn-pages";
import { readFileVersion } from "../../../tools/files/read-file.server";
import { createFileLink, FILE_LINK_MINUTES, formatFileLinkPath } from "../../ai-access/file-link";
import { aiDrawPagesRateLimit } from "../../rate-limit/rate-limits";
import type { AiAnswer, AiReader } from "../ai-reader";
import { describeFile, findAiFiles } from "../describe-file";
import { answerText, toLink } from "../write-answer";

export const ZReadFileInputSchema = z.object({
  file_id: z.string().min(1).max(300).describe("The end of the file's link, after file=."),
  from_page: z
    .number()
    .int()
    .min(1)
    .max(100_000)
    .default(1)
    .describe("The page to start from. A long file comes a part at a time."),
  to_page: z
    .number()
    .int()
    .min(1)
    .max(100_000)
    .optional()
    .describe("The last page wanted, to read only the pages that search named."),
  as_pictures: z
    .boolean()
    .default(false)
    .describe(
      `Gives ${MAX_DRAWN_PAGES} pages as pictures, for a scanned page or for a table, drawing or signature that text loses.`,
    ),
});

/** About 10,000 tokens. */
const MAX_TEXT_LENGTH = 40_000;

/** A page with less than this, such as only a page number, has nothing to read. */
const MIN_PAGE_TEXT_LENGTH = 20;

const PHOTO_SIZE = 1568;

const DRAW_TIMEOUT_MS = 25_000;

export const readFile = async (
  reader: AiReader,
  {
    file_id: idOrLink,
    from_page: from,
    to_page: to,
    as_pictures: asPictures,
  }: z.infer<typeof ZReadFileInputSchema>,
): Promise<AiAnswer> => {
  // Some apps send the whole link.
  const id = idOrLink.split("file=").at(-1) ?? idOrLink;
  const [file] = await findAiFiles(reader, [id]);

  if (!file) {
    return answerText("There is no file with that id.");
  }

  const about = describeFile(file);

  if (file.lockedUntil !== null) {
    return answerText(about, `\nThis bid is sealed. It can be read once its tender has closed.`);
  }

  const version = await openVersion(reader, file.pdfId);

  if (version === "unreadable") {
    return answerText(
      about,
      "\nGraffiti has a record of this file but can't open the file itself. Asking again won't help, with or without as_pictures. Tell the person it couldn't be read, and don't guess what it says.",
    );
  }

  if (!version) {
    return answerText("There is no file with that id.");
  }

  const thing = { type: "file" as const, id: file.id };
  const { bytes } = version;

  if (file.isPhoto) {
    return { ...(await answerPhoto(about, bytes)), thing };
  }

  const [pages, contentPageCount] = await Promise.all([
    readPdfPages(bytes),
    findContentPageCount(file.pdfId),
  ]);
  const link = `Private link to the original, which works for ${FILE_LINK_MINUTES} minutes: ${toLink(
    formatFileLinkPath(createFileLink({ ...reader.connection, versionId: file.pdfId }, reader.now)),
  )}`;

  if (!pages) {
    return {
      ...answerText(
        about,
        "\nIts text can't be read here. It may need a password. Asking again won't help. Don't guess what it says.",
        link,
      ),
      thing,
    };
  }

  // The certificate that signing adds after the document lists everyone's email address.
  const content = pages.slice(0, contentPageCount ?? pages.length);
  const isScan = !content.some(hasWords);

  if (from > content.length) {
    return { ...answerText(about, `\nIt has only ${content.length} pages.`), thing };
  }

  if (!asPictures && !isScan) {
    return { ...answerText(about, `\n${writePages(content, from, to)}`), thing };
  }

  return {
    ...(await answerPictures({
      reader,
      about: isScan ? `${about}\nThis is a scan: its pages are pictures with no text.` : about,
      link,
      versionId: file.pdfId,
      pageCount: content.length,
      from,
      to,
    })),
    thing,
  };
};

/** Null when they may not read it, and "unreadable" when it's theirs to read but storage can't give it. */
const openVersion = async ({ connection }: AiReader, versionId: string) => {
  try {
    // Asks again whether they may read it, and whether a bid's tender has closed, by the database's clock.
    const version = await readFileVersion(connection.userId, versionId);

    return (
      version && {
        bytes:
          version.bytes instanceof Uint8Array
            ? version.bytes
            : new Uint8Array(await new Response(version.bytes).arrayBuffer()),
      }
    );
  } catch (error) {
    logger.error({ err: error, versionId }, "An AI app asked for a file that can't be opened");

    return "unreadable";
  }
};

const hasWords = (text: string) => text.length >= MIN_PAGE_TEXT_LENGTH;

const NO_TEXT =
  "(No text on this page. It may be a scan, a drawing or blank. Ask with as_pictures to see it, and don't assume what it says.)";

/** The text of as many pages as fit, each with its number, and how to get the rest. */
export const writePages = (pages: ReadonlyArray<string>, from: number, to = pages.length) => {
  const end = Math.min(Math.max(from, to), pages.length);
  const parts: Array<string> = [];
  let length = 0;
  let number = from;

  for (; number <= end; number += 1) {
    const text = pages[number - 1];

    if (parts.length > 0 && length + text.length > MAX_TEXT_LENGTH) {
      break;
    }

    // One page by itself is never this long, unless something is wrong with it.
    const isCut = text.length > MAX_TEXT_LENGTH;
    const shown = isCut ? `${text.slice(0, MAX_TEXT_LENGTH)}\n(This page is cut short.)` : text;

    parts.push(`[page ${number} of ${pages.length}]\n${hasWords(text) ? shown : joinShort(text)}`);
    length += text.length;
  }

  const rest =
    number <= pages.length
      ? `This is only part of the file. Ask again with from_page ${number} for the rest.`
      : "That is the end of the file.";

  return [...parts, rest].join("\n\n");
};

const joinShort = (text: string) => (text === "" ? NO_TEXT : `${text}\n${NO_TEXT}`);

const answerPhoto = async (about: string, bytes: Uint8Array): Promise<AiAnswer> => {
  const picture = await transformImage(bytes, {
    transform: {
      width: PHOTO_SIZE,
      height: PHOTO_SIZE,
      fit: "scale-down",
    },
    output: {
      format: "image/jpeg",
      quality: 75,
    },
  });

  return {
    content: [
      ...answerText(about).content,
      { type: "image", data: toBase64(picture), mimeType: "image/jpeg" },
    ],
  };
};

type PicturesOptions = {
  reader: AiReader;
  about: string;
  link: string;
  versionId: string;
  pageCount: number;
  from: number;
  to: number | undefined;
};

const answerPictures = async ({
  reader,
  about,
  link,
  versionId,
  pageCount,
  from,
  to = pageCount,
}: PicturesOptions): Promise<AiAnswer> => {
  const drawn = await drawPages({ reader, versionId, from });

  if (!drawn) {
    return answerText(
      about,
      "\nGraffiti couldn't make pictures of it, and asking again now won't help. If you can download files, read the original. If you can't, say so and give the person the link to the file.",
      link,
    );
  }

  const end = Math.min(Math.max(from, to), pageCount, from + MAX_DRAWN_PAGES - 1);
  const pages = drawn.pages.filter(({ number }) => number <= end);
  const next = end + 1;

  return {
    content: [
      ...answerText(about, link).content,
      ...pages.flatMap(({ number, picture }) => [
        {
          type: "text" as const,
          text: `[page ${number} of ${pageCount}]${picture === null ? " This page is blank, or couldn't be drawn." : ""}`,
        },
        ...(picture === null
          ? []
          : [{ type: "image" as const, data: picture, mimeType: "image/jpeg" }]),
      ]),
      ...answerText(
        next <= pageCount
          ? `This is only part of the file. Ask again with as_pictures and from_page ${next} for the rest.`
          : "That is the end of the file.",
      ).content,
    ],
  };
};

/** Null when no browser is there to draw them, or it failed. */
const drawPages = async ({
  reader: { connection, now },
  versionId,
  from,
}: Pick<PicturesOptions, "reader" | "versionId" | "from">) => {
  if (!hasBrowser()) {
    return null;
  }

  const { isLimited } = await aiDrawPagesRateLimit.check({
    ip: undefined,
    identifier: String(connection.userId),
  });

  if (isLimited) {
    return null;
  }

  const token = createFileLink({ ...connection, versionId }, now);

  try {
    const html = await openPage({
      url: toLink(`/draw-pdf/${token}?from=${from}`),
      selector: `#${DRAWN_PAGES_ELEMENT_ID}`,
      timeoutMs: DRAW_TIMEOUT_MS,
    });

    return readDrawnPages(html);
  } catch (error) {
    logger.warn({ err: error, versionId }, "Failed to draw a PDF's pages for an AI app");

    return null;
  }
};

/** How many pages come before what signing adds, or null for a file that isn't signed here. */
const findContentPageCount = async (versionId: string) => {
  const [version] = await db
    .select({
      contentPageCount: fileVersions.contentPageCount,
    })
    .from(fileVersions)
    .where(eq(fileVersions.id, versionId));

  return version?.contentPageCount ?? null;
};
