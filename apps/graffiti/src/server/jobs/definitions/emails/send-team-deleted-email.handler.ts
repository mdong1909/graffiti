import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";

import { sendTeamDeleteEmail } from "../../../team/delete-team";
import type { TSendTeamDeletedEmailJobDefinition } from "./send-team-deleted-email";

export const run = async ({
  payload,
  io,
}: {
  payload: TSendTeamDeletedEmailJobDefinition;
  io: JobRunIO;
}) => {
  const { team, members } = payload;

  for (const member of members) {
    await io.runTask(`send-team-deleted-email--${team.url}_${member.id}`, async () => {
      await sendTeamDeleteEmail({
        email: member.email,
        team,
      });
    });
  }
};
