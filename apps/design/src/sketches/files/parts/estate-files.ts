import type { BadgeTone } from "@graffiti/ui/Badge";

import { FILED_CONTRACTS, formatDay, TODAY } from "./filed-contracts";
import type { FiledContract } from "./filed-contracts";

export type Signer = {
  name: string;
  email: string;
  state: "signed" | "asked" | "later" | "refused" | "left";
  /** The day they signed or refused, or empty. */
  on: string;
  isYou?: boolean;
};

export type Signing = {
  status: "draft" | "sent" | "refused" | "cancelled" | "signed";
  signers: ReadonlyArray<Signer>;
  /** The agent shares the links, so nobody is emailed. */
  isByLinks?: boolean;
  /** Why someone refused. */
  reason?: string;
  /** The requests before this one, the newest first. */
  earlier?: ReadonlyArray<EarlierRequest>;
};

export type EarlierRequest = {
  status: "refused" | "cancelled";
  startedOn: string;
  startedBy: string;
  signers: ReadonlyArray<Signer>;
};

/** One PDF, from the day it's uploaded. A plain upload has no signing, and empty days. */
export type EstateFile = FiledContract & {
  broker?: string;
  hasAiDescription?: boolean;
  filingPattern?: string;
  example?: string | null;
  /** The ones the AI isn't sure of. */
  unsureCategories: ReadonlyArray<string>;
  /** The AI has read it, so having no category means that none fit. */
  areCategoriesChecked: boolean;
  /** Which sample PDF is drawn for it. */
  sample: string;
  /** Where the photo it is can be loaded from, in place of a PDF. */
  photo?: string;
  addedOn: string;
  addedBy: string;
  /** What has happened to it, the latest last. */
  activity: ReadonlyArray<FileEvent>;
  signing: Signing | null;
  /** It needs a password, so nothing can draw its first page. */
  isLocked?: boolean;
  /** The day its tender closes, for a vendor's bid that nobody can open yet. */
  opensOn?: string;
  /** Its details don't load the first time it's opened on home. */
  failsAtFirst?: boolean;
  /** The day it went to the trash, or empty. */
  deletedOn: string;
};

export type FileEvent = {
  kind: "uploaded" | "compressed" | "categorized";
  text: string;
  on: string;
};

export type MainAction = "request" | "continue" | "sign" | "resend";

const isWaitingForYou = ({ signing }: Pick<EstateFile, "signing">) =>
  signing?.status === "sent" &&
  signing.signers.some(({ isYou, state }) => isYou === true && state === "asked");

/** What the status column says, or null for a plain upload. */
export const getFileStatus = (file: EstateFile): { label: string; tone: BadgeTone } | null => {
  const { signing, signedOn } = file;

  switch (signing?.status) {
    case "draft":
      return { label: "Draft", tone: "neutral" };
    case "sent": {
      const signed = signing.signers.filter(({ state }) => state === "signed").length;

      return isWaitingForYou(file)
        ? { label: "To sign", tone: "warning" }
        : { label: `${signed} of ${signing.signers.length} signed`, tone: "info" };
    }
    case "refused":
      return { label: "Rejected", tone: "danger" };
    case "cancelled":
      return { label: "Cancelled", tone: "neutral" };
    default:
      return signedOn === "" ? null : { label: "Signed", tone: "positive" };
  }
};

export type FileOrder = "newest" | "oldest" | "name";

export const FILE_ORDERS: ReadonlyArray<{ value: FileOrder; label: string }> = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "name", label: "Name" },
];

export const sortFiles = (files: ReadonlyArray<EstateFile>, order: FileOrder) =>
  files.toSorted((a, b) => {
    if (order === "name") {
      return a.name.localeCompare(b.name);
    }

    return order === "newest"
      ? b.addedOn.localeCompare(a.addedOn)
      : a.addedOn.localeCompare(b.addedOn);
  });

/** The one thing to do next with a file's signatures, for the admin. Null once it's signed. */
export const getMainAction = (file: EstateFile): MainAction | null => {
  if (file.photo !== undefined || file.opensOn !== undefined) {
    return null;
  }

  switch (file.signing?.status) {
    case "draft":
      return "continue";
    case "sent":
      return isWaitingForYou(file) ? "sign" : "resend";
    case "signed":
      return null;
    default:
      return "request";
  }
};

