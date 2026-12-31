import { and, count, desc, eq, gt, inArray, lt } from "drizzle-orm";

import { db } from "../../../db/client";
import { aiReads, files, issues, users } from "../../../db/schema/index";
import type { AiConnection } from "./connections";

/** How long the estate's admins can see what an app opened. */
const KEPT_MS = 90 * 24 * 60 * 60 * 1000;

export type AiThing = { type: "file" | "issue"; id: string };

/** Keeps that an app used a tool, and what it opened. Never the question, or what it was told. */
export const logAiRead = async ({
  connection,
  estateId,
  tool,
  thing,
}: {
  connection: Pick<AiConnection, "userId" | "clientId" | "appName">;
  estateId: number;
  tool: string;
  thing?: AiThing;
}) => {
  await db.insert(aiReads).values({
    estateId,
    userId: connection.userId,
    clientId: connection.clientId,
    appName: connection.appName,
    tool,
    thingType: thing?.type ?? null,
    thingId: thing?.id ?? null,
  });
};

/** One page of what the estate's AI apps did, newest first, with the names of what they opened. */
export const findAiReads = async (
  estateId: number,
  { page, perPage, now }: { page: number; perPage: number; now: Date },
) => {
  const where = and(
    eq(aiReads.estateId, estateId),
    gt(aiReads.createdAt, new Date(now.getTime() - KEPT_MS)),
  );

  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        id: aiReads.id,
        personName: users.name,
        appName: aiReads.appName,
        tool: aiReads.tool,
        thingType: aiReads.thingType,
        thingId: aiReads.thingId,
        createdAt: aiReads.createdAt,
      })
      .from(aiReads)
      .innerJoin(users, eq(users.id, aiReads.userId))
      .where(where)
      .orderBy(desc(aiReads.createdAt), desc(aiReads.id))
      .limit(perPage)
      .offset((page - 1) * perPage),
    db
      .select({
        total: count(),
      })
      .from(aiReads)
      .where(where),
  ]);

  const idsOf = (type: AiThing["type"]) =>
    rows.flatMap(({ thingType, thingId }) => (thingType === type && thingId ? [thingId] : []));

  const [fileRows, issueRows] = await Promise.all([
    db
      .select({
        id: files.id,
        name: files.name,
      })
      .from(files)
      .where(and(eq(files.estateId, estateId), inArray(files.id, idsOf("file")))),
    db
      .select({
        id: issues.id,
        number: issues.number,
        title: issues.title,
      })
      .from(issues)
      .where(and(eq(issues.estateId, estateId), inArray(issues.id, idsOf("issue")))),
  ]);

  const fileNames = new Map(fileRows.map(({ id, name }) => [id, name]));
  const issuesById = new Map(issueRows.map((issue) => [issue.id, issue]));

  return {
    reads: rows.map(({ thingType, thingId, ...row }) => ({
      ...row,
      file:
        thingType === "file" && thingId
          ? { id: thingId, name: fileNames.get(thingId) ?? null }
          : null,
      issue: thingType === "issue" && thingId ? (issuesById.get(thingId) ?? null) : null,
    })),
    count: total,
    currentPage: page,
    perPage,
    totalPages: Math.ceil(total / perPage),
  };
};

/** Deletes up to `limit` rows past their 90 days, and says how many. */
export const deleteOldAiReads = async (now: Date, limit: number) => {
  const old = db
    .select({
      id: aiReads.id,
    })
    .from(aiReads)
    .where(lt(aiReads.createdAt, new Date(now.getTime() - KEPT_MS)))
    .limit(limit);

  const deleted = await db.delete(aiReads).where(inArray(aiReads.id, old)).returning({
    id: aiReads.id,
  });

  return deleted.length;
};
