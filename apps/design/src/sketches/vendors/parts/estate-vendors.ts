import type { BadgeTone } from "@graffiti/shared/badgeTone.ts";
import type {
  Vendor,
  VendorContact,
  VendorHistoryEntry,
  VendorHistoryKind,
  VendorProject,
} from "@graffiti/shared/vendors/vendor.ts";

import { ESTATE_CATEGORIES } from "../../files/parts/estate-categories";

const HREFS: Record<VendorHistoryKind, string> = {
  contract: "/tools/files",
  document: "/tools/files",
  tender: "/tools/tenders",
  issue: "/tools/issues",
  project: "/tools/issues",
  equipment: "/tools/equipment",
};

type Status = { label: string; tone: BadgeTone; isOpen?: boolean };

const SIGNED: Status = { label: "Signed", tone: "positive" };
const PENDING: Status = { label: "Pending", tone: "info", isOpen: true };
const BID: Status = { label: "Bid", tone: "positive" };
const DECLINED: Status = { label: "Declined", tone: "danger" };
const NO_BID: Status = { label: "No bid", tone: "neutral" };
const TO_DO: Status = { label: "To do", tone: "neutral", isOpen: true };
const DOING: Status = { label: "In progress", tone: "info", isOpen: true };
const DONE: Status = { label: "Done", tone: "positive" };

const happened = (
  kind: VendorHistoryKind,
  day: string,
  title: string,
  status: Status | null = null,
): VendorHistoryEntry => ({
  id: `${day} ${title}`,
  kind,
  title,
  day,
  href: HREFS[kind],
  status: status && { label: status.label, tone: status.tone },
  isOpen: status?.isOpen ?? false,
});

const reach = (name: string, role: string, email: string, phone: string): VendorContact => ({
  id: email,
  name,
  role,
  email,
  phone,
});

type Made = Pick<Vendor, "id" | "name"> &
  Partial<Omit<Vendor, "categories">> & { categoryIds: ReadonlyArray<string> };

const make = ({ categoryIds, ...vendor }: Made): Vendor => ({
  uen: null,
  logoImageId: null,
  aliases: [],
  archivedOn: null,
  contacts: [],
  history: [],
  bidUen: null,
  canDelete: false,
  access: { people: [], invites: [], pastIssues: [] },
  ...vendor,
  categories: ESTATE_CATEGORIES.filter(({ id }) => categoryIds.includes(id)).map(
    ({ id, name }) => ({ id, name }),
  ),
});

/** The vendor its page's sketches open. */
export const LIFTS_ID = "up-and-down";

/** The ones it's on. */
export const LIFTS_PROJECTS: ReadonlyArray<VendorProject> = [
  { id: "lobby", name: "Lift lobby repainting", isClosed: false, issueCount: 6 },
  { id: "interiors", name: "New lift interiors", isClosed: true, issueCount: 3 },
];

export const OTHER_PROJECTS: ReadonlyArray<VendorProject> = [
  { id: "roof", name: "Roof repairs", isClosed: false, issueCount: 4 },
  { id: "gate", name: "New side gate", isClosed: false, issueCount: 0 },
  { id: "carpark", name: "Car park resurfacing", isClosed: false, issueCount: 7 },
  { id: "pumps", name: "Water pump replacement", isClosed: false, issueCount: 5 },
  { id: "playground", name: "Playground upgrade", isClosed: false, issueCount: 9 },
  { id: "lights", name: "Corridor lights to LED", isClosed: false, issueCount: 12 },
  { id: "pool", name: "Pool retiling", isClosed: false, issueCount: 3 },
  { id: "cctv", name: "CCTV renewal", isClosed: false, issueCount: 8 },
  { id: "facade", name: "Facade inspection 2027", isClosed: false, issueCount: 2 },
  { id: "drains", name: "Drain clearing, blocks A to D", isClosed: false, issueCount: 6 },
  { id: "gym", name: "Gym refit", isClosed: false, issueCount: 1 },
  { id: "garden", name: "Rooftop garden", isClosed: false, issueCount: 0 },
];

