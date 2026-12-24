CREATE TABLE "Event" (
	"id" serial PRIMARY KEY NOT NULL,
	"teamId" integer NOT NULL,
	"kind" text NOT NULL,
	"actorId" integer,
	"actorName" text,
	"actorEmail" text,
	"thingType" text NOT NULL,
	"thingId" text NOT NULL,
	"data" jsonb NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "Event" ADD CONSTRAINT "Event_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "Event_teamId_createdAt_id_idx" ON "Event" USING btree ("teamId","createdAt","id");--> statement-breakpoint
-- What happened stays as it was written. A delete from inside another trigger is the team's own, cascading.
-- `void db seed` drops the tables but not this function, so it may already be here.
CREATE OR REPLACE FUNCTION "refuse_event_change"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF TG_OP = 'DELETE' AND pg_trigger_depth() > 1 THEN
		RETURN OLD;
	END IF;

	RAISE EXCEPTION 'Events cannot be changed or deleted';
END;
$$;--> statement-breakpoint
CREATE TRIGGER "Event_refuse_change" BEFORE UPDATE OR DELETE ON "Event" FOR EACH ROW EXECUTE FUNCTION "refuse_event_change"();--> statement-breakpoint
-- What happened before there were events, from the files and the signing history. Titles are today's.
INSERT INTO "Event" ("teamId", "kind", "actorId", "actorName", "actorEmail", "thingType", "thingId", "data", "createdAt")
SELECT past.* FROM (
	SELECT f."teamId", 'files.uploaded' AS "kind", u."id" AS "actorId", u."name" AS "actorName", u."email" AS "actorEmail", 'file' AS "thingType", f."id" AS "thingId", jsonb_build_object('title', f."name") AS "data", f."createdAt"
	FROM "File" f JOIN "user" u ON u."id" = f."uploadedById"
	UNION ALL
	SELECT f."teamId", 'files.ended', u."id", u."name", u."email", 'file', f."id", jsonb_build_object('title', f."name"), f."endedAt"
	FROM "File" f JOIN "user" u ON u."id" = f."endedById"
	UNION ALL
	SELECT f."teamId", 'files.trashed', u."id", u."name", u."email", 'file', f."id", jsonb_build_object('title', f."name"), f."deletedAt"
	FROM "File" f JOIN "user" u ON u."id" = f."deletedById"
	UNION ALL
	SELECT e."teamId", 'esignature.sent', l."userId", l."name", l."email", 'contract', e."id",
		jsonb_build_object('title', e."title", 'signerCount', (SELECT count(*) FROM "Recipient" r WHERE r."envelopeId" = e."id" AND r."role" = 'SIGNER')), l."createdAt"
	FROM "DocumentAuditLog" l JOIN "Envelope" e ON e."id" = l."envelopeId" WHERE l."type" = 'DOCUMENT_SENT'
	UNION ALL
	SELECT e."teamId", 'esignature.signed', l."userId", l."name", l."email", 'contract', e."id", jsonb_build_object('title', e."title"), l."createdAt"
	FROM "DocumentAuditLog" l JOIN "Envelope" e ON e."id" = l."envelopeId" WHERE l."type" = 'DOCUMENT_RECIPIENT_COMPLETED'
	UNION ALL
	SELECT e."teamId", 'esignature.refused', l."userId", l."name", l."email", 'contract', e."id",
		jsonb_build_object('title', e."title", 'reason', coalesce(l."data"->>'reason', '')), l."createdAt"
	FROM "DocumentAuditLog" l JOIN "Envelope" e ON e."id" = l."envelopeId" WHERE l."type" = 'DOCUMENT_RECIPIENT_REJECTED'
	UNION ALL
	SELECT e."teamId", 'esignature.cancelled', l."userId", l."name", l."email", 'contract', e."id",
		jsonb_build_object('title', e."title", 'reason', nullif(trim(l."data"->>'reason'), '')), l."createdAt"
	FROM "DocumentAuditLog" l JOIN "Envelope" e ON e."id" = l."envelopeId" WHERE l."type" = 'DOCUMENT_CANCELLED'
	UNION ALL
	SELECT e."teamId", 'esignature.signerReplaced', l."userId", l."name", l."email", 'contract', e."id",
		jsonb_build_object(
			'title', e."title",
			'from', coalesce(nullif(l."data"->>'previousRecipientName', ''), l."data"->>'previousRecipientEmail', ''),
			'to', coalesce(nullif(l."data"->>'recipientName', ''), l."data"->>'recipientEmail', '')
		), l."createdAt"
	FROM "DocumentAuditLog" l JOIN "Envelope" e ON e."id" = l."envelopeId" WHERE l."type" = 'RECIPIENT_REPLACED'
	UNION ALL
	-- Sealing again logs it again, and a refused contract is sealed too.
	SELECT e."teamId", 'esignature.completed', NULL, NULL, NULL, 'contract', e."id", jsonb_build_object('title', e."title"), min(l."createdAt")
	FROM "DocumentAuditLog" l JOIN "Envelope" e ON e."id" = l."envelopeId"
	WHERE l."type" = 'DOCUMENT_COMPLETED' AND l."data"->>'isRejected' IS DISTINCT FROM 'true'
	GROUP BY e."id"
) AS past
ORDER BY past."createdAt";
