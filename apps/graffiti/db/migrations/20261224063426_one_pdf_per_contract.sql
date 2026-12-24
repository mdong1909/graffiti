-- void:allow-destructive
-- A contract holds one PDF. One with several becomes a contract per PDF, with the same people, settings and history.
CREATE TABLE "_SplitItem" AS
SELECT
	"item"."id" AS "itemId",
	"item"."title",
	"item"."envelopeId" AS "oldEnvelopeId",
	'envelope_' || translate(substr(replace(gen_random_uuid()::text, '-', ''), 17), '0123456789', 'klmnorstuv') AS "newEnvelopeId",
	gen_random_uuid()::text AS "newDocumentMetaId"
FROM (
	SELECT *, row_number() OVER (PARTITION BY "envelopeId" ORDER BY "order", "id") AS "position" FROM "EnvelopeItem"
) "item"
WHERE "item"."position" > 1;--> statement-breakpoint
CREATE TABLE "_SplitRecipient" AS
SELECT
	"split"."newEnvelopeId",
	"recipient"."id" AS "oldId",
	nextval(pg_get_serial_sequence('"Recipient"', 'id'))::integer AS "newId"
FROM "_SplitItem" "split"
JOIN "Recipient" "recipient" ON "recipient"."envelopeId" = "split"."oldEnvelopeId";--> statement-breakpoint
INSERT INTO "DocumentMeta" ("id", "message", "timezone", "dateFormat", "signingOrder", "language", "distributionMethod")
SELECT "split"."newDocumentMetaId", "meta"."message", "meta"."timezone", "meta"."dateFormat", "meta"."signingOrder", "meta"."language", "meta"."distributionMethod"
FROM "_SplitItem" "split"
JOIN "Envelope" "envelope" ON "envelope"."id" = "split"."oldEnvelopeId"
JOIN "DocumentMeta" "meta" ON "meta"."id" = "envelope"."documentMetaId";--> statement-breakpoint
INSERT INTO "Envelope" ("id", "type", "createdAt", "updatedAt", "completedAt", "deletedAt", "title", "status", "source", "qrToken", "signatureLevel", "authOptions", "formValues", "templateType", "publicTitle", "publicDescription", "userId", "teamId", "documentMetaId")
SELECT
	"split"."newEnvelopeId", "envelope"."type", "envelope"."createdAt", "envelope"."updatedAt", "envelope"."completedAt", "envelope"."deletedAt",
	"envelope"."title" || ' - ' || "split"."title",
	"envelope"."status", "envelope"."source",
	CASE WHEN "envelope"."qrToken" IS NOT NULL THEN 'qr_' || replace(gen_random_uuid()::text, '-', '') END,
	"envelope"."signatureLevel", "envelope"."authOptions", "envelope"."formValues", "envelope"."templateType", "envelope"."publicTitle", "envelope"."publicDescription", "envelope"."userId", "envelope"."teamId",
	"split"."newDocumentMetaId"
FROM "_SplitItem" "split"
JOIN "Envelope" "envelope" ON "envelope"."id" = "split"."oldEnvelopeId";--> statement-breakpoint
INSERT INTO "Recipient" ("id", "envelopeId", "userId", "email", "name", "token", "documentDeletedAt", "expiresAt", "expirationNotifiedAt", "sentAt", "signedAt", "lastReminderSentAt", "nextReminderAt", "reminderCount", "authOptions", "signingOrder", "rejectionReason", "role", "readStatus", "signingStatus", "sendStatus")
SELECT
	"split"."newId", "split"."newEnvelopeId", "recipient"."userId", "recipient"."email", "recipient"."name",
	replace(gen_random_uuid()::text, '-', ''),
	"recipient"."documentDeletedAt", "recipient"."expiresAt", "recipient"."expirationNotifiedAt", "recipient"."sentAt", "recipient"."signedAt", "recipient"."lastReminderSentAt", "recipient"."nextReminderAt", "recipient"."reminderCount", "recipient"."authOptions", "recipient"."signingOrder", "recipient"."rejectionReason", "recipient"."role", "recipient"."readStatus", "recipient"."signingStatus", "recipient"."sendStatus"
FROM "_SplitRecipient" "split"
JOIN "Recipient" "recipient" ON "recipient"."id" = "split"."oldId";--> statement-breakpoint
INSERT INTO "DocumentAuditLog" ("id", "envelopeId", "createdAt", "type", "data", "name", "email", "userId", "userAgent", "ipAddress")
SELECT
	gen_random_uuid()::text, "split"."newEnvelopeId", "log"."createdAt", "log"."type",
	"log"."data"
		|| CASE WHEN "recipient"."newId" IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('recipientId', "recipient"."newId") END
		|| CASE WHEN "field"."newId" IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('fieldRecipientId', "field"."newId") END,
	"log"."name", "log"."email", "log"."userId", "log"."userAgent", "log"."ipAddress"
FROM "_SplitItem" "split"
JOIN "DocumentAuditLog" "log" ON "log"."envelopeId" = "split"."oldEnvelopeId"
LEFT JOIN "_SplitRecipient" "recipient" ON "recipient"."newEnvelopeId" = "split"."newEnvelopeId" AND "recipient"."oldId"::text = "log"."data" ->> 'recipientId'
LEFT JOIN "_SplitRecipient" "field" ON "field"."newEnvelopeId" = "split"."newEnvelopeId" AND "field"."oldId"::text = "log"."data" ->> 'fieldRecipientId';--> statement-breakpoint
UPDATE "Signature" SET "recipientId" = "recipient"."newId"
FROM "Field" "field", "_SplitItem" "split", "_SplitRecipient" "recipient"
WHERE "Signature"."fieldId" = "field"."id"
	AND "field"."envelopeItemId" = "split"."itemId"
	AND "recipient"."newEnvelopeId" = "split"."newEnvelopeId"
	AND "recipient"."oldId" = "Signature"."recipientId";--> statement-breakpoint
UPDATE "Field" SET "envelopeId" = "split"."newEnvelopeId", "recipientId" = "recipient"."newId"
FROM "_SplitItem" "split", "_SplitRecipient" "recipient"
WHERE "Field"."envelopeItemId" = "split"."itemId"
	AND "recipient"."newEnvelopeId" = "split"."newEnvelopeId"
	AND "recipient"."oldId" = "Field"."recipientId";--> statement-breakpoint
UPDATE "EnvelopeItem" SET "envelopeId" = "split"."newEnvelopeId"
FROM "_SplitItem" "split"
WHERE "EnvelopeItem"."id" = "split"."itemId";--> statement-breakpoint
-- A signing session under way at the certificate provider covers every PDF, so its signer starts again.
DELETE FROM "CscSession" WHERE "envelopeId" IN (SELECT "oldEnvelopeId" FROM "_SplitItem");--> statement-breakpoint
DROP TABLE "_SplitRecipient";--> statement-breakpoint
DROP TABLE "_SplitItem";--> statement-breakpoint
DROP INDEX "EnvelopeItem_envelopeId_idx";--> statement-breakpoint
ALTER TABLE "EnvelopeItem" DROP COLUMN "order";--> statement-breakpoint
ALTER TABLE "EnvelopeItem" ADD CONSTRAINT "EnvelopeItem_envelopeId_key" UNIQUE("envelopeId");--> statement-breakpoint
-- The certificate now holds the history, so it stays on where either was.
UPDATE "TeamGlobalSettings" SET "includeSigningCertificate" = true WHERE "includeAuditLog";--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" DROP COLUMN "includeAuditLog";
