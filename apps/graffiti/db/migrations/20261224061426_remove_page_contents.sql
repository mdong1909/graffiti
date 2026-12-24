-- void:allow-destructive
-- Sending drew the contents into the current file. A contract still out is sealed from the file as first uploaded, which
-- lacks them, so the drawn file takes its place. Signing with a certificate authority never starts from that file.
UPDATE "DocumentData" SET "initialData" = "DocumentData"."data"
FROM "EnvelopeItem", "Envelope"
WHERE "EnvelopeItem"."documentDataId" = "DocumentData"."id" AND "Envelope"."id" = "EnvelopeItem"."envelopeId"
	AND "Envelope"."status" = 'PENDING' AND "Envelope"."signatureLevel" NOT IN ('AES', 'QES')
	AND EXISTS (SELECT 1 FROM "EnvelopeContent" WHERE "EnvelopeContent"."envelopeItemId" = "EnvelopeItem"."id");--> statement-breakpoint
DROP TABLE "EnvelopeContent" CASCADE;--> statement-breakpoint
DROP TABLE "DataContent" CASCADE;
