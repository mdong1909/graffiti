CREATE TABLE "Notification" (
	"id" serial PRIMARY KEY NOT NULL,
	"teamId" integer NOT NULL,
	"userId" integer NOT NULL,
	"kind" text NOT NULL,
	"actorId" integer,
	"actorName" text,
	"thingId" text NOT NULL,
	"sourceId" text,
	"data" jsonb NOT NULL,
	"at" timestamp (3) NOT NULL,
	"readAt" timestamp (3)
);
--> statement-breakpoint
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "Notification_userId_at_idx" ON "Notification" USING btree ("userId","at");--> statement-breakpoint
CREATE INDEX "Notification_sourceId_idx" ON "Notification" USING btree ("sourceId");--> statement-breakpoint
-- What tells whoever opened a tender that it closed is written when it opens. The ones already open need theirs.
INSERT INTO "Notification" ("teamId", "userId", "kind", "thingId", "data", "at")
SELECT "teamId", "createdById", 'tenders.closed', "id", jsonb_build_object('title', "title"), "closesAt" AT TIME ZONE 'UTC'
FROM "Tender"
WHERE "closesAt" > now();
