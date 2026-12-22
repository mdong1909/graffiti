import type { TeamMemberRole } from "../records/enums.ts";

export const TEAM_MEMBER_ROLE_MAP: Record<keyof typeof TeamMemberRole, string> = {
  ADMIN: "Admin",
  MANAGER: "Manager",
  MEMBER: "Member",
};

export const EXTENDED_TEAM_MEMBER_ROLE_MAP: Record<keyof typeof TeamMemberRole, string> = {
  ADMIN: "Team Admin",
  MANAGER: "Team Manager",
  MEMBER: "Team Member",
};
