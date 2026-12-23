import { DocumentSignatureType } from "@graffiti/shared/constants/document.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { ZUpdateTeamSettingsRequestSchema } from "@graffiti/shared/types/team/update-team-settings.types.ts";
import { generateDefaultTeamSettings } from "@graffiti/shared/utils/teams.ts";
import { describe, expect, it } from "vite-plus/test";

import {
  getTeamSettingsChanges,
  getTeamSettingsForm,
  pruneMemberChanges,
  sortSignatureTypes,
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
      emailReplyTo: "office@example.com",
      includeAuditLog: true,
    });

    expect(changes).toEqual({
      count: 2,
      name: null,
      settings: {
        emailReplyTo: "office@example.com",
        includeAuditLog: true,
      },
      roles: [],
      removedMemberIds: [],
    });
  });

  it("counts the signature types as one change and writes all three", () => {
    const changes = getTeamSettingsChanges(saved, {
      ...saved,
      signatureTypes: [DocumentSignatureType.TYPE],
    });

    expect(changes.count).toBe(1);
    expect(changes.settings).toEqual({
      typedSignatureEnabled: true,
      drawSignatureEnabled: false,
      uploadSignatureEnabled: false,
    });
  });

  it("counts each member and keeps removals apart from new roles", () => {
    const changes = getTeamSettingsChanges(saved, {
      ...saved,
      name: "Harbour Court",
      memberChanges: {
        agent: TeamMemberRole.ADMIN,
        leaver: null,
      },
    });

    expect(changes).toEqual({
      count: 3,
      name: "Harbour Court",
      settings: null,
      roles: [{ memberId: "agent", role: "ADMIN" }],
      removedMemberIds: ["leaver"],
    });
  });

  it("still sends a time zone set back to the signer's own", () => {
    const inHongKong = {
      ...saved,
      documentTimezone: "Asia/Hong_Kong",
    };

    const { settings } = getTeamSettingsChanges(inHongKong, saved);

    expect(settings).toEqual({ documentTimezone: null });
    expect(ZUpdateTeamSettingsRequestSchema.shape.data.parse(settings)).toEqual({
      documentTimezone: null,
    });
  });
});

describe("sortSignatureTypes", () => {
  it("puts types back in the picker's order, whatever order they were picked in", () => {
    const picked = [...saved.signatureTypes].toReversed();

    expect(sortSignatureTypes(picked)).toEqual(saved.signatureTypes);
  });
});

describe("pruneMemberChanges", () => {
  it("drops changes someone else already made, and keeps the rest", () => {
    const members = [
      { id: "promoted", teamRole: TeamMemberRole.ADMIN },
      { id: "agent", teamRole: TeamMemberRole.AGENT },
      { id: "leaver", teamRole: TeamMemberRole.COUNCIL },
    ];

    expect(
      pruneMemberChanges(
        {
          promoted: TeamMemberRole.ADMIN,
          agent: TeamMemberRole.COUNCIL,
          leaver: null,
          gone: null,
        },
        members,
      ),
    ).toEqual({
      agent: "COUNCIL",
      leaver: null,
    });
  });
});
