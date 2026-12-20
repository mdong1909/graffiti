/**
 * These constants are in a different file to avoid E2E tests from importing `msg`
 * which will break it.
 */

import type { TAdminTagType } from '../types/admin-tags';

export const ADMIN_TAG_TYPE_MAP: Record<TAdminTagType, string> = {
  note: 'Note',
  flagged_for_review: 'Flagged for review',
};
