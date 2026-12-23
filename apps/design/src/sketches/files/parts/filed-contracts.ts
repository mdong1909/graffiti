import { formatDate } from "@graffiti/shared/utils/format-date.ts";

/** An area or vendor the app thinks is new, waiting for an agent's yes. */
type Suggestion = {
  field: "area" | "vendor";
  name: string;
};

export type FiledContract = {
  id: string;
  name: string;
  description: string;
  vendor: string | null;
  area: string;
  signedOn: string;
  /** Days as `YYYY-MM-DD`, or empty when the contract doesn't say. */
  startsOn: string;
  endsOn: string;
  /** Who checked the dates, or null while they are only what the app read. */
  confirmedBy: string | null;
  endedBy: string | null;
  /** Why someone should look at it, and which part an answer has to settle. */
  toCheck: { about: "dates" | "vendor" | "area"; reason: string } | null;
  suggestion?: Suggestion;
  /** What its PDFs are called, in order. */
  files: ReadonlyArray<string>;
};

export type ContractStatus = "ongoing" | "ended";

// The day the sketches are drawn at, as in `estate/events.ts`.
export const TODAY = "2026-12-23";

export const CONTRACT_STATUSES = {
  ongoing: { label: "Ongoing", tone: "positive" },
  ended: { label: "Ended", tone: "neutral" },
} as const satisfies Record<ContractStatus, { label: string; tone: "positive" | "neutral" }>;

export const AREAS = [
  "Cleaning",
  "Security",
  "Lifts",
  "Landscaping",
  "Pest control",
  "Plumbing and electrical",
  "Fire safety",
  "Building repairs",
  "Insurance",
  "Managing agent",
  "Other",
];

/** A day has no time zone, so it reads the same wherever it's opened. */
export const formatDay = (day: string) =>
  formatDate(new Date(day), { dateStyle: "medium", timeZone: "UTC" });

/** Ongoing through its last day, and with no last day until someone marks it ended. */
export const getContractStatus = (
  { endsOn, endedBy }: Pick<FiledContract, "endsOn" | "endedBy">,
  today: string,
): ContractStatus => (endedBy !== null || (endsOn !== "" && endsOn < today) ? "ended" : "ongoing");

/** Where one of a contract's sample PDFs is, in this app's `public` folder. */
export const getPdfPath = ({ id }: Pick<FiledContract, "id">, index = 0) =>
  `/samples/files/${id}-${index + 1}.pdf`;

const AGENT = "Namey McFakerson";

export const FILED_CONTRACTS: ReadonlyArray<FiledContract> = [
  {
    id: "housekeeping",
    name: "Housekeeping contract 2027",
    description: "Daily cleaning of lobbies, corridors and the bin centre, with six cleaners.",
    vendor: "Spotless Example Cleaning",
    area: "Cleaning",
    signedOn: "2026-12-23",
    startsOn: "2027-01-01",
    endsOn: "2027-12-31",
    confirmedBy: null,
    endedBy: null,
    toCheck: null,
    files: ["Contract", "Price schedule"],
  },
  {
    id: "scan",
    name: "Scan_0042.pdf",
    description: "Servicing of the pool pumps and the gym equipment every two months.",
    vendor: "Splash Sample Services",
    area: "Other",
    signedOn: "2026-12-21",
    startsOn: "2026-12-15",
    endsOn: "2027-12-14",
    confirmedBy: null,
    endedBy: null,
    toCheck: { about: "area", reason: "No area fits it well" },
    suggestion: { field: "area", name: "Pool and gym" },
    files: ["Contract"],
  },
  {
    id: "pest",
    name: "Pest control contract",
    description: "Monthly treatment for mosquitoes, termites and rodents.",
    vendor: "Bugs Begone Example",
    area: "Pest control",
    signedOn: "2026-12-21",
    startsOn: "2027-01-01",
    endsOn: "",
    confirmedBy: null,
    endedBy: null,
    toCheck: { about: "dates", reason: "No end date was found" },
    files: ["Contract"],
  },
  {
    id: "roof",
    name: "Roof waterproofing, Block C",
    description: "Repair of the leaking roof over the top floor of Block C, with a warranty.",
    vendor: null,
    area: "Building repairs",
    signedOn: "2026-12-10",
    startsOn: "2026-12-14",
    endsOn: "2027-02-26",
    confirmedBy: AGENT,
    endedBy: null,
    toCheck: { about: "vendor", reason: "Two companies signed it, so the vendor isn’t clear" },
    files: ["Contract", "Scope of works", "Warranty"],
  },
  {
    id: "lifts",
    name: "Lift maintenance contract",
    description: "Monthly servicing of all eight lifts, with a two-hour call-out.",
    vendor: "Up and Down Lifts Example",
    area: "Lifts",
    signedOn: "2025-01-06",
    startsOn: "2025-01-10",
    endsOn: "2027-01-09",
    confirmedBy: AGENT,
    endedBy: null,
    toCheck: null,
    files: ["Contract"],
  },
  {
    id: "guards",
    name: "Guardhouse services 2026",
    description: "Two guards by day and two by night, with patrols every three hours.",
    vendor: "Watchful Placeholder Security",
    area: "Security",
    signedOn: "2026-03-20",
    startsOn: "2026-04-01",
    endsOn: "2027-03-31",
    confirmedBy: AGENT,
    endedBy: null,
    toCheck: null,
    files: ["Contract"],
  },
  {
    id: "fire",
    name: "Fire alarm testing",
    description: "Yearly test of the alarms, hose reels and dry risers, with the certificate.",
    vendor: "Extinguish Example Engineering",
    area: "Fire safety",
    signedOn: "2026-05-28",
    startsOn: "2026-06-01",
    endsOn: "2027-05-31",
    confirmedBy: AGENT,
    endedBy: null,
    toCheck: null,
    files: ["Contract"],
  },
  {
    id: "agent",
    name: "Managing agent appointment",
    description: "Appointment of the managing agent, until either side gives notice.",
    vendor: "Example Estate Management",
    area: "Managing agent",
    signedOn: "2025-08-30",
    startsOn: "2025-09-01",
    endsOn: "",
    confirmedBy: AGENT,
    endedBy: null,
    toCheck: null,
    files: ["Contract"],
  },
  {
    id: "garden",
    name: "Landscaping contract 2025",
    description: "Weekly grass cutting, pruning and replanting along the main drive.",
    vendor: "Leafy Lorem Gardens",
    area: "Landscaping",
    signedOn: "2025-10-22",
    startsOn: "2025-11-01",
    endsOn: "2026-10-31",
    confirmedBy: AGENT,
    endedBy: null,
    toCheck: null,
    files: ["Contract"],
  },
  {
    id: "cleaning-old",
    name: "Housekeeping contract 2026",
    description: "Daily cleaning of lobbies and corridors. Ended early after complaints.",
    vendor: "Dusty Sample Cleaners",
    area: "Cleaning",
    signedOn: "2025-12-18",
    startsOn: "2026-01-01",
    endsOn: "2026-12-31",
    confirmedBy: AGENT,
    endedBy: AGENT,
    toCheck: null,
    files: ["Contract"],
  },
];
