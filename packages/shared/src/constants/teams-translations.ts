import type { TeamMemberRole } from "../records/enums.ts";

export const TEAM_MEMBER_ROLE_MAP: Record<TeamMemberRole, string> = {
  ADMIN: "Admin",
  AGENT: "Agent",
  COUNCIL: "Council member",
};
