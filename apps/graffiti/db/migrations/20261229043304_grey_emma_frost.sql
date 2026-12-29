CREATE TABLE "IssueReference" (
	"id" text PRIMARY KEY NOT NULL,
	"issueId" text NOT NULL,
	"mentionedId" text NOT NULL,
	"commentId" text
);
--> statement-breakpoint
ALTER TABLE "IssueReference" ADD CONSTRAINT "IssueReference_issueId_Issue_id_fk" FOREIGN KEY ("issueId") REFERENCES "public"."Issue"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IssueReference" ADD CONSTRAINT "IssueReference_mentionedId_Issue_id_fk" FOREIGN KEY ("mentionedId") REFERENCES "public"."Issue"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IssueReference" ADD CONSTRAINT "IssueReference_commentId_IssueComment_id_fk" FOREIGN KEY ("commentId") REFERENCES "public"."IssueComment"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "IssueReference_issueId_idx" ON "IssueReference" USING btree ("issueId");--> statement-breakpoint
CREATE INDEX "IssueReference_mentionedId_idx" ON "IssueReference" USING btree ("mentionedId");--> statement-breakpoint
CREATE INDEX "IssueReference_commentId_idx" ON "IssueReference" USING btree ("commentId");--> statement-breakpoint
-- What people wrote before this names issues too. It reads numbers as `splitIssueReferences` does.
INSERT INTO "IssueReference" ("id", "issueId", "mentionedId", "commentId")
SELECT 'issue_reference_' || substr(translate(md5(random()::text || named."issueId" || mentioned."id"), '0123456789', 'hiklmnorst'), 1, 16), named."issueId", mentioned."id", named."commentId"
FROM (
	SELECT DISTINCT written."estateId", written."issueId", written."commentId", (regexp_matches(written."text", '(?<![[:alnum:]_#&/])#([1-9][0-9]{0,8})(?![[:alnum:]_]|[-‐‑–/.,][0-9])', 'g'))[1]::integer AS "number"
	FROM (
		SELECT "Issue"."estateId", "Issue"."id" AS "issueId", NULL::text AS "commentId", "Issue"."description" AS "text" FROM "Issue"
		UNION ALL
		SELECT "Issue"."estateId", "Issue"."id", "IssueComment"."id", (
			SELECT "IssueCommentText"."text" FROM "IssueCommentText" WHERE "IssueCommentText"."commentId" = "IssueComment"."id" ORDER BY "IssueCommentText"."createdAt" DESC LIMIT 1
		)
		FROM "IssueComment" INNER JOIN "Issue" ON "Issue"."id" = "IssueComment"."issueId"
		WHERE "IssueComment"."deletedAt" IS NULL
	) AS written
) AS named
INNER JOIN "Issue" AS mentioned ON mentioned."estateId" = named."estateId" AND mentioned."number" = named."number" AND mentioned."id" <> named."issueId";
