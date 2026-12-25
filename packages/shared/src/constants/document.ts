import { DocumentDistributionMethod, DocumentStatus } from "../records/enums.ts";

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

type DocumentDistributionMethodTypeData = {
  value: DocumentDistributionMethod;
  description: string;
};

export const DOCUMENT_DISTRIBUTION_METHODS: Record<string, DocumentDistributionMethodTypeData> = {
  [DocumentDistributionMethod.EMAIL]: {
    value: DocumentDistributionMethod.EMAIL,
    description: "Email",
  },
  [DocumentDistributionMethod.NONE]: {
    value: DocumentDistributionMethod.NONE,
    description: "None",
  },
} satisfies Record<DocumentDistributionMethod, DocumentDistributionMethodTypeData>;
