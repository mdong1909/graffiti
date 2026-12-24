import { DocumentStatus } from "@graffiti/shared/records/enums.ts";

export type DocumentAction =
  | "edit"
  | "resend"
  | "links"
  | "setup"
  | "download"
  | "duplicate"
  | "cancel"
  | "delete";

type DocumentActionsOptions = {
  status: DocumentStatus;
  /** An admin or agent, on one of the estate's documents. */
  canManage: boolean;
};

/**
 * What someone can do with a document at each status, beyond opening it, which everyone can, and signing it,
 * which is up to its recipients. The server checks each action again.
 */
export const getDocumentActions = ({
  status,
  canManage,
}: DocumentActionsOptions): ReadonlyArray<DocumentAction> => {
  switch (status) {
    case DocumentStatus.DRAFT: {
      return canManage ? ["edit", "download", "duplicate", "delete"] : ["download"];
    }

    case DocumentStatus.PENDING: {
      return canManage
        ? ["resend", "links", "setup", "download", "duplicate", "cancel"]
        : ["download"];
    }

    case DocumentStatus.COMPLETED: {
      return canManage ? ["download", "duplicate"] : ["download"];
    }

    case DocumentStatus.REJECTED:
    case DocumentStatus.CANCELLED: {
      return canManage ? ["duplicate"] : [];
    }
  }
};
