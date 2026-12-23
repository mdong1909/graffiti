-- void:allow-destructive
ALTER TABLE "FileVersion" DROP CONSTRAINT "FileVersion_storageKey_unique";--> statement-breakpoint
ALTER TABLE "FileVersion" DROP CONSTRAINT "FileVersion_contentPageCount_check";--> statement-breakpoint
ALTER TABLE "FileVersion" ADD CONSTRAINT "FileVersion_contentPageCount_check" CHECK ("FileVersion"."kind" = 'SIGNED' OR "FileVersion"."contentPageCount" IS NULL);--> statement-breakpoint
DROP INDEX "FileVersion_fileId_idx";--> statement-breakpoint
INSERT INTO "File" ("id", "teamId", "uploadedById", "contentType", "name", "signedAt", "createdAt", "updatedAt")
SELECT 'file_' || md5(item."id"), envelope."teamId", envelope."userId", 'application/pdf', regexp_replace(item."title", '\.pdf$', '', 'i'),
	CASE WHEN envelope."status" = 'COMPLETED' THEN coalesce(envelope."completedAt", envelope."updatedAt") END, envelope."createdAt", now()
FROM "EnvelopeItem" item JOIN "Envelope" envelope ON envelope."id" = item."envelopeId"
WHERE item."fileId" IS NULL;--> statement-breakpoint
UPDATE "EnvelopeItem" SET "fileId" = 'file_' || md5("id") WHERE "fileId" IS NULL;--> statement-breakpoint
INSERT INTO "FileVersion" ("id", "fileId", "kind", "storageKey", "createdAt")
SELECT 'file_version_' || md5(item."id"), item."fileId", 'UPLOADED', data."initialData", file."createdAt"
FROM "EnvelopeItem" item JOIN "DocumentData" data ON data."id" = item."documentDataId" JOIN "File" file ON file."id" = item."fileId";--> statement-breakpoint
INSERT INTO "FileVersion" ("id", "fileId", "kind", "storageKey", "createdAt")
SELECT 'file_version_' || md5(item."id" || ':signed'), item."fileId", 'SIGNED', data."data", coalesce(envelope."completedAt", envelope."updatedAt")
FROM "EnvelopeItem" item JOIN "Envelope" envelope ON envelope."id" = item."envelopeId" JOIN "DocumentData" data ON data."id" = item."documentDataId"
WHERE envelope."status" = 'COMPLETED' AND data."data" <> data."initialData"
	AND NOT EXISTS (SELECT 1 FROM "FileVersion" version WHERE version."fileId" = item."fileId" AND version."kind" = 'SIGNED');--> statement-breakpoint
ALTER TABLE "EnvelopeItem" ALTER COLUMN "fileId" SET NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "FileVersion_fileId_storageKey_key" ON "FileVersion" USING btree ("fileId","storageKey");