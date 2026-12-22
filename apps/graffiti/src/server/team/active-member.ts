import type { AnyColumn } from "drizzle-orm";
import { isNull } from "drizzle-orm";

/**
 * Leaves out the people whose membership has ended. Their rows stay for the names on past work, so every query
 * that asks who belongs to the team, or what they may do in it, needs this.
 */
export const isActiveMember = (member: { endedAt: AnyColumn }) => isNull(member.endedAt);
