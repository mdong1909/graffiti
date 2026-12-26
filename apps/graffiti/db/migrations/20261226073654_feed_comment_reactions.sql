CREATE TABLE "FeedCommentReaction" (
	"commentId" text NOT NULL,
	"postId" text NOT NULL,
	"userId" integer NOT NULL,
	"emoji" text NOT NULL,
	"createdAt" timestamp (3) NOT NULL,
	CONSTRAINT "FeedCommentReaction_commentId_userId_emoji_pk" PRIMARY KEY("commentId","userId","emoji")
);
--> statement-breakpoint
ALTER TABLE "FeedCommentReaction" ADD CONSTRAINT "FeedCommentReaction_postId_FeedPost_id_fk" FOREIGN KEY ("postId") REFERENCES "public"."FeedPost"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FeedCommentReaction" ADD CONSTRAINT "FeedCommentReaction_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "FeedCommentReaction_postId_idx" ON "FeedCommentReaction" USING btree ("postId");