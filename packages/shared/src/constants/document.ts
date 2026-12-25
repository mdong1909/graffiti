import { DocumentStatus } from "../records/enums.ts";

export const DOCUMENT_STATUS: {
  [status in DocumentStatus]: { description: string };
} = {
  [DocumentStatus.COMPLETED]: {
    description: "Completed",
  },
  [DocumentStatus.REJECTED]: {
    description: "Rejected",
  },
  [DocumentStatus.CANCELLED]: {
    description: "Cancelled",
  },
  [DocumentStatus.DRAFT]: {
    description: "Draft",
  },
  [DocumentStatus.PENDING]: {
    description: "Pending",
  },
};
