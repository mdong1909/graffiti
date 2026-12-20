/**
 * These constants are in a different file to avoid E2E tests from importing `msg`
 * which will break it.
 */
import type {
  TAdminRuleActionRunStatus,
  TAdminRuleActionType,
  TAdminRuleGroupMatch,
  TAdminRuleMode,
  TAdminRuleOperator,
  TAdminRuleTrigger,
} from '../types/admin-rules';
import type { AdminRuleDefinitionIssueCode } from '../utils/admin-rules';
import type { AdminRuleActionParamKey } from './admin-rules';

export const ADMIN_RULE_TRIGGER_MAP: Record<TAdminRuleTrigger, string> = {
  USER_NAME_CHANGED: 'User changes their name',
  USER_SIGNED_UP: 'User signs up',
  DOCUMENT_SENT: 'Document is sent',
  EMAIL_SENT: 'Email is sent',
  TEAM_NAME_CHANGED: 'Team is created or renamed',
  ORGANISATION_NAME_CHANGED: 'Organisation is created or renamed',
};

export const ADMIN_RULE_TRIGGER_DESCRIPTION_MAP: Record<TAdminRuleTrigger, string> = {
  USER_NAME_CHANGED: 'Runs when any user updates their profile name.',
  USER_SIGNED_UP: 'Runs after a new account is created through email, OAuth or SSO sign-up.',
  DOCUMENT_SENT: 'Runs before a document is distributed to its recipients.',
  EMAIL_SENT: 'Runs before a signing request, reminder, completion or rejection email is sent.',
  TEAM_NAME_CHANGED: 'Runs before a team is created or its name is changed.',
  ORGANISATION_NAME_CHANGED: 'Runs before an organisation is created or its name is changed.',
};

export const ADMIN_RULE_MODE_MAP: Record<TAdminRuleMode, string> = {
  ENFORCE: 'Enforce',
  MONITOR: 'Monitor',
  DISABLED: 'Disabled',
};

export const ADMIN_RULE_MODE_DESCRIPTION_MAP: Record<TAdminRuleMode, string> = {
  ENFORCE: 'Conditions are evaluated and actions run.',
  MONITOR: 'Conditions are evaluated and logged but no actions run. Useful for tuning a rule.',
  DISABLED: 'The rule is stored but never evaluated.',
};

/**
 * The word joining the conditions of a group, shown between rows in the condition builder.
 */
export const ADMIN_RULE_GROUP_MATCH_MAP: Record<TAdminRuleGroupMatch, string> = {
  all: 'and',
  any: 'or',
};

export const ADMIN_RULE_OPERATOR_MAP: Record<TAdminRuleOperator, string> = {
  equals: 'equals',
  contains: 'contains',
  starts_with: 'starts with',
  ends_with: 'ends with',
  matches_regex: 'matches regex',
  in_list: 'is in list',
  is_empty: 'is empty',
  greater_than: 'is greater than',
  greater_than_or_equal: 'is greater than or equal to',
  less_than: 'is less than',
  less_than_or_equal: 'is less than or equal to',
  between: 'is between',
  is_true: 'is true',
  is_false: 'is false',
  is: 'is',
  any_matches_regex: 'any matches regex',
  all_in_list: 'all are in list',
  any_in_list: 'any is in list',
  count_greater_than: 'count is greater than',
};

export const ADMIN_RULE_ACTION_MAP: Record<TAdminRuleActionType, string> = {
  block_event: 'Block the event',
  flag_account_for_review: 'Flag account for review',
  disable_emails: 'Disable organisation emails',
  disable_user: 'Disable user',
  log_only: 'Log only',
};

export const ADMIN_RULE_ACTION_DESCRIPTION_MAP: Record<TAdminRuleActionType, string> = {
  block_event: 'Stops the event: the name change is not saved, or the document or email is not sent.',
  flag_account_for_review: `Marks the user's account for manual review by an administrator.`,
  disable_emails: `Turns on the "disable emails" claim flag for the document's organisation, so it sends no signing or notification emails.`,
  disable_user: `Disables the user's account, so they can't sign in until an administrator re-enables them.`,
  log_only: 'Records the match without taking any other action.',
};

export const ADMIN_RULE_ACTION_PARAM_MAP: Record<AdminRuleActionParamKey, string> = {
  reason: 'Reason',
  note: 'Note',
};

export const ADMIN_RULE_DEFINITION_ISSUE_MAP: Record<AdminRuleDefinitionIssueCode, string> = {
  FIELD_INVALID: 'Select a field',
  OPERATOR_INVALID: 'Operator is not valid for this field',
  VALUE_REQUIRED: 'Value is required',
  VALUE_NOT_A_NUMBER: 'Enter a number',
  VALUE_NOT_A_RANGE: 'Enter two numbers, smallest first',
  REGEX_INVALID: 'Invalid regex',
  ACTION_UNAVAILABLE: 'Action is not available for this trigger',
  PARAM_REQUIRED: 'This field is required',
  GROUP_TOO_DEEP: 'Condition groups are nested too deeply',
  TOO_MANY_CONDITIONS: 'This rule has too many conditions',
};

export const ADMIN_RULE_ACTION_RUN_STATUS_MAP: Record<TAdminRuleActionRunStatus, string> = {
  ran: 'ran',
  would_run: 'would run',
  failed: 'failed',
  skipped: 'skipped',
};
