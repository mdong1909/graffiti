CREATE TABLE "VendorCommentReaction" (
	"commentId" text NOT NULL,
	"userId" integer NOT NULL,
	"emoji" text NOT NULL,
	"createdAt" timestamp (3) NOT NULL,
	CONSTRAINT "VendorCommentReaction_commentId_userId_emoji_pk" PRIMARY KEY("commentId","userId","emoji")
);
--> statement-breakpoint
CREATE TABLE "VendorComment" (
	"id" text PRIMARY KEY NOT NULL,
	"vendorId" text NOT NULL,
	"parentId" text,
	"authorId" integer NOT NULL,
	"text" text NOT NULL,
	"createdAt" timestamp (3) NOT NULL,
	"editedAt" timestamp (3)
);
--> statement-breakpoint
ALTER TABLE "VendorCommentReaction" ADD CONSTRAINT "VendorCommentReaction_commentId_VendorComment_id_fk" FOREIGN KEY ("commentId") REFERENCES "public"."VendorComment"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "VendorCommentReaction" ADD CONSTRAINT "VendorCommentReaction_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "VendorComment" ADD CONSTRAINT "VendorComment_vendorId_Vendor_id_fk" FOREIGN KEY ("vendorId") REFERENCES "public"."Vendor"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "VendorComment" ADD CONSTRAINT "VendorComment_parentId_VendorComment_id_fk" FOREIGN KEY ("parentId") REFERENCES "public"."VendorComment"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "VendorComment" ADD CONSTRAINT "VendorComment_authorId_user_id_fk" FOREIGN KEY ("authorId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "VendorComment_vendorId_createdAt_idx" ON "VendorComment" USING btree ("vendorId","createdAt");--> statement-breakpoint
CREATE INDEX "VendorComment_parentId_idx" ON "VendorComment" USING btree ("parentId");