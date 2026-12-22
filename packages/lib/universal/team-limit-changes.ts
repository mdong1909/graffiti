export type TeamLimits = {
  documentQuota: number | null;
  emailQuota: number | null;
  apiQuota: number | null;
  memberCount: number;
  recipientCount: number;
  envelopeItemCount: number;
};

const TEAM_LIMIT_KEYS = [
  "documentQuota",
  "emailQuota",
  "apiQuota",
  "memberCount",
  "recipientCount",
  "envelopeItemCount",
] as const satisfies Array<keyof TeamLimits>;

export const hasTeamLimitsChanged = (previous: TeamLimits, next: Partial<TeamLimits>): boolean => {
  return TEAM_LIMIT_KEYS.some((key) => next[key] !== undefined && next[key] !== previous[key]);
};
