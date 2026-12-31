import { JobClient } from "@graffiti/server/jobs/client.ts";

import { PROCESS_SIGNING_REMINDER_JOB_DEFINITION } from "../../tools/esignature/emails/process-signing-reminder.server";
import { SEND_ADMIN_RECIPIENT_REMOVED_EMAILS_JOB_DEFINITION } from "../../tools/esignature/emails/send-admin-recipient-removed-emails.server";
import { SEND_DOCUMENT_CANCELLED_EMAILS_JOB_DEFINITION } from "../../tools/esignature/emails/send-document-cancelled-emails.server";
import { SEND_DOCUMENT_COMPLETED_EMAILS_JOB_DEFINITION } from "../../tools/esignature/emails/send-document-completed-emails.server";
import { SEND_DOCUMENT_PENDING_EMAIL_JOB_DEFINITION } from "../../tools/esignature/emails/send-document-pending-email.server";
import { SEND_OWNER_RECIPIENT_EXPIRED_EMAIL_JOB_DEFINITION } from "../../tools/esignature/emails/send-owner-recipient-expired-email.server";
import { SEND_RECIPIENT_SIGNED_EMAIL_JOB_DEFINITION } from "../../tools/esignature/emails/send-recipient-signed-email.server";
import { SEND_SIGNING_REJECTION_EMAILS_JOB_DEFINITION } from "../../tools/esignature/emails/send-rejection-emails.server";
import { SEND_SIGNING_EMAIL_JOB_DEFINITION } from "../../tools/esignature/emails/send-signing-email.server";
import { SEND_SIGNING_REMINDERS_SWEEP_JOB_DEFINITION } from "../../tools/esignature/emails/send-signing-reminders-sweep.server";
import { SEAL_DOCUMENT_SWEEP_JOB_DEFINITION } from "../../tools/esignature/pdf/seal-document-sweep.server";
import { SEAL_DOCUMENT_JOB_DEFINITION } from "../../tools/esignature/pdf/seal-document.server";
import { EXPIRE_RECIPIENTS_SWEEP_JOB_DEFINITION } from "../../tools/esignature/signing/expire-recipients-sweep.server";
import { PROCESS_RECIPIENT_EXPIRED_JOB_DEFINITION } from "../../tools/esignature/signing/process-recipient-expired.server";
import { DELETE_FEEDBACK_FILES_JOB_DEFINITION } from "../../tools/feedback/delete-feedback-files.server";
import { SEND_FEEDBACK_EMAIL_JOB_DEFINITION } from "../../tools/feedback/send-feedback-email.server";
import {
  CATEGORIZE_FILE_JOB_DEFINITION,
  CHECK_FILES_FOR_CATEGORY_JOB_DEFINITION,
} from "../../tools/files/categorize-files-job.server";
import { EMPTY_FILES_TRASH_JOB_DEFINITION } from "../../tools/files/empty-files-trash.server";
import { READ_FILE_TEXTS_JOB_DEFINITION } from "../../tools/files/read-file-texts-job.server";
import { READ_UNREAD_PDFS_JOB_DEFINITION } from "../../tools/files/read-unread-pdfs-job.server";
import { FOLLOW_CONTRACTS_AND_TENDERS_JOB_DEFINITION } from "../../tools/issues/follow-contracts-and-tenders-job.server";
import { REPORT_QUIET_ISSUES_JOB_DEFINITION } from "../../tools/issues/report-quiet-job.server";
import {
  FIND_VENDOR_LOGO_JOB_DEFINITION,
  FIND_VENDOR_LOGOS_JOB_DEFINITION,
} from "../../tools/vendors/find-vendor-logos-job.server";
import { SEND_TEAM_MEMBER_JOINED_EMAIL_JOB_DEFINITION } from "./definitions/emails/send-team-member-joined-email";
import { SEND_TEAM_MEMBER_LEFT_EMAIL_JOB_DEFINITION } from "./definitions/emails/send-team-member-left-email";
import { CLEAN_UP_AI_ACCESS_JOB_DEFINITION } from "./definitions/internal/clean-up-ai-access";
import { CLEANUP_RATE_LIMITS_JOB_DEFINITION } from "./definitions/internal/cleanup-rate-limits";
import { DELETE_OLD_SEARCH_LOGS_JOB_DEFINITION } from "./definitions/internal/delete-old-search-logs";

/**
 * The `as const` assertion is load bearing as it provides the correct level of type inference for
 * triggering jobs.
 */
export const jobs = new JobClient([
  SEND_SIGNING_EMAIL_JOB_DEFINITION,
  SEND_TEAM_MEMBER_JOINED_EMAIL_JOB_DEFINITION,
  SEND_TEAM_MEMBER_LEFT_EMAIL_JOB_DEFINITION,
  SEAL_DOCUMENT_JOB_DEFINITION,
  SEAL_DOCUMENT_SWEEP_JOB_DEFINITION,
  SEND_SIGNING_REJECTION_EMAILS_JOB_DEFINITION,
  SEND_RECIPIENT_SIGNED_EMAIL_JOB_DEFINITION,
  SEND_ADMIN_RECIPIENT_REMOVED_EMAILS_JOB_DEFINITION,
  SEND_DOCUMENT_COMPLETED_EMAILS_JOB_DEFINITION,
  SEND_DOCUMENT_CANCELLED_EMAILS_JOB_DEFINITION,
  SEND_DOCUMENT_PENDING_EMAIL_JOB_DEFINITION,
  SEND_OWNER_RECIPIENT_EXPIRED_EMAIL_JOB_DEFINITION,
  EXPIRE_RECIPIENTS_SWEEP_JOB_DEFINITION,
  PROCESS_RECIPIENT_EXPIRED_JOB_DEFINITION,
  SEND_SIGNING_REMINDERS_SWEEP_JOB_DEFINITION,
  PROCESS_SIGNING_REMINDER_JOB_DEFINITION,
  CLEANUP_RATE_LIMITS_JOB_DEFINITION,
  CLEAN_UP_AI_ACCESS_JOB_DEFINITION,
  DELETE_FEEDBACK_FILES_JOB_DEFINITION,
  SEND_FEEDBACK_EMAIL_JOB_DEFINITION,
  EMPTY_FILES_TRASH_JOB_DEFINITION,
  CATEGORIZE_FILE_JOB_DEFINITION,
  CHECK_FILES_FOR_CATEGORY_JOB_DEFINITION,
  READ_FILE_TEXTS_JOB_DEFINITION,
  READ_UNREAD_PDFS_JOB_DEFINITION,
  REPORT_QUIET_ISSUES_JOB_DEFINITION,
  FOLLOW_CONTRACTS_AND_TENDERS_JOB_DEFINITION,
  DELETE_OLD_SEARCH_LOGS_JOB_DEFINITION,
  FIND_VENDOR_LOGO_JOB_DEFINITION,
  FIND_VENDOR_LOGOS_JOB_DEFINITION,
] as const);
