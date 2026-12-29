import { describe, expect, it } from "vite-plus/test";

import {
  findSameVendors,
  matchesVendor,
  sortVendors,
  summarizeVendor,
  toPlainName,
} from "./vendor.ts";
import type { Vendor, VendorHistoryKind } from "./vendor.ts";

const makeVendor = (id: string, changes: Partial<Vendor> = {}): Vendor => ({
  id,
  name: id,
  uen: null,
  logoImageId: null,
  aliases: [],
  archivedOn: null,
  categories: [],
  contacts: [],
  history: [],
  bidUen: null,
  canDelete: false,
  access: null,
  ...changes,
});

const makeEntry = (kind: VendorHistoryKind, isOpen: boolean) => ({
  id: `${kind} ${isOpen}`,
  kind,
  title: "Lift 2 stops",
  day: "2026-12-19",
  href: "/issues",
  status: null,
  isOpen,
});

const makeContact = (email: string) => ({ id: email, name: "", role: "", email, phone: "" });

const findIds = (vendor: Vendor, others: ReadonlyArray<Vendor>) =>
  findSameVendors(vendor, others).map(({ id }) => id);

describe("summarizeVendor", () => {
  const lifts = [{ id: "lifts", name: "Lifts" }];
  const history = [
    makeEntry("issue", true),
    makeEntry("issue", false),
    makeEntry("contract", true),
    makeEntry("project", true),
  ];

  it.each([
    [{ categories: lifts, history }, "Lifts · 2 open"],
    [{ categories: [], history }, "2 open"],
    [{ categories: lifts, history: [] }, "Lifts"],
    [{ categories: [], history: [] }, ""],
  ])("says only what is known (%#)", (vendor, expected) => {
    expect(summarizeVendor(vendor)).toBe(expected);
  });
});

describe("toPlainName", () => {
  it.each([
    ["Runwell Pte. Ltd.", "runwell"],
    ["RUNWELL (S) PTE LTD", "runwell"],
    ["Lift & Shift Co.", "lift and shift"],
    ["McFakerson’s Lifts", "mcfakersons lifts"],
    ["Pte Ltd", ""],
  ])("reads %s as %s", (name, plain) => {
    expect(toPlainName(name)).toBe(plain);
  });
});

describe("findSameVendors", () => {
  it("finds one whose name differs only by what kind of company it is", () => {
    const runwell = makeVendor("a", { name: "Runwell" });

    expect(
      findIds(runwell, [
        runwell,
        makeVendor("b", { name: "Runwell Pte Ltd" }),
        makeVendor("c", { name: "Runwell Lifts" }),
      ]),
    ).toEqual(["b"]);
  });

  it("finds one by an earlier name, a contact's email or the UEN on its bid", () => {
    const vendor = makeVendor("a", {
      aliases: ["Old Name"],
      uen: "201912345K",
      contacts: [makeContact("Hello@runwell.test")],
    });

    expect(
      findIds(vendor, [
        makeVendor("name", { name: "Old Name Ltd" }),
        makeVendor("email", { contacts: [makeContact("hello@runwell.test")] }),
        makeVendor("bid", { bidUen: { uen: "201912345K", acraName: null } }),
        makeVendor("none", { contacts: [makeContact("")] }),
      ]),
    ).toEqual(["name", "email", "bid"]);
  });

  it("never finds one with a different UEN, whatever else matches", () => {
    expect(
      findIds(makeVendor("a", { name: "Runwell", uen: "201912345K" }), [
        makeVendor("b", { name: "Runwell", uen: "201912346K" }),
      ]),
    ).toEqual([]);
  });

  it("doesn't match two whose names are only company words", () => {
    expect(
      findIds(makeVendor("a", { name: "Pte Ltd" }), [makeVendor("b", { name: "Co." })]),
    ).toEqual([]);
  });
});

describe("sortVendors", () => {
  it("goes by the last thing each was part of, with the ones that had nothing last", () => {
    const happenedOn = (id: string, day: string) => ({
      ...makeVendor(id),
      history: [
        {
          id: day,
          kind: "contract" as const,
          title: "",
          day,
          href: "",
          status: null,
          isOpen: false,
        },
      ],
    });
    const vendors = [
      makeVendor("new"),
      happenedOn("old", "2025-03-01"),
      happenedOn("busy", "2026-12-01"),
    ];

    expect(sortVendors(vendors, "latest").map(({ id }) => id)).toEqual(["busy", "old", "new"]);
    expect(sortVendors(vendors, "name")).toEqual(vendors);
  });
});

describe("matchesVendor", () => {
  it("needs every word, in its names, categories or contacts", () => {
    const vendor = makeVendor("a", {
      name: "Runwell",
      aliases: ["Jogwell"],
      categories: [{ id: "1", name: "Gym" }],
    });

    expect(matchesVendor(vendor, ["jog", "GYM"])).toBe(true);
    expect(matchesVendor(vendor, ["jog", "lift"])).toBe(false);
  });
});
