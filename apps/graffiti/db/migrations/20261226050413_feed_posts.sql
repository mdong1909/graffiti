CREATE TABLE "FeedComment" (
	"id" text PRIMARY KEY NOT NULL,
	"postId" text NOT NULL,
	"authorId" integer NOT NULL,
	"text" text NOT NULL,
	"createdAt" timestamp (3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "FeedPostEvent" (
	"eventId" integer PRIMARY KEY NOT NULL,
	"postId" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "FeedPost" (
	"id" text PRIMARY KEY NOT NULL,
	"teamId" integer NOT NULL,
	"key" text NOT NULL,
	"thingType" text NOT NULL,
	"thingId" text,
	"activeAt" timestamp (3) NOT NULL,
	"activeById" integer
);
--> statement-breakpoint
CREATE TABLE "FeedReaction" (
	"postId" text NOT NULL,
	"userId" integer NOT NULL,
	"emoji" text NOT NULL,
	"createdAt" timestamp (3) NOT NULL,
	CONSTRAINT "FeedReaction_postId_userId_emoji_pk" PRIMARY KEY("postId","userId","emoji")
);
--> statement-breakpoint
CREATE TABLE "FeedRead" (
	"teamId" integer NOT NULL,
	"userId" integer NOT NULL,
	"readAt" timestamp (3) NOT NULL,
	CONSTRAINT "FeedRead_teamId_userId_pk" PRIMARY KEY("teamId","userId")
);
--> statement-breakpoint
ALTER TABLE "FeedComment" ADD CONSTRAINT "FeedComment_postId_FeedPost_id_fk" FOREIGN KEY ("postId") REFERENCES "public"."FeedPost"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FeedComment" ADD CONSTRAINT "FeedComment_authorId_user_id_fk" FOREIGN KEY ("authorId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FeedPostEvent" ADD CONSTRAINT "FeedPostEvent_eventId_Event_id_fk" FOREIGN KEY ("eventId") REFERENCES "public"."Event"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FeedPostEvent" ADD CONSTRAINT "FeedPostEvent_postId_FeedPost_id_fk" FOREIGN KEY ("postId") REFERENCES "public"."FeedPost"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FeedPost" ADD CONSTRAINT "FeedPost_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FeedReaction" ADD CONSTRAINT "FeedReaction_postId_FeedPost_id_fk" FOREIGN KEY ("postId") REFERENCES "public"."FeedPost"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FeedReaction" ADD CONSTRAINT "FeedReaction_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FeedRead" ADD CONSTRAINT "FeedRead_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FeedRead" ADD CONSTRAINT "FeedRead_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "FeedComment_postId_createdAt_idx" ON "FeedComment" USING btree ("postId","createdAt");--> statement-breakpoint
CREATE INDEX "FeedPostEvent_postId_idx" ON "FeedPostEvent" USING btree ("postId");--> statement-breakpoint
CREATE UNIQUE INDEX "FeedPost_teamId_key_key" ON "FeedPost" USING btree ("teamId","key");--> statement-breakpoint
CREATE INDEX "FeedPost_teamId_activeAt_id_idx" ON "FeedPost" USING btree ("teamId","activeAt","id");--> statement-breakpoint
-- The posts of what happened before there were posts, with the keys `src/tools/feed/post-key.ts` gives.
WITH dated AS (
	SELECT
		e.*,
		e."kind" IN ('files.uploaded', 'files.trashed', 'files.restored', 'equipment.added') AS "isAlbum",
		to_char(e."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE COALESCE(s."documentTimezone", 'Asia/Singapore'), 'YYYY-MM-DD') AS "day"
	FROM "Event" e
	JOIN "Team" t ON t."id" = e."teamId"
	JOIN "TeamGlobalSettings" s ON s."id" = t."teamGlobalSettingsId"
),
keyed AS (
	SELECT
		dated.*,
		CASE
			WHEN "thingType" = 'issue' THEN 'issue:' || "thingId"
			WHEN "isAlbum" THEN "kind" || ':' || COALESCE("actorId"::text, "actorEmail", '') || ':' || "day"
			ELSE "thingType" || ':' || "thingId" || ':' || "day"
		END AS "key"
	FROM dated
),
posts AS (
	INSERT INTO "FeedPost" ("id", "teamId", "key", "thingType", "thingId", "activeAt", "activeById")
	SELECT DISTINCT ON ("teamId", "key")
		'feed_post_' || substr(md5(random()::text || "id"::text), 1, 16),
		"teamId",
		"key",
		"thingType",
		CASE WHEN "isAlbum" THEN NULL ELSE "thingId" END,
		"createdAt",
		"actorId"
	FROM keyed
	ORDER BY "teamId", "key", "createdAt" DESC, "id" DESC
	RETURNING "id", "teamId", "key"
)
INSERT INTO "FeedPostEvent" ("eventId", "postId")
SELECT keyed."id", posts."id"
FROM keyed
JOIN posts ON posts."teamId" = keyed."teamId" AND posts."key" = keyed."key";
