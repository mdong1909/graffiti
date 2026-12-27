import { groupBy } from "remeda";

import type { BadgeTone } from "../badgeTone.ts";

export type VendorContact = {
  id: string;
  name: string;
  role: string;
  email: string;
  phone: string;
};

export type VendorHistoryKind = "contract" | "tender" | "issue" | "equipment" | "document";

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

/** A company the estate has dealt with, or asked to bid. */
export type Vendor = {
  id: string;
  name: string;
  /** Null when it isn't known. */
  uen: string | null;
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
};

export const countHistory = (vendor: Pick<Vendor, "history">) => {
  const groups = groupBy(vendor.history, ({ kind }) => kind);

  return (["contract", "tender", "issue", "equipment", "document"] as const).flatMap((kind) => {
    const count = groups[kind]?.length ?? 0;

    return count > 0 ? [{ kind, count, label: formatHistoryCount(kind, count) }] : [];
  });
};

const formatHistoryCount = (kind: VendorHistoryKind, count: number) => {
  if (kind === "equipment") {
    return `${count} ${count === 1 ? "piece" : "pieces"} of equipment`;
  }

  return `${count} ${kind}${count === 1 ? "" : "s"}`;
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
