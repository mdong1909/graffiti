import { eq } from "drizzle-orm";

import { db } from "@graffiti/db";
import type { TeamType } from "@graffiti/db/enums";
import { teams } from "@graffiti/db/schema";
import type { DocumentMeta, TeamClaim, TeamGlobalSettings } from "@graffiti/db/types";
import type { BrandingSettings } from "@graffiti/email/providers/branding";

import { AppError, AppErrorCode } from "../../errors/app-error";
import { teamGlobalSettingsToBranding } from "../../utils/team-global-settings-to-branding";

type EmailMetaOption = Partial<Pick<DocumentMeta, "emailReplyTo" | "language">>;

type BaseGetEmailContextOptions = {
  /**
   * The team whose settings, branding and claim the email uses.
   */
  source: {
    type: "team";
    teamId: number;
  };

  /**
   * The email type being sent, used to determine what email sender and language to use.
   * - INTERNAL: Emails to users, such as team invites, etc.
   * - RECIPIENT: Emails to recipients, such as document sent, document signed, etc.
   */
  emailType: "INTERNAL" | "RECIPIENT";
};

type InternalGetEmailContextOptions = BaseGetEmailContextOptions & {
  emailType: "INTERNAL";
  meta?: EmailMetaOption | null;
};

type RecipientGetEmailContextOptions = BaseGetEmailContextOptions & {
  emailType: "RECIPIENT";

  /**
   * Force meta options as a typesafe way to ensure developers don't forget to
   * pass it in if it is available.
   */
  meta: EmailMetaOption | null | undefined;
};

type GetEmailContextOptions = InternalGetEmailContextOptions | RecipientGetEmailContextOptions;

export type EmailContextResponse = {
  branding: BrandingSettings;
  settings: Omit<TeamGlobalSettings, "id">;
  claims: TeamClaim;
  /**
   * Whether the team is prevented from sending emails.
   *
   * When true, ALL emails sent on behalf of this team must be skipped.
   */
  emailsDisabled: boolean;
  teamId: number;
  teamName: string;
  teamType: TeamType;
  replyToEmail: string | undefined;
};

export const getEmailContext = async (
  options: GetEmailContextOptions,
): Promise<EmailContextResponse> => {
  const { source, meta } = options;

  const team = await db.query.teams.findFirst({
    where: eq(teams.id, source.teamId),
    with: {
      owner: {
        columns: {
          banned: true,
        },
      },
      teamClaim: true,
      teamGlobalSettings: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  const claims = team.teamClaim;
  const settings = team.teamGlobalSettings;

  return {
    branding: teamGlobalSettingsToBranding(settings, team.id, claims.flags.hidePoweredBy ?? false),
    settings,
    claims,
    emailsDisabled: team.owner.banned || claims.flags.disableEmails === true,
    teamId: team.id,
    teamName: team.name,
    teamType: team.type,
    replyToEmail:
      options.emailType === "INTERNAL"
        ? undefined
        : meta?.emailReplyTo || settings.emailReplyTo || undefined,
  };
};
