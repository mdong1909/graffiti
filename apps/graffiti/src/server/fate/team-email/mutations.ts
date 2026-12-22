import { createTeamEmailVerification } from "@graffiti/lib/server-only/team/create-team-email-verification";
import { deleteTeamEmail } from "@graffiti/lib/server-only/team/delete-team-email";
import { deleteTeamEmailVerification } from "@graffiti/lib/server-only/team/delete-team-email-verification";
import { resendTeamEmailVerification } from "@graffiti/lib/server-only/team/resend-team-email-verification";
import { updateTeamEmail } from "@graffiti/lib/server-only/team/update-team-email";
import {
  ZCreateTeamEmailVerificationMutationSchema,
  ZDeleteTeamEmailMutationSchema,
  ZDeleteTeamEmailVerificationMutationSchema,
  ZResendTeamEmailVerificationMutationSchema,
  ZUpdateTeamEmailMutationSchema,
} from "@graffiti/lib/types/team/schema";
import { dataView } from "@nkzw/fate/server";

import { readRecord, viewerMutation } from "../define";
import { readTeamId } from "../team/mutations";

/**
 * A team email a write touched, by its team's id alone. Deleting one is allowed both to the team's managers and to
 * the person whose address it is, who may not belong to the team.
 */
const teamEmailIdDataView = dataView<{ id: number }>("TeamEmail")({
  id: true,
});

export const teamEmailMutations = {
  "teamEmail.update": viewerMutation({
    type: "Team",
    input: ZUpdateTeamEmailMutationSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await updateTeamEmail({
        userId: viewer.id,
        ...input,
      });

      return await readTeamId(ctx, input.teamId, selection);
    },
  }),

  "teamEmail.delete": viewerMutation({
    type: "TeamEmail",
    input: ZDeleteTeamEmailMutationSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId } = input;

      await deleteTeamEmail({
        userId: viewer.id,
        userEmail: viewer.email,
        teamId,
      });

      return await readRecord(ctx, teamEmailIdDataView, { id: teamId }, selection);
    },
  }),

  "teamEmail.sendVerification": viewerMutation({
    type: "Team",
    input: ZCreateTeamEmailVerificationMutationSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, email, name } = input;

      await createTeamEmailVerification({
        teamId,
        userId: viewer.id,
        data: {
          email,
          name,
        },
      });

      return await readTeamId(ctx, teamId, selection);
    },
  }),

  "teamEmail.resendVerification": viewerMutation({
    type: "Team",
    input: ZResendTeamEmailVerificationMutationSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId } = input;

      await resendTeamEmailVerification({
        userId: viewer.id,
        teamId,
      });

      return await readTeamId(ctx, teamId, selection);
    },
  }),

  "teamEmail.deleteVerification": viewerMutation({
    type: "Team",
    input: ZDeleteTeamEmailVerificationMutationSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId } = input;

      await deleteTeamEmailVerification({
        userId: viewer.id,
        teamId,
      });

      return await readTeamId(ctx, teamId, selection);
    },
  }),
};
