-- void:allow-destructive
ALTER TABLE "DocumentMeta" DROP COLUMN "subject";--> statement-breakpoint
ALTER TABLE "DocumentMeta" DROP COLUMN "typedSignatureEnabled";--> statement-breakpoint
ALTER TABLE "DocumentMeta" DROP COLUMN "uploadSignatureEnabled";--> statement-breakpoint
ALTER TABLE "DocumentMeta" DROP COLUMN "drawSignatureEnabled";--> statement-breakpoint
ALTER TABLE "DocumentMeta" DROP COLUMN "emailSettings";--> statement-breakpoint
ALTER TABLE "DocumentMeta" DROP COLUMN "emailReplyTo";--> statement-breakpoint
ALTER TABLE "DocumentMeta" DROP COLUMN "envelopeExpirationPeriod";--> statement-breakpoint
ALTER TABLE "DocumentMeta" DROP COLUMN "reminderSettings";--> statement-breakpoint
ALTER TABLE "DocumentMeta" DROP COLUMN "allowDocumentRejection";--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" DROP COLUMN "allowDocumentRejection";--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" DROP COLUMN "typedSignatureEnabled";--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" DROP COLUMN "uploadSignatureEnabled";--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" DROP COLUMN "drawSignatureEnabled";--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" DROP COLUMN "emailReplyTo";--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" DROP COLUMN "emailDocumentSettings";--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" DROP COLUMN "envelopeExpirationPeriod";--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" DROP COLUMN "reminderSettings";