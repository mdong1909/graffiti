import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { ZUpdateTeamSettingsRequestSchema } from "@graffiti/shared/types/team/update-team-settings.types.ts";
import { generateDefaultTeamSettings } from "@graffiti/shared/utils/teams.ts";
import { describe, expect, it } from "vite-plus/test";

import {
  getTeamSettingsChanges,
  getTeamSettingsForm,
  pruneMemberChanges,
  ZTeamSettingsFormSchema,
} from "./team-settings-form";

const saved = getTeamSettingsForm("Harbour View", generateDefaultTeamSettings());

describe("getTeamSettingsForm", () => {
  it("gives a new team's settings a form with nothing to save, before and after validation", () => {
    expect(getTeamSettingsChanges(saved, saved).count).toBe(0);
    expect(getTeamSettingsChanges(saved, ZTeamSettingsFormSchema.parse(saved)).count).toBe(0);
  });

  it("falls back to the default for a date format the app no longer offers", () => {
    const form = getTeamSettingsForm("Harbour View", {
      ...generateDefaultTeamSettings(),
      documentDateFormat: "not a format",
    });

    expect(form.documentDateFormat).toBe(saved.documentDateFormat);
  });
});

describe("getTeamSettingsChanges", () => {
  it("writes only the settings that changed", () => {
    const changes = getTeamSettingsChanges(saved, {
      ...saved,
      includeSenderDetails: false,
      includeSigningCertificate: false,
    });

    expect(changes).toEqual({
      count: 2,
      name: null,
      settings: {
        includeSenderDetails: false,
        includeSigningCertificate: false,
      },
      access: [],
      removedMemberIds: [],
    });
  });

  it("sends an MCST number that was cleared, and nothing for one never set", () => {
    const withNumber = getTeamSettingsForm("Harbour View", {
      ...generateDefaultTeamSettings(),
      mcstNumber: "1234",
    });

    expect(getTeamSettingsChanges(withNumber, { ...withNumber, mcstNumber: "" }).settings).toEqual({
      mcstNumber: "",
    });
    expect(getTeamSettingsChanges(saved, { ...saved, mcstNumber: "" }).count).toBe(0);
  });

  it("counts each member and keeps removals apart from new access", () => {
    const changes = getTeamSettingsChanges(saved, {
      ...saved,
      name: "Harbour Court",
      memberChanges: {
        agent: { role: EstateMemberRole.AGENT, isAdmin: true },
        leaver: null,
      },
    });

    expect(changes).toEqual({
      count: 3,
      name: "Harbour Court",
      settings: null,
      access: [{ memberId: "agent", access: { role: "AGENT", isAdmin: true } }],
      removedMemberIds: ["leaver"],
    });
  });

  it("still sends a time zone set back to the signer's own", () => {
    const { settings } = getTeamSettingsChanges(saved, {
      ...saved,
      documentTimezone: null,
    });

    expect(settings).toEqual({ documentTimezone: null });
    expect(ZUpdateTeamSettingsRequestSchema.shape.data.parse(settings)).toEqual({
      documentTimezone: null,
    });
  });
});

describe("pruneMemberChanges", () => {
  it("drops changes someone else already made, and keeps the rest", () => {
    const members = [
      { id: "promoted", role: EstateMemberRole.COUNCIL, isAdmin: true },
      { id: "agent", role: EstateMemberRole.AGENT, isAdmin: false },
      { id: "leaver", role: EstateMemberRole.COUNCIL, isAdmin: false },
    ];

    expect(
      pruneMemberChanges(
        {
          promoted: { role: EstateMemberRole.COUNCIL, isAdmin: true },
          agent: { role: EstateMemberRole.AGENT, isAdmin: true },
          leaver: null,
          gone: null,
        },
        members,
      ),
    ).toEqual({
      agent: { role: "AGENT", isAdmin: true },
      leaver: null,
    });
  });
});
