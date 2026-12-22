import { JobClient } from "@graffiti/server/jobs/client.ts";

import { PROCESS_SIGNING_REMINDER_JOB_DEFINITION } from "../../tools/esignature/emails/process-signing-reminder.server";
import { SEND_ADMIN_RECIPIENT_REMOVED_EMAILS_JOB_DEFINITION } from "../../tools/esignature/emails/send-admin-recipient-removed-emails.server";
import { SEND_DOCUMENT_CANCELLED_EMAILS_JOB_DEFINITION } from "../../tools/esignature/emails/send-document-cancelled-emails.server";
import { SEND_DOCUMENT_COMPLETED_EMAILS_JOB_DEFINITION } from "../../tools/esignature/emails/send-document-completed-emails.server";
import { SEND_DOCUMENT_DELETED_EMAILS_JOB_DEFINITION } from "../../tools/esignature/emails/send-document-deleted-emails.server";
import { SEND_DOCUMENT_PENDING_EMAIL_JOB_DEFINITION } from "../../tools/esignature/emails/send-document-pending-email.server";
import { SEND_OWNER_RECIPIENT_EXPIRED_EMAIL_JOB_DEFINITION } from "../../tools/esignature/emails/send-owner-recipient-expired-email.server";
import { SEND_RECIPIENT_REMOVED_EMAIL_JOB_DEFINITION } from "../../tools/esignature/emails/send-recipient-removed-email.server";
import { SEND_RECIPIENT_SIGNED_EMAIL_JOB_DEFINITION } from "../../tools/esignature/emails/send-recipient-signed-email.server";
import { SEND_SIGNING_REJECTION_EMAILS_JOB_DEFINITION } from "../../tools/esignature/emails/send-rejection-emails.server";
import { SEND_SIGNING_EMAIL_JOB_DEFINITION } from "../../tools/esignature/emails/send-signing-email.server";
import { SEND_SIGNING_REMINDERS_SWEEP_JOB_DEFINITION } from "../../tools/esignature/emails/send-signing-reminders-sweep.server";
import { SEAL_DOCUMENT_SWEEP_JOB_DEFINITION } from "../../tools/esignature/pdf/seal-document-sweep.server";
import { SEAL_DOCUMENT_JOB_DEFINITION } from "../../tools/esignature/pdf/seal-document.server";
import { EXPIRE_RECIPIENTS_SWEEP_JOB_DEFINITION } from "../../tools/esignature/signing/expire-recipients-sweep.server";
import { PROCESS_RECIPIENT_EXPIRED_JOB_DEFINITION } from "../../tools/esignature/signing/process-recipient-expired.server";
import { SEND_TEAM_DELETED_EMAIL_JOB_DEFINITION } from "./definitions/emails/send-team-deleted-email";
import { SEND_TEAM_MEMBER_JOINED_EMAIL_JOB_DEFINITION } from "./definitions/emails/send-team-member-joined-email";
import { SEND_TEAM_MEMBER_LEFT_EMAIL_JOB_DEFINITION } from "./definitions/emails/send-team-member-left-email";
import { ADMIN_DELETE_TEAM_JOB_DEFINITION } from "./definitions/internal/admin-delete-team";
import { CLEANUP_RATE_LIMITS_JOB_DEFINITION } from "./definitions/internal/cleanup-rate-limits";

/**
 * The `as const` assertion is load bearing as it provides the correct level of type inference for
 * triggering jobs.
 */
export const jobs = new JobClient([
  SEND_SIGNING_EMAIL_JOB_DEFINITION,
  SEND_TEAM_MEMBER_JOINED_EMAIL_JOB_DEFINITION,
  SEND_TEAM_MEMBER_LEFT_EMAIL_JOB_DEFINITION,
  SEND_TEAM_DELETED_EMAIL_JOB_DEFINITION,
  SEAL_DOCUMENT_JOB_DEFINITION,
  SEAL_DOCUMENT_SWEEP_JOB_DEFINITION,
  SEND_SIGNING_REJECTION_EMAILS_JOB_DEFINITION,
  SEND_RECIPIENT_SIGNED_EMAIL_JOB_DEFINITION,
  SEND_RECIPIENT_REMOVED_EMAIL_JOB_DEFINITION,
  SEND_ADMIN_RECIPIENT_REMOVED_EMAILS_JOB_DEFINITION,
  SEND_DOCUMENT_COMPLETED_EMAILS_JOB_DEFINITION,
  SEND_DOCUMENT_DELETED_EMAILS_JOB_DEFINITION,
  SEND_DOCUMENT_CANCELLED_EMAILS_JOB_DEFINITION,
  SEND_DOCUMENT_PENDING_EMAIL_JOB_DEFINITION,
  SEND_OWNER_RECIPIENT_EXPIRED_EMAIL_JOB_DEFINITION,
  EXPIRE_RECIPIENTS_SWEEP_JOB_DEFINITION,
  PROCESS_RECIPIENT_EXPIRED_JOB_DEFINITION,
  SEND_SIGNING_REMINDERS_SWEEP_JOB_DEFINITION,
  PROCESS_SIGNING_REMINDER_JOB_DEFINITION,
  CLEANUP_RATE_LIMITS_JOB_DEFINITION,
  ADMIN_DELETE_TEAM_JOB_DEFINITION,
] as const);
