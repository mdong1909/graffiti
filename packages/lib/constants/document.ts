import { DocumentDistributionMethod, DocumentStatus } from "@graffiti/db/enums";
/**
 * Workaround for E2E tests to not import `msg`.
 */
import { DocumentSignatureType } from "@graffiti/lib/utils/teams";

export { DocumentSignatureType };

/**
 * Maximum count returned per status bucket in document stats. The server clamps
 * each count to this value; the UI should display "10,000+" when it sees it.
 */
export const STATS_COUNT_CAP = 10_000;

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

type DocumentSignatureTypeData = {
  label: string;
  value: DocumentSignatureType;
};

export const DOCUMENT_SIGNATURE_TYPES = {
  [DocumentSignatureType.DRAW]: {
    label: `Draw`,
    value: DocumentSignatureType.DRAW,
  },
  [DocumentSignatureType.TYPE]: {
    label: `Type`,
    value: DocumentSignatureType.TYPE,
  },
  [DocumentSignatureType.UPLOAD]: {
    label: `Upload`,
    value: DocumentSignatureType.UPLOAD,
  },
} satisfies Record<DocumentSignatureType, DocumentSignatureTypeData>;
