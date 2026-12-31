import { view } from "react-fate";

import type {
  AiAccess,
  AiConnection,
  AiRead,
  AiReadsPage,
  EstateAiAccess,
} from "../../server/fate/server";

export const AiConnectionView = view<AiConnection>()({
  id: true,
  personName: true,
  appName: true,
  approvedAt: true,
  lastUsedAt: true,
});

export const AiConnectionListView = {
  items: {
    node: AiConnectionView,
  },
} as const;

export const AiAccessView = view<AiAccess>()({
  id: true,
  isOn: true,
  address: true,
  connections: AiConnectionListView,
});

/** The viewer's own AI apps. */
export const aiAccessRequest = () =>
  ({
    aiAccess: {
      view: AiAccessView,
    },
  }) as const;

export const EstateAiAccessView = view<EstateAiAccess>()({
  id: true,
  isOn: true,
  connections: AiConnectionListView,
});

/** Everyone's AI apps, for an admin. */
export const estateAiAccessRequest = () =>
  ({
    estateAiAccess: {
      view: EstateAiAccessView,
    },
  }) as const;

export const AiReadView = view<AiRead>()({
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

export const AiReadListView = {
  items: {
    node: AiReadView,
  },
} as const;

export const AiReadsPageView = view<AiReadsPage>()({
  id: true,
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  reads: AiReadListView,
});

/** A page of what everyone's AI apps opened. */
export const aiReadsRequest = ({ page, perPage }: { page?: number; perPage?: number }) =>
  ({
    aiReads: {
      args: {
        page: page ?? 1,
        perPage: perPage ?? 20,
      },
      view: AiReadsPageView,
    },
  }) as const;

/** A plain selection, not a view: it is only the answer to disconnecting. */
export const ENDED_CONNECTION_SELECTION = {
  id: true,
} as const;
