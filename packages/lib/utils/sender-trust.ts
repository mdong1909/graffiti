import type { TeamClaim } from '@graffiti/db/types';

import { IS_GRAFFITI_CLOUD } from '../constants/app';
import { ONE_HOUR } from '../constants/time';
import { INTERNAL_CLAIM_ID } from '../types/subscription';
import { getConfig } from './config';
import { isAdmin } from './is-admin';

const NEW_ACCOUNT_PERIOD = ONE_HOUR * 48;

type TeamClaimPlan = Pick<TeamClaim, 'originalSubscriptionClaimId'>;

export type ShouldShowNewAccountWarningOptions = {
  userCreatedAt: Date;
  teamClaim: TeamClaimPlan;
};

export const shouldShowNewAccountWarning = ({ userCreatedAt, teamClaim }: ShouldShowNewAccountWarningOptions) => {
  const isEnabled = IS_GRAFFITI_CLOUD() || getConfig().SHOW_NEW_ACCOUNT_EMAIL_WARNING === true;

  if (!isEnabled || teamClaim.originalSubscriptionClaimId !== INTERNAL_CLAIM_ID.FREE) {
    return false;
  }

  return Date.now() - userCreatedAt.getTime() < NEW_ACCOUNT_PERIOD;
};

export type ShouldDisableReportedSenderOptions = {
  user: {
    banned: boolean | null;
    role: string | null;
  };
  teamClaim: TeamClaimPlan;
};

/**
 * Cloud only: every self-hosted team is on the free claim.
 */
export const shouldDisableReportedSender = ({ user, teamClaim }: ShouldDisableReportedSenderOptions) => {
  if (!IS_GRAFFITI_CLOUD() || user.banned || isAdmin(user)) {
    return false;
  }

  return teamClaim.originalSubscriptionClaimId === INTERNAL_CLAIM_ID.FREE;
};
