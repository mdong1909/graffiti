import type { BadgeTone } from "../badgeTone.ts";

export type VendorContact = {
  id: string;
  name: string;
  role: string;
  email: string;
  phone: string;
};

export type VendorHistoryKind =
  | "contract"
  | "tender"
  | "issue"
  | "project"
  | "equipment"
  | "document";

/** One thing a vendor was part of. */
export type VendorHistoryEntry = {
  id: string;
  kind: VendorHistoryKind;
  title: string;
  /** When it started, as `YYYY-MM-DD`. */
  day: string;
  href: string;
  status: { label: string; tone: BadgeTone } | null;
  /** Someone still has something to do about it. */
  isOpen: boolean;
};

/** Who can use the app for a vendor, and what they could see before. */
export type VendorAccess = {
  /** `id` is their membership's. */
  people: Array<{ id: string; name: string; email: string }>;
  /** Not taken up yet. An expired one can be sent again. */
  invites: Array<{ id: string; email: string; isExpired: boolean }>;
  /** Issues that aren't shared with it any more, the newest first. */
  pastIssues: Array<{
    id: string;
    number: number;
    title: string;
    /** Written since they last saw it. */
    newCommentCount: number;
  }>;
};

/** A project a vendor is on, or could be. */
export type VendorProject = {
  id: string;
  name: string;
  isClosed: boolean;
  /** Finished ones too. */
  issueCount: number;
};

/** A company the estate has dealt with, or asked to bid. */
export type Vendor = {
  id: string;
  name: string;
  /** Null when it isn't known. */
  uen: string | null;
  /** Null when it has none, so its initials are drawn. */
  logoImageId: string | null;
  /** What it was called before it was renamed, and vendors merged into it. */
  aliases: Array<string>;
  archivedOn: string | null;
  categories: Array<{ id: string; name: string }>;
  contacts: Array<VendorContact>;
  /** The latest first. */
  history: Array<VendorHistoryEntry>;
  /** What it gave as its UEN with its last bid that is open, and ACRA's name for that one. */
  bidUen: { uen: string; acraName: string | null } | null;
  /** Nothing links to it, not even a file in the trash. */
  canDelete: boolean;
  /** Null for a viewer who doesn't manage people. */
  access: VendorAccess | null;
};

/** Whether anyone can use the app for it, or is invited to. */
export const hasVendorAccess = ({ access }: Pick<Vendor, "access">) =>
  access !== null && access.people.length + access.invites.length > 0;

/** The contacts who can be invited: with an email, and without access or an invite that still works. */
export const findInvitableContacts = ({
  contacts,
  access,
}: {
  contacts: ReadonlyArray<VendorContact>;
  access: Pick<VendorAccess, "people" | "invites">;
}) => {
  const known = new Set(
    [...access.people, ...access.invites.filter(({ isExpired }) => !isExpired)].map(({ email }) =>
      email.toLowerCase(),
    ),
  );

  return contacts.filter(({ email }) => email !== "" && !known.has(email.toLowerCase()));
};

/** What a vendor does and how much is open with it, in a line for lists: "Lifts · 2 open". Empty when neither is known. */
export const summarizeVendor = ({
  categories,
  history,
}: Pick<Vendor, "categories" | "history">) => {
  // A project only holds issues, which are counted themselves.
  const openCount = history.filter(({ kind, isOpen }) => isOpen && kind !== "project").length;

  return [categories.map(({ name }) => name).join(", "), openCount > 0 ? `${openCount} open` : ""]
    .filter(Boolean)
    .join(" · ");
};

/** Whether every one of `words` is in one of its names, its UEN, a category or a contact. */
export const matchesVendor = (
  vendor: Pick<Vendor, "name" | "uen" | "aliases" | "categories" | "contacts">,
  words: ReadonlyArray<string>,
) => {
  const text = [
    vendor.name,
    vendor.uen,
    ...vendor.aliases,
    ...vendor.categories.map(({ name }) => name),
    ...vendor.contacts.flatMap(({ name, email, phone }) => [name, email, phone]),
  ]
    .join("\n")
    .toLowerCase();

  return words.every((word) => text.includes(word.toLowerCase()));
};

export type VendorOrder = "name" | "latest";

export const VENDOR_ORDERS: ReadonlyArray<{ value: VendorOrder; label: string }> = [
  { value: "name", label: "A to Z" },
  { value: "latest", label: "Latest activity" },
];

/** `vendors` come from A to Z, and stay so within a day. Ones that nothing happened with come last. */
export const sortVendors = <Listed extends Pick<Vendor, "history">>(
  vendors: ReadonlyArray<Listed>,
  order: VendorOrder,
): ReadonlyArray<Listed> =>
  order === "name"
    ? vendors
    : vendors.toSorted((one, other) => getLatestDay(other).localeCompare(getLatestDay(one)));

const getLatestDay = ({ history }: Pick<Vendor, "history">) => history[0]?.day ?? "";

type Comparable = Pick<Vendor, "id" | "name" | "uen" | "aliases" | "contacts" | "bidUen">;

/** The others that may be the same company as `vendor`. Never one known by a different UEN. */
export const findSameVendors = <Other extends Comparable>(
  vendor: Comparable,
  others: ReadonlyArray<Other>,
) => {
  const names = getPlainNames(vendor);
  const emails = getEmails(vendor);
  const uen = getLikelyUen(vendor);

  return others.filter(
    (other) =>
      other.id !== vendor.id &&
      !haveDifferentUens(vendor, other) &&
      ((uen !== null && uen === getLikelyUen(other)) ||
        getPlainNames(other).some((name) => names.includes(name)) ||
        getEmails(other).some((email) => emails.includes(email))),
  );
};

export const haveDifferentUens = (one: Pick<Vendor, "uen">, other: Pick<Vendor, "uen">) =>
  one.uen !== null && other.uen !== null && one.uen !== other.uen;

const getLikelyUen = ({ uen, bidUen }: Comparable) => uen ?? bidUen?.uen ?? null;

const getEmails = ({ contacts }: Comparable) =>
  contacts.flatMap(({ email }) => (email === "" ? [] : [email.toLowerCase()]));

const getPlainNames = ({ name, aliases }: Comparable) =>
  [name, ...aliases].flatMap((each) => toPlainName(each) || []);

/** A company's name without its punctuation and the words for what kind of company it is. */
export const toPlainName = (name: string) =>
  name
    .toLowerCase()
    .replaceAll("&", " and ")
    .replaceAll(/\(\s*(s|sg|singapore)\s*\)/g, " ")
    .replaceAll(/['’.]/g, "")
    .replaceAll(/[^\p{L}\p{N}]+/gu, " ")
    .split(" ")
    .filter((word) => word !== "" && !COMPANY_WORDS.has(word))
    .join(" ");

const COMPANY_WORDS = new Set([
  "pte",
  "ltd",
  "limited",
  "private",
  "pvt",
  "llp",
  "co",
  "company",
  "inc",
  "corp",
  "corporation",
]);