/** Every word typed is somewhere in what the app shows about the file, or in its PDF. */
export const matchesFile = (file: EstateFile, pdfText: string, words: string) => {
  const days = [file.addedOn, file.signedOn].filter((day) => day !== "");

  const text = [
    file.name,
    file.description,
    file.vendor ?? "",
    ...file.categories,
    file.addedBy,
    getFileStatus(file)?.label ?? "",
    ...(file.signing?.signers.map(({ name }) => name) ?? []),
    ...days,
    ...days.map(formatDay),
    pdfText,
  ]
    .join(" ")
    .toLowerCase();

  return words
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
};

/** Your signature, which passes the turn to whoever is next. The last one makes it a signed contract. */
export const signAsYou = (signing: Signing): Pick<EstateFile, "signing" | "signedOn"> => {
  const next = signing.signers.findIndex(({ state }) => state === "later");

  const signers = signing.signers.map((signer, index): Signer => {
    if (signer.isYou) {
      return { ...signer, state: "signed", on: TODAY };
    }

    return index === next ? { ...signer, state: "asked" } : signer;
  });

  const isComplete = signers.every(({ state }) => state === "signed");

  return {
    signing: {
      ...signing,
      signers,
      status: isComplete ? "signed" : "sent",
    },
    signedOn: isComplete ? TODAY : "",
  };
};

const AGENT = "Namey McFakerson";

const YOU: Signer = {
  name: "You",
  email: "you@example.com",
  state: "asked",
  on: "",
  isYou: true,
};

const COUNCIL: Signer = {
  name: "Testy Placeholder",
  email: "testy@example.com",
  state: "later",
  on: "",
};

const makeVendor = (name: string, email: string): Signer => ({
  name,
  email,
  state: "asked",
  on: "",
});

export const makeUpload = (id: string, name: string, sample = "scan"): EstateFile => ({
  id,
  name,
  sample,
  description: "",
  vendor: null,
  categories: [],
  unsureCategories: [],
  areCategoriesChecked: true,
  signedOn: "",
  files: ["PDF"],
  addedOn: TODAY,
  addedBy: "You",
  activity: [{ kind: "uploaded", text: "You uploaded it", on: TODAY }],
  signing: null,
  deletedOn: "",
});

const SIGNED_FILES = FILED_CONTRACTS.map((contract): EstateFile => ({
  ...contract,
  unsureCategories: [],
  areCategoriesChecked: true,
  sample: contract.id,
  files: ["PDF"],
  addedOn: contract.signedOn,
  addedBy: AGENT,
  activity: [],
  deletedOn: "",
  signing: {
    status: "signed",
    signers: [
      {
        ...makeVendor(contract.vendor ?? "Two companies", "vendor@example.com"),
        state: "signed",
        on: contract.signedOn,
      },
      {
        ...COUNCIL,
        state: "signed",
        on: contract.signedOn,
      },
    ],
  },
}));

