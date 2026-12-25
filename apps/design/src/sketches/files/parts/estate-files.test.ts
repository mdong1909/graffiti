import { describe, expect, it } from "vite-plus/test";

import {
  ESTATE_FILES,
  getActionKind,
  getFileStatus,
  getMainAction,
  matchesFile,
  signAsYou,
} from "./estate-files";

const getFile = (id: string) => {
  const file = ESTATE_FILES.find((each) => each.id === id);

  if (!file) {
    throw new Error(`No sample file ${id}`);
  }

  return file;
};

describe("a file's status and next action", () => {
  it.each([
    ["minutes", undefined, "request"],
    ["gate", "Draft", "continue"],
    ["pool", "Waiting for you", "sign"],
    ["water", "0 of 2 signed", "resend"],
    ["paint", "Refused", "request"],
    ["lifts", "Ongoing", null],
  ])("reads %s as %s", (id, label, action) => {
    expect(getFileStatus(getFile(id))?.label).toBe(label);
    expect(getMainAction(getFile(id))).toBe(action);
  });
});

describe("getActionKind", () => {
  it.each([
    ["pool", "sign"],
    ["paint", "refused"],
    ["pumps", "replace"],
    ["lifts", "ending"],
    ["gate", "draft"],
    ["quote", "category"],
    ["water", null],
    ["minutes", null],
  ])("reads %s as %s", (id, kind) => {
    expect(getActionKind(getFile(id))).toBe(kind);
  });

  it("asks for nothing once a contract has ended or been marked ended", () => {
    expect(getActionKind({ ...getFile("lifts"), endsOn: "2026-12-22" })).toBeNull();
    expect(getActionKind({ ...getFile("lifts"), endedBy: "You" })).toBeNull();
  });

  it("counts a contract ending in 30 days, and not in 31", () => {
    expect(getActionKind({ ...getFile("lifts"), endsOn: "2027-01-22" })).toBe("ending");
    expect(getActionKind({ ...getFile("lifts"), endsOn: "2027-01-23" })).toBeNull();
  });
});

const find = (words: string) =>
  ESTATE_FILES.filter((file) => matchesFile(file, "", words)).map(({ id }) => id);

describe("matchesFile", () => {
  it("finds what waits for you by its status, and a file by its signer", () => {
    expect(find("waiting for you")).toEqual(["pool", "cctv"]);
    expect(find("drippy mockman")).toEqual(["paint"]);
  });
});

const signIt = (id: string) => {
  const file = getFile(id);

  return file.signing ? { ...file, ...signAsYou(file.signing) } : file;
};

describe("signAsYou", () => {
  it("makes it a signed contract when nobody is left", () => {
    expect(getFileStatus(signIt("cctv"))?.label).toBe("Ongoing");
    expect(getMainAction(signIt("cctv"))).toBeNull();
  });

  it("passes the turn on when somebody is", () => {
    expect(getFileStatus(signIt("pool"))?.label).toBe("2 of 3 signed");
  });
});
