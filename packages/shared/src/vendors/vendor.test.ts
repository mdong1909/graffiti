import { describe, expect, it } from "vite-plus/test";

import { countHistory, findSameVendors, matchesVendor, toPlainName } from "./vendor.ts";
import type { Vendor } from "./vendor.ts";

const makeVendor = (id: string, changes: Partial<Vendor> = {}): Vendor => ({
  id,
  name: id,
  uen: null,
  aliases: [],
  archivedOn: null,
  categories: [],
  contacts: [],
  history: [],
  bidUen: null,
  canDelete: false,
  ...changes,
});

const makeContact = (email: string) => ({ id: email, name: "", role: "", email, phone: "" });

const findIds = (vendor: Vendor, others: ReadonlyArray<Vendor>) =>
  findSameVendors(vendor, others).map(({ id }) => id);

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

describe("countHistory", () => {
  it("counts each kind there is, contracts first", () => {
    const entry = { title: "", day: "2026-01-01", href: "/", status: null, isOpen: false };

    expect(
      countHistory({
        history: [
          { ...entry, id: "1", kind: "equipment" },
          { ...entry, id: "2", kind: "contract" },
          { ...entry, id: "3", kind: "contract" },
        ],
      }).map(({ label }) => label),
    ).toEqual(["2 contracts", "1 piece of equipment"]);
  });
});
