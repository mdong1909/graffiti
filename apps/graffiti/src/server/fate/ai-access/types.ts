import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";
import { z } from "zod";

import { findAiConnections, isAiAccessOn } from "../../ai-access/connections";
import type { AiConnection as AiConnectionRow } from "../../ai-access/connections";
import { findAiReads } from "../../ai-access/reads";
import { getAiResource } from "../../ai-access/resource";
import { requireViewer } from "../context";
import type { FateContext } from "../context";
import { fateType } from "../define";
import { argsRecordId, parseArgsRecordId } from "../team/args-record-id";

export type AiConnectionRecord = {
  id: string;
  personName: string | null;
  /** What the app calls itself, which nobody checked. */
  appName: string;
  /** ISO times. */
  approvedAt: string;
  lastUsedAt: string | null;
};

export const aiConnectionDataView = dataView<AiConnectionRecord>("AiConnection")({
  id: true,
  personName: true,
  appName: true,
  approvedAt: true,
  lastUsedAt: true,
});

export type AiConnection = Entity<typeof aiConnectionDataView, "AiConnection">;

export type AiAccessRecord = {
  /** The viewer's id. */
  id: string;
  isOn: boolean;
  /** What someone pastes into their AI app to connect it. */
  address: string;
  connections: Array<AiConnectionRecord>;
};

export const aiAccessDataView = dataView<AiAccessRecord>("AiAccess")({
  id: true,
  isOn: true,
  address: true,
  connections: list(aiConnectionDataView),
});

export type AiAccess = Entity<
  typeof aiAccessDataView,
  "AiAccess",
  { connections: Array<AiConnection> }
>;

export type EstateAiAccessRecord = {
  /** The estate's id. */
  id: string;
  isOn: boolean;
  connections: Array<AiConnectionRecord>;
};

export const estateAiAccessDataView = dataView<EstateAiAccessRecord>("EstateAiAccess")({
  id: true,
  isOn: true,
  connections: list(aiConnectionDataView),
});

export type EstateAiAccess = Entity<
  typeof estateAiAccessDataView,
  "EstateAiAccess",
  { connections: Array<AiConnection> }
>;

export type AiReadRecord = {
  id: number;
  personName: string | null;
  appName: string;
  tool: string;
  fileId: string | null;
  /** Null for a file deleted since. */
  fileName: string | null;
  issueNumber: number | null;
  issueTitle: string | null;
  /** ISO time. */
  createdAt: string;
};

export const aiReadDataView = dataView<AiReadRecord>("AiRead")({
  id: true,
  personName: true,
  appName: true,
  tool: true,
  fileId: true,
  fileName: true,
  issueNumber: true,
  issueTitle: true,
  createdAt: true,
});

export type AiRead = Entity<typeof aiReadDataView, "AiRead">;

export type AiReadsPageRecord = {
  id: string;
  reads: Array<AiReadRecord>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
};

export const aiReadsPageDataView = dataView<AiReadsPageRecord>("AiReadsPage")({
  id: true,
  reads: list(aiReadDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type AiReadsPage = Entity<
  typeof aiReadsPageDataView,
  "AiReadsPage",
  { reads: Array<AiRead> }
>;

export const aiConnectionType = fateType<AiConnectionRecord>({
  view: aiConnectionDataView,
  byIds: async () => [],
});

export const aiReadType = fateType<AiReadRecord>({
  view: aiReadDataView,
  byIds: async () => [],
});

/** The viewer's own AI apps. Another person's id loads nothing. */
export const aiAccessType = fateType<AiAccessRecord>({
  view: aiAccessDataView,
  byIds: async ({ ctx, ids }) => {
    const viewer = requireViewer(ctx);
    const membership = await ctx.getMembership();

    if (!membership || !ids.includes(String(viewer.id))) {
      return [];
    }

    const [isOn, connections] = await Promise.all([
      isAiAccessOn(membership.estateId),
      findAiConnections({ userId: viewer.id }, new Date()),
    ]);

    return [
      {
        id: String(viewer.id),
        isOn,
        address: getAiResource(getAppUrl()),
        connections: connections.map(toConnectionRecord),
      },
    ];
  },
  root: {
    name: "aiAccess",
    id: (ctx) => String(requireViewer(ctx).id),
  },
});

/** Everyone's AI apps, for the estate's admins. Another estate's id loads nothing. */
export const estateAiAccessType = fateType<EstateAiAccessRecord>({
  view: estateAiAccessDataView,
  byIds: async ({ ctx, ids }) => {
    const estateId = await getEstateId(ctx);

    if (estateId === null || !ids.includes(String(estateId))) {
      return [];
    }

    return [await readEstateAiAccess(estateId)];
  },
  root: {
    name: "estateAiAccess",
    id: async (ctx) => {
      const estateId = await getEstateId(ctx);

      return estateId === null ? null : String(estateId);
    },
  },
});

export const aiReadsPageType = fateType<AiReadsPageRecord>({
  view: aiReadsPageDataView,
  byIds: async ({ ctx, ids }) => {
    const estateId = await getEstateId(ctx);

    if (estateId === null) {
      return [];
    }

    const pages = await Promise.all(
      ids.map(async (id) => {
        const filters = parseArgsRecordId(ZAiReadsFiltersSchema, id);

        if (!filters) {
          return null;
        }

        const { reads, ...page } = await findAiReads(estateId, { ...filters, now: new Date() });

        return {
          ...page,
          id,
          reads: reads.map(({ file, issue, createdAt, id: readId, personName, appName, tool }) => ({
            id: readId,
            personName,
            appName,
            tool,
            fileId: file?.id ?? null,
            fileName: file?.name ?? null,
            issueNumber: issue?.number ?? null,
            issueTitle: issue?.title ?? null,
            createdAt: createdAt.toISOString(),
          })),
        };
      }),
    );

    return pages.filter((page) => page !== null);
  },
  root: {
    name: "aiReads",
    id: (_, args) => argsRecordId(ZAiReadsFiltersSchema, args ?? {}),
  },
});

export const readEstateAiAccess = async (estateId: number): Promise<EstateAiAccessRecord> => {
  const [isOn, connections] = await Promise.all([
    isAiAccessOn(estateId),
    findAiConnections({ estateId }, new Date()),
  ]);

  return {
    id: String(estateId),
    isOn,
    connections: connections.map(toConnectionRecord),
  };
};

const ZAiReadsFiltersSchema = z.object({
  page: z.number().int().min(1).catch(1),
  perPage: z.number().int().min(1).max(100).catch(20),
});

const getEstateId = async (ctx: FateContext) => (await ctx.getMembership())?.estateId ?? null;

const toConnectionRecord = ({
  id,
  userName,
  appName,
  approvedAt,
  lastUsedAt,
}: AiConnectionRow): AiConnectionRecord => ({
  id: String(id),
  personName: userName,
  appName,
  approvedAt: approvedAt.toISOString(),
  lastUsedAt: lastUsedAt?.toISOString() ?? null,
});

export default [aiConnectionType, aiReadType, aiAccessType, estateAiAccessType, aiReadsPageType];