/** From A to Z, with what each did from the latest. */
export const ESTATE_VENDORS: ReadonlyArray<Vendor> = [
  make({
    id: "drip",
    name: "Drip Example Pumps",
    uen: "200000001D",
    categoryIds: ["building-repairs"],
    contacts: [reach("Pumpy Placeholder", "Service desk", "pumpy@drip.example", "+65 5550 0141")],
    history: [
      happened("issue", "2026-12-02", "Water pump 2 is noisy", DOING),
      happened("tender", "2026-06-10", "Water pump servicing", BID),
      happened("equipment", "2025-08-01", "Water pumps"),
      happened("contract", "2025-07-28", "Water pump servicing contract", SIGNED),
    ],
  }),
  make({
    id: "extinguish",
    name: "Extinguish Example Engineering",
    uen: "200000002E",
    categoryIds: ["fire-safety"],
    contacts: [reach("Ashley Example", "Inspector", "ashley@extinguish.example", "+65 5550 0152")],
    history: [
      happened("document", "2026-11-04", "Fire alarm inspection report"),
      happened("issue", "2026-10-20", "Extinguisher missing on level 5", DONE),
      happened("contract", "2026-01-12", "Fire safety maintenance contract", SIGNED),
      happened("equipment", "2025-08-01", "Fire extinguishers"),
      happened("equipment", "2025-08-01", "Fire alarm panel"),
    ],
  }),
  make({
    id: "gatekeep",
    name: "Gatekeep Sample Systems",
    categoryIds: ["security"],
    contacts: [reach("Barry Placeholder", "Technician", "barry@gatekeep.example", "+65 5550 0163")],
    history: [
      happened("issue", "2026-12-18", "Car park barrier won’t rise", TO_DO),
      happened("issue", "2026-12-15", "Card reader at the side gate", DOING),
      happened("equipment", "2025-08-01", "Car park barrier"),
    ],
  }),
  make({
    id: "leafy",
    name: "Leafy Sample Gardens",
    uen: "200000004G",
    categoryIds: ["landscaping", "pest-control"],
    contacts: [reach("Fern Fakename", "Account manager", "fern@leafy.example", "+65 5550 0174")],
    history: [
      happened("contract", "2026-12-08", "Landscaping contract 2027", PENDING),
      happened("tender", "2026-11-14", "Landscaping 2027", BID),
      happened("document", "2026-09-30", "Tree pruning quotation"),
    ],
  }),
  make({
    id: "splash",
    name: "Splash Sample Services",
    categoryIds: ["cleaning"],
    contacts: [reach("Marina Madeup", "Supervisor", "marina@splash.example", "+65 5550 0185")],
    history: [
      happened("document", "2026-12-01", "Pool water report, November"),
      happened("contract", "2026-03-02", "Pool cleaning contract", SIGNED),
    ],
  }),
  make({
    id: "spotless",
    name: "Spotless Placeholder Cleaners",
    uen: "200000006S",
    categoryIds: ["cleaning"],
    contacts: [reach("Dusty Example", "Sales", "dusty@spotless.example", "")],
    history: [happened("tender", "2026-08-19", "Cleaning 2027", DECLINED)],
  }),
  make({
    id: LIFTS_ID,
    name: "Up and Down Lifts Example",
    uen: "200000007U",
    aliases: ["Upward Lifts Example"],
    access: {
      people: [{ id: "namey", name: "Namey McFakerson", email: "namey@updown.example" }],
      invites: [],
      pastIssues: [],
    },
    categoryIds: ["lifts"],
    contacts: [
      reach("Namey McFakerson", "Account manager", "namey@updown.example", "+65 5550 0101"),
      reach("Testy Placeholder", "24-hour breakdowns", "help@updown.example", "+65 5550 0199"),
    ],
    history: [
      happened("issue", "2026-12-19", "Lift 2 stops between floors", DOING),
      happened("contract", "2026-12-10", "Lift maintenance contract 2027", PENDING),
      happened("tender", "2026-11-20", "Lift maintenance 2027", BID),
      happened("issue", "2026-10-06", "Lift 1 door closes too fast", DONE),
      happened("document", "2026-09-15", "Lift inspection certificate 2026"),
      happened("issue", "2026-07-22", "Lift 3 light is out", DONE),
      happened("tender", "2026-04-03", "New lift interiors", NO_BID),
      happened("equipment", "2025-08-01", "Lifts"),
      happened("contract", "2025-01-15", "Lift maintenance contract 2025", SIGNED),
      happened("document", "2024-11-02", "Quotation for lift 2 cables"),
      happened("contract", "2024-01-10", "Lift maintenance contract 2024", SIGNED),
    ],
  }),
  make({
    id: "up-and-down-twice",
    name: "Up & Down Lifts Example Pte Ltd",
    categoryIds: [],
    contacts: [reach("", "", "namey@updown.example", "")],
    history: [happened("tender", "2026-04-03", "Lift 3 cables", BID)],
  }),
];

export const findVendor = (id: string) => {
  const vendor = ESTATE_VENDORS.find((each) => each.id === id);

  if (!vendor) {
    throw new Error(`No made-up vendor has the id ${id}`);
  }

  return vendor;
};

export const VENDOR_HREF = "/tools/vendors/page";
