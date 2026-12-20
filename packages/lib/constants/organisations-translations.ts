/**
 * These constants are in a different file to avoid E2E tests from importing `msg`
 * which will break it.
 */
import type { OrganisationMemberRole } from '@graffiti/db/enums';

export const ORGANISATION_MEMBER_ROLE_MAP: Record<keyof typeof OrganisationMemberRole, string> = {
  ADMIN: 'Admin',
  MANAGER: 'Manager',
  MEMBER: 'Member',
};

export const EXTENDED_ORGANISATION_MEMBER_ROLE_MAP: Record<keyof typeof OrganisationMemberRole, string> = {
  ADMIN: 'Organisation Admin',
  MANAGER: 'Organisation Manager',
  MEMBER: 'Organisation Member',
};
