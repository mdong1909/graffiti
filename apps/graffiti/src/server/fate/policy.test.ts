import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { describe, expect, it } from "vite-plus/test";

import { AREA_MUTATIONS, AREA_TYPES } from "./areas";
import { createFateContext } from "./context";
import { withMutationPolicy } from "./define";
import { enforcePolicy, MUTATION_POLICY, TYPE_POLICY } from "./policy";
import type { PolicyRule } from "./policy";

type Viewer = MemberAccess | "no membership" | "signed out";

const AGENT: MemberAccess = { role: EstateMemberRole.AGENT, isAdmin: false };
const COUNCIL: MemberAccess = { role: EstateMemberRole.COUNCIL, isAdmin: false };
const COUNCIL_ADMIN: MemberAccess = { role: EstateMemberRole.COUNCIL, isAdmin: true };

const contextFor = (viewer: Viewer) =>
  createFateContext({
    sessionState:
      viewer === "signed out"
        ? null
        : {
            session: {
              id: 1,
              expiresAt: new Date("2027-01-01T00:00:00.000Z"),
            },
            user: {
              id: 7,
              name: "Ada",
              email: "ada@example.com",
              emailVerified: true,
              avatarImageId: null,
              twoFactorEnabled: false,
              signature: null,
              whatsappNumber: null,
              banned: false,
            },
          },
    sessionCreatedAt: null,
    requestMetadata: {},
    loadMembership: async () =>
      viewer === "signed out" || viewer === "no membership"
        ? null
        : { estateId: 3, vendorId: null, ...viewer },
  });

const isAllowed = async (viewer: Viewer, rule: PolicyRule | undefined) =>
  await enforcePolicy(contextFor(viewer), rule).then(
    () => true,
    () => false,
  );

describe("TYPE_POLICY", () => {
  it("has one rule for every fate type and none for a type that is gone", () => {
    const types = AREA_TYPES.map((type) => type.name);

    expect(new Set(Object.keys(TYPE_POLICY))).toEqual(new Set(types));
  });

  it("keeps everything named after the admin pages to admins", () => {
    for (const [name, rule] of Object.entries(TYPE_POLICY)) {
      if (name.startsWith("Admin")) {
        expect(rule, name).toBe("site.manage");
      }
    }
  });
});

describe("MUTATION_POLICY", () => {
  it("has one rule for every mutation and none for a mutation that is gone", () => {
    expect(new Set(Object.keys(MUTATION_POLICY))).toEqual(new Set(Object.keys(AREA_MUTATIONS)));
  });
});

describe("enforcePolicy", () => {
  it("lets both roles send and reserves member management for admins", async () => {
    expect(await isAllowed(AGENT, "esignature.send")).toBe(true);
    expect(await isAllowed(COUNCIL, "esignature.send")).toBe(true);
    expect(await isAllowed(COUNCIL, "people.manage")).toBe(false);
    expect(await isAllowed(COUNCIL, "esignature.view")).toBe(true);
    expect(await isAllowed(AGENT, "people.manage")).toBe(false);
    expect(await isAllowed(COUNCIL_ADMIN, "people.manage")).toBe(true);
    expect(await isAllowed(COUNCIL_ADMIN, "esignature.send")).toBe(true);
  });

  it("leaves someone whose membership ended only their own records", async () => {
    expect(await isAllowed("no membership", "esignature.view")).toBe(false);
    expect(await isAllowed("no membership", "own")).toBe(true);
  });

  it("refuses a signed-out request, and everyone when there is no rule", async () => {
    expect(await isAllowed("signed out", "own")).toBe(false);
    expect(await isAllowed(COUNCIL_ADMIN, undefined)).toBe(false);
  });
});

describe("withMutationPolicy", () => {
  it("stops a refused mutation before it writes", async () => {
    const written: Array<string> = [];

    const { "team.update": update } = withMutationPolicy({
      "team.update": {
        resolve: async (_options: { ctx: ReturnType<typeof contextFor> }) => {
          written.push("team");
        },
      },
    });

    await expect(update.resolve({ ctx: contextFor(AGENT) })).rejects.toThrow(
      "Not authorized to perform this action.",
    );
    expect(written).toEqual([]);

    await update.resolve({ ctx: contextFor(COUNCIL_ADMIN) });
    expect(written).toEqual(["team"]);
  });
});