const FILES: ReadonlyArray<EstateFile> = [
  {
    ...makeUpload("bid", "Uppity Example Lifts - Lift modernisation", "lifts"),
    vendor: "Uppity Example Lifts",
    areCategoriesChecked: false,
    addedOn: "2027-01-09",
    addedBy: "Uppity Example Lifts",
    opensOn: "2027-01-09",
  },
  {
    ...makeUpload("pool", "Pool maintenance contract", "scan"),
    description: "Weekly cleaning of the pool and a monthly check of the pumps.",
    vendor: "Splash Sample Services",
    categories: [],
    addedOn: "2026-12-22",
    addedBy: AGENT,
    signing: {
      status: "sent",
      signers: [
        {
          ...makeVendor("Splashy Sampleton", "splashy@example.com"),
          state: "signed",
          on: "2026-12-22",
        },
        YOU,
        COUNCIL,
      ],
    },
  },
  {
    ...makeUpload("cctv", "Camera upgrade, Block A", "guards"),
    vendor: "Watchful Placeholder Security",
    categories: ["Security"],
    addedOn: "2026-12-20",
    addedBy: AGENT,
    signing: {
      status: "sent",
      signers: [
        {
          ...makeVendor("Watchy Demoson", "watchy@example.com"),
          state: "signed",
          on: "2026-12-21",
        },
        YOU,
      ],
    },
  },
  {
    ...makeUpload("water", "Water tank cleaning", "cleaning-old"),
    vendor: "Dusty Sample Cleaners",
    categories: ["Cleaning"],
    addedOn: "2026-12-21",
    addedBy: AGENT,
    signing: {
      status: "sent",
      isByLinks: true,
      signers: [
        makeVendor("Dusty Fakename", "dusty@example.com"),
        {
          ...YOU,
          state: "later",
        },
      ],
      earlier: [
        {
          status: "refused",
          startedOn: "2026-12-15",
          startedBy: AGENT,
          signers: [
            {
              ...makeVendor("Dusty Fakename", "dusty@example.com"),
              state: "refused",
              on: "2026-12-17",
            },
          ],
        },
      ],
    },
  },
  {
    ...makeUpload("gate", "Gate repair", "lifts"),
    addedOn: "2026-12-23",
    signing: {
      status: "draft",
      signers: [],
    },
  },
  {
    ...makeUpload("policy", "Public liability schedule 2027"),
    categories: ["Insurance"],
    vendor: "Example Insurance Pte Ltd",
    broker: "Example Risk Advisors Pte Ltd",
    hasAiDescription: true,
    description: "Public liability cover for 2027, including the insurer and broker.",
    filingPattern:
      "Public liability insurance schedule showing an insurer, broker and coverage period",
    addedBy: AGENT,
  },
  {
    ...makeUpload("lift-report", "Lift inspection report", "lifts"),
    categories: ["Lifts"],
    addedBy: AGENT,
    failsAtFirst: true,
  },
  {
    ...makeUpload("minutes", "Council minutes, November", "agent"),
    description: "Minutes of the council meeting on 26 November.",
    addedOn: "2026-12-01",
    addedBy: COUNCIL.name,
  },
  {
    ...makeUpload("statement", "Bank statement, November", "agent"),
    addedOn: "2026-12-04",
    addedBy: AGENT,
    isLocked: true,
  },
  {
    ...makeUpload("quote", "Quotation, lobby lights", "fire"),
    vendor: "Extinguish Example Engineering",
    unsureCategories: ["Plumbing and electrical"],
    addedOn: "2026-12-18",
    addedBy: AGENT,
  },
  {
    ...makeUpload("paint", "Repainting, Blocks A and B", "roof"),
    vendor: "Drippy Demo Painters",
    categories: ["Building repairs"],
    addedOn: "2026-12-11",
    addedBy: AGENT,
    signing: {
      status: "refused",
      signers: [
        {
          ...makeVendor("Drippy Mockman", "drippy@example.com"),
          state: "refused",
          on: "2026-12-14",
        },
        COUNCIL,
      ],
      reason: "The price leaves out Block B’s stairwells.",
    },
  },
  {
    ...makeUpload("pumps", "Pump servicing 2027", "lifts"),
    vendor: "Leaky Sample Pumps",
    categories: ["Building repairs"],
    addedOn: "2026-12-09",
    addedBy: AGENT,
    signing: {
      status: "sent",
      signers: [
        {
          name: "Former Placeholder",
          email: "former@example.com",
          state: "left",
          on: "",
        },
      ],
    },
  },
  ...SIGNED_FILES,
  {
    ...makeUpload("housekeeping-prices", "Housekeeping price schedule 2027", "housekeeping"),
    vendor: "Spotless Example Cleaning",
    categories: ["Cleaning"],
    addedOn: "2026-12-23",
    addedBy: AGENT,
    signedOn: "2026-12-23",
    signing: {
      status: "signed",
      signers: SIGNED_FILES.find(({ id }) => id === "housekeeping")?.signing?.signers ?? [],
    },
  },
];

const describeCategories = ({ categories, unsureCategories }: EstateFile) => {
  if (categories.length > 0) {
    return `Added tags: ${categories.join(", ")}`;
  }

  return unsureCategories.length > 0
    ? "The AI wasn’t sure of its tag"
    : "The AI found no matching tags";
};

const makeActivity = (file: EstateFile): Array<FileEvent> => [
  { kind: "uploaded", text: `${file.addedBy} uploaded it`, on: file.addedOn },
  ...(file.id === "pool"
    ? [
        {
          kind: "compressed" as const,
          text: "Made smaller to upload, from 61.4 MB to 22 MB",
          on: file.addedOn,
        },
      ]
    : []),
  { kind: "categorized", text: describeCategories(file), on: file.addedOn },
];

export const ESTATE_FILES: ReadonlyArray<EstateFile> = FILES.map((file) => ({
  ...file,
  activity: file.opensOn === undefined ? makeActivity(file) : [],
}));
