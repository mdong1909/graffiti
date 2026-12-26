ALTER TABLE "FeedPostEvent" ADD COLUMN "data" jsonb;--> statement-breakpoint
-- Takes out of home what is no longer posted there (`isPosted: false` in the tools' `events.ts`), and comments on issues
-- that were deleted. The events themselves stay. A post that would be left empty is kept if anyone reacted to it or
-- commented on it, so nothing people wrote is lost.
WITH hidden AS (
	SELECT pe."eventId", pe."postId"
	FROM "FeedPostEvent" pe
	JOIN "Event" e ON e."id" = pe."eventId"
	LEFT JOIN "IssueComment" c ON e."kind" = 'issues.commented' AND c."id" = e."data" ->> 'commentId'
	WHERE e."kind" IN ('files.trashed', 'files.restored', 'tenders.resent', 'issues.quiet', 'map.imported', 'map.replaced', 'files.replaced', 'files.ended', 'esignature.signerReplaced')
		OR c."deletedAt" IS NOT NULL
)
DELETE FROM "FeedPostEvent" pe
USING hidden
WHERE pe."eventId" = hidden."eventId"
	AND (
		EXISTS (
			SELECT 1
			FROM "FeedPostEvent" other
			WHERE other."postId" = hidden."postId"
				AND other."eventId" NOT IN (SELECT "eventId" FROM hidden)
		)
		OR (
			NOT EXISTS (SELECT 1 FROM "FeedReaction" r WHERE r."postId" = hidden."postId")
			AND NOT EXISTS (SELECT 1 FROM "FeedComment" c WHERE c."postId" = hidden."postId")
		)
	);--> statement-breakpoint
DELETE FROM "FeedPost" p
WHERE NOT EXISTS (SELECT 1 FROM "FeedPostEvent" pe WHERE pe."postId" = p."id");--> statement-breakpoint
-- Back to the last thing that's left in each, as `resetActive` does.
UPDATE "FeedPost" p
SET "activeAt" = last."at", "activeById" = last."byId"
FROM (
	SELECT DISTINCT ON ("postId") "postId", "at", "byId"
	FROM (
		SELECT pe."postId", e."createdAt" AS "at", e."actorId" AS "byId", e."id" AS "eventId"
		FROM "FeedPostEvent" pe
		JOIN "Event" e ON e."id" = pe."eventId"
		UNION ALL
		SELECT c."postId", c."createdAt", c."authorId", 0
		FROM "FeedComment" c
	) activity
	ORDER BY "postId", "at" DESC, "eventId" DESC
) last
WHERE last."postId" = p."id"
	AND (p."activeAt", p."activeById") IS DISTINCT FROM (last."at", last."byId");
