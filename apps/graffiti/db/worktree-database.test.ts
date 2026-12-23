import { describe, expect, it } from "vite-plus/test";

import {
  findDatabaseProblem,
  getWorktreeDatabaseName,
  parseMainCheckout,
} from "./worktree-database";

const MAIN_URL = "postgres://documenso:password@127.0.0.1:54320/documenso";
const OWN_URL = "postgres://documenso:password@127.0.0.1:54320/graffiti_wt_mine";

describe("findDatabaseProblem", () => {
  it("accepts a worktree with its own database", () => {
    expect(
      findDatabaseProblem({ fileUrl: OWN_URL, processUrl: OWN_URL, mainUrls: [MAIN_URL] }),
    ).toBeNull();
  });

  it("refuses a worktree without a database of its own", () => {
    expect(
      findDatabaseProblem({ fileUrl: undefined, processUrl: OWN_URL, mainUrls: [MAIN_URL] }),
    ).toContain("has no DATABASE_URL");
  });

  it("refuses the main checkout's database, however its address is written", () => {
    expect(
      findDatabaseProblem({
        fileUrl: "postgresql://someone:else@localhost:54320/documenso?sslmode=disable",
        processUrl: undefined,
        mainUrls: [MAIN_URL],
      }),
    ).toContain("main checkout's database");
  });

  it("refuses the main checkout's database when its name is percent-encoded", () => {
    expect(
      findDatabaseProblem({
        fileUrl: "postgres://documenso:password@127.0.0.1:54320/%64ocumenso",
        processUrl: undefined,
        mainUrls: [MAIN_URL],
      }),
    ).toContain("main checkout's database");
  });

  it("refuses a shell database that differs from the one .env resets, in any checkout", () => {
    expect(
      findDatabaseProblem({ fileUrl: MAIN_URL, processUrl: OWN_URL, mainUrls: null }),
    ).toContain("in the shell names another database");
  });

  it("lets the main checkout use its own database, with or without a .env", () => {
    expect(
      findDatabaseProblem({ fileUrl: MAIN_URL, processUrl: MAIN_URL, mainUrls: null }),
    ).toBeNull();
    expect(
      findDatabaseProblem({ fileUrl: undefined, processUrl: MAIN_URL, mainUrls: null }),
    ).toBeNull();
  });
});

describe("parseMainCheckout", () => {
  it("finds the main checkout from a worktree's absolute or relative git folder", () => {
    expect(parseMainCheckout("gitdir: /code/app/.git/worktrees/fix\n", "/elsewhere/fix")).toBe(
      "/code/app",
    );
    expect(parseMainCheckout("gitdir: ../app/.git/worktrees/fix\n", "/code/fix")).toBe("/code/app");
  });

  it("does not take a submodule for a worktree", () => {
    expect(parseMainCheckout("gitdir: ../.git/modules/app\n", "/code/app")).toBeNull();
  });
});

describe("getWorktreeDatabaseName", () => {
  it("keeps worktrees with the same folder name apart", () => {
    expect(getWorktreeDatabaseName("/a/Fix-Login")).toMatch(/^graffiti_wt_fix_login_[0-9a-f]{8}$/);
    expect(getWorktreeDatabaseName("/a/fix")).not.toBe(getWorktreeDatabaseName("/b/fix"));
  });

  it("stays within Postgres's name limit without losing what tells two apart", () => {
    const longName = "a".repeat(80);

    expect(getWorktreeDatabaseName(`/a/${longName}`)).toHaveLength(63);
    expect(getWorktreeDatabaseName(`/a/${longName}`)).not.toBe(
      getWorktreeDatabaseName(`/b/${longName}`),
    );
  });
});
