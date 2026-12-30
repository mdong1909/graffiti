import type { AskClefFlash } from "@graffiti/server/ai/clef-flash.ts";

import {
  addUploadedPdf,
  addUploadedPhoto,
  replaceUploadedFile,
  storeUpload,
} from "../../../src/tools/files/add-file.server";
import { findCategories } from "../../../src/tools/files/categories.server";
import { categorizeFile } from "../../../src/tools/files/categorize-files.server";
import { updateFile } from "../../../src/tools/files/change-file.server";
import type { Evidence } from "../../../src/tools/files/filing-evidence.server";
import { buildSampleText } from "../../../src/tools/files/sample";
import { db } from "../../client";
import type { Paper } from "./paper";
import { printPaper } from "./paper";
import type { Person } from "./people";
import { takePhoto } from "./pictures";
import type { Scene } from "./pictures";

/** What the AI would say of a file, since a seed can't ask it. */
type Reading = {
  description: string;
  /** How sure it is of each tag, from 0 to 1. It applies one from 0.85, and asks a person from 0.5. */
  tags: Record<string, number>;
  policy?: Pick<Evidence, "issuer" | "broker" | "starts" | "ends" | "premium">;
};

/** Uploads a PDF, says whose it is, and files it as the AI would when given what that reads. */
export const uploadPaper = async (person: Person, paper: Paper, reading?: Reading) => {
  const { id } = await addUploadedPdf(person.id, {
    name: `${paper.title}.pdf`,
    ...(await toParts(paper)),
  });

  if (paper.vendor) {
    await updateFile(person.id, { id, vendor: paper.vendor });
  }

  if (reading) {
    await fileAsAi(id, reading);
  }

  return id;
};

export const uploadPhoto = async (person: Person, name: string, scene: Scene, batchId?: string) => {
  const { id } = await addUploadedPhoto(person.id, {
    name: `${name}.jpg`,
    bytes: await takePhoto(scene),
    type: "image/jpeg",
    batchId,
  });

  return id;
};

/** Puts a newer copy in place of a file's PDF, which stays as its earlier version. */
export const replacePaper = async (person: Person, fileId: string, paper: Paper) => {
  const upload = await storeUpload({
    name: `${paper.title}.pdf`,
    ...(await toParts(paper)),
  });

  await db.transaction(async (tx) => {
    await replaceUploadedFile(tx, { fileId, upload, userId: person.id });
  });
};

/** The ids of the estate's tags, by name. */
export const findTagIds = async (estateId: number, names: ReadonlyArray<string>) => {
  const tags = await findCategories(estateId);

  return names.map((name) => {
    const tag = tags.find((each) => each.name === name);

    if (!tag) {
      throw new Error(`The estate has no tag ${name}`);
    }

    return tag.id;
  });
};

const toParts = async (paper: Paper) => {
  const { bytes, preview, text, pageCount } = await printPaper(paper);
  const sample = { text: buildSampleText([text], pageCount), pictures: [] };

  return {
    bytes,
    preview: new File([new Uint8Array(preview)], "preview.webp", { type: "image/webp" }),
    sample: new File([JSON.stringify(sample)], "sample.json", { type: "application/json" }),
    text: new File([text], "text.txt", { type: "text/plain" }),
  };
};

const fileAsAi = async (fileId: string, { description, tags, policy }: Reading) => {
  const ask: AskClefFlash = async ({ questions }) =>
    await Promise.resolve(
      new Map(
        [...questions].map(([id, question]) => [
          id,
          id === "issuer" || id === "broker" ? 0.97 : getScore(question, tags),
        ]),
      ),
    );

  await categorizeFile({
    fileId,
    ask,
    extract: async () =>
      await Promise.resolve({
        pattern: description,
        kind: policy ? "issued_policy" : "other",
        issuer: null,
        broker: null,
        starts: null,
        ends: null,
        premium: null,
        ...policy,
        description,
        tags: Object.keys(tags),
      }),
  });
};

const getScore = (question: string, tags: Reading["tags"]) =>
  Object.entries(tags).find(([name]) => question.includes(`category? ${name}:`))?.[1] ?? 0;
