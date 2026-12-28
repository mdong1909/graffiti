import { formatDate } from "@graffiti/shared/utils/format-date.ts";

export type FiledContract = {
  id: string;
  name: string;
  description: string;
  vendor: string | null;
  categories: ReadonlyArray<string>;
  /** As `YYYY-MM-DD`. */
  signedOn: string;
  /** What its PDFs are called, in order. */
  files: ReadonlyArray<string>;
};

// The day the sketches are drawn at.
export const TODAY = "2026-12-23";

/** A day has no time zone, so it reads the same wherever it's opened. */
export const formatDay = (day: string) =>
  formatDate(new Date(day), { dateStyle: "medium", timeZone: "UTC" });

/** Where one of a contract's sample PDFs is, in this app's `public` folder. */
export const getPdfPath = ({ id }: Pick<FiledContract, "id">, index = 0) =>
  `/samples/files/${id}-${index + 1}.pdf`;

export const FILED_CONTRACTS: ReadonlyArray<FiledContract> = [
  {
    id: "housekeeping",
    name: "Housekeeping contract 2027",
    description: "Daily cleaning of lobbies, corridors and the bin centre, with six cleaners.",
    vendor: "Spotless Example Cleaning",
    categories: ["Cleaning"],
    signedOn: "2026-12-23",
    files: ["Contract", "Price schedule"],
  },
  {
    id: "scan",
    name: "Scan_0042.pdf",
    description: "Servicing of the pool pumps and the gym equipment every two months.",
    vendor: "Splash Sample Services",
    categories: [],
    signedOn: "2026-12-21",
    files: ["Contract"],
  },
  {
    id: "pest",
    name: "Pest control contract",
    description: "Monthly treatment for mosquitoes, termites and rodents.",
    vendor: "Bugs Begone Example",
    categories: ["Pest control"],
    signedOn: "2026-12-21",
    files: ["Contract"],
  },
  {
    id: "roof",
    name: "Roof waterproofing, Block C",
    description: "Repair of the leaking roof over the top floor of Block C, with a warranty.",
    vendor: null,
    categories: ["Building repairs"],
    signedOn: "2026-12-10",
    files: ["Contract", "Scope of works", "Warranty"],
  },
  {
    id: "lifts",
    name: "Lift maintenance contract",
    description: "Monthly servicing of all eight lifts, with a two-hour call-out.",
    vendor: "Up and Down Lifts Example",
    categories: ["Lifts"],
    signedOn: "2025-01-06",
    files: ["Contract"],
  },
  {
    id: "guards",
    name: "Guardhouse services 2026",
    description: "Two guards by day and two by night, with patrols every three hours.",
    vendor: "Watchful Placeholder Security",
    categories: ["Security"],
    signedOn: "2026-03-20",
    files: ["Contract"],
  },
  {
    id: "fire",
    name: "Fire alarm testing",
    description: "Yearly test of the alarms, hose reels and dry risers, with the certificate.",
    vendor: "Extinguish Example Engineering",
    categories: ["Fire safety"],
    signedOn: "2026-05-28",
    files: ["Contract"],
  },
  {
    id: "agent",
    name: "Managing agent appointment",
    description: "Appointment of the managing agent, until either side gives notice.",
    vendor: "Example Estate Management",
    categories: ["Finance", "Managing agent", "Meeting"],
    signedOn: "2025-08-30",
    files: ["Contract"],
  },
  {
    id: "garden",
    name: "Landscaping contract 2025",
    description: "Weekly grass cutting, pruning and replanting along the main drive.",
    vendor: "Leafy Lorem Gardens",
    categories: ["Landscaping"],
    signedOn: "2025-10-22",
    files: ["Contract"],
  },
  {
    id: "cleaning-old",
    name: "Housekeeping contract 2026",
    description: "Daily cleaning of lobbies and corridors. Ended early after complaints.",
    vendor: "Dusty Sample Cleaners",
    categories: ["Cleaning"],
    signedOn: "2025-12-18",
    files: ["Contract"],
  },
];
