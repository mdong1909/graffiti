/**
 * The jobs `crons/` start, by name. Each file in `crons/` uses one of these, and the unit test checks
 * that every name is a job the registry knows.
 */
export const CRON_JOB_NAMES = {
  expireRecipientsSweep: "internal.expire-recipients-sweep",
  sealDocumentSweep: "internal.seal-document-sweep",
  sendSigningRemindersSweep: "internal.send-signing-reminders-sweep",
  cleanupRateLimits: "internal.cleanup-rate-limits",
  cleanUpAiAccess: "internal.clean-up-ai-access",
  deleteFeedbackFiles: "internal.delete-feedback-files",
  emptyFilesTrash: "internal.empty-files-trash",
  readFileTexts: "internal.read-file-texts",
  readUnreadPdfs: "internal.read-unread-pdfs",
  deleteOldSearchLogs: "internal.delete-old-search-logs",
  reportQuietIssues: "internal.report-quiet-issues",
  findVendorLogos: "internal.find-vendor-logos",
  followContractsAndTenders: "internal.follow-contracts-and-tenders",
} as const;
