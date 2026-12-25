import { seedCompletedDocument } from "@db/seed/documents";
import { seedNonAdmin, seedTeamMember } from "@db/seed/teams";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";

import { apiSignInAs } from "../../fixtures/api-seeds";
import { expect, test } from "../../fixtures/test";

test("[ROLES]: a council member downloads a completed document's certificate", async () => {
  const { user: agent, team } = await seedNonAdmin(TeamMemberRole.AGENT);
  const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });
  const completed = await seedCompletedDocument(agent, team.id, ["vendor@test.graffiti.test"]);

  const certificate = await (
    await apiSignInAs(council, team)
  ).get(`/api/files/envelope/${completed.id}/certificate.pdf?teamId=${team.id}`);

  expect(certificate.status()).toBe(200);
  expect(certificate.headers()["content-type"]).toBe("application/pdf");
});
