-- Drafts, templates and documents out for signing whose sender's account is off or whose membership has ended: nobody
-- can sign them until someone else is the sender. They go to whom `moveOpenEnvelopes` gives them now: the owner, or
-- else the admin who has been a member the longest. A team without an active admin keeps them as they are.
WITH "moved" AS (
	SELECT "Envelope"."id", "Envelope"."type", "Envelope"."documentMetaId", "sender"."name" AS "previousName",
		"sender"."email" AS "previousEmail", "successor"."id" AS "newId", "successor"."name" AS "newName",
		"successor"."email" AS "newEmail"
	FROM "Envelope"
	INNER JOIN "user" AS "sender" ON "sender"."id" = "Envelope"."userId"
	INNER JOIN LATERAL (
		SELECT "user"."id", "user"."name", "user"."email"
		FROM "TeamMember"
		INNER JOIN "user" ON "user"."id" = "TeamMember"."userId"
		INNER JOIN "Team" ON "Team"."id" = "TeamMember"."teamId"
		WHERE "TeamMember"."teamId" = "Envelope"."teamId"
			AND "TeamMember"."role" = 'ADMIN'
			AND "TeamMember"."endedAt" IS NULL
			AND "user"."banned" IS NOT TRUE
		ORDER BY ("Team"."ownerUserId" = "user"."id") DESC, "TeamMember"."createdAt", "user"."id"
		LIMIT 1
	) AS "successor" ON true
	WHERE "Envelope"."status" IN ('DRAFT', 'PENDING')
		AND ("sender"."banned" IS TRUE OR EXISTS (
			SELECT 1 FROM "TeamMember"
			WHERE "TeamMember"."teamId" = "Envelope"."teamId"
				AND "TeamMember"."userId" = "sender"."id"
				AND "TeamMember"."endedAt" IS NOT NULL
		))
), "changed" AS (
	UPDATE "Envelope" SET "userId" = "moved"."newId"
	FROM "moved"
	WHERE "Envelope"."id" = "moved"."id"
), "replies" AS (
	UPDATE "DocumentMeta" SET "emailReplyTo" = NULL
	FROM "moved"
	WHERE "DocumentMeta"."id" = "moved"."documentMetaId"
		AND lower("DocumentMeta"."emailReplyTo") = lower("moved"."previousEmail")
)
INSERT INTO "DocumentAuditLog" ("id", "envelopeId", "type", "data")
SELECT gen_random_uuid()::text, "id", 'DOCUMENT_SENDER_CHANGED', jsonb_build_object(
	'previousSenderName', coalesce("previousName", ''),
	'previousSenderEmail', "previousEmail",
	'senderName', coalesce("newName", ''),
	'senderEmail', "newEmail"
)
FROM "moved"
WHERE "type" = 'DOCUMENT';
