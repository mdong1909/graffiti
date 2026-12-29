import type { EstateMemberRole } from "../records/enums.ts";
import type { MemberAccess } from "./permissions.ts";

export const TEAM_MEMBER_ROLE_MAP: Record<EstateMemberRole, string> = {
  AGENT: "Agent",
  COUNCIL: "Council",
  CONTRACTOR: "Contractor",
};

/** "Council", or "Council, admin". */
export const formatMemberAccess = ({ role, isAdmin }: MemberAccess) =>
  isAdmin ? `${TEAM_MEMBER_ROLE_MAP[role]}, admin` : TEAM_MEMBER_ROLE_MAP[role];
