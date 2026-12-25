import type { TeamMemberRole } from "../records/enums.ts";
import type { MemberAccess } from "./permissions.ts";

export const TEAM_MEMBER_ROLE_MAP: Record<TeamMemberRole, string> = {
  AGENT: "Agent",
  COUNCIL: "Council member",
};

/** "Council member", or "Council member, admin". */
export const formatMemberAccess = ({ role, isAdmin }: MemberAccess) =>
  isAdmin ? `${TEAM_MEMBER_ROLE_MAP[role]}, admin` : TEAM_MEMBER_ROLE_MAP[role];
