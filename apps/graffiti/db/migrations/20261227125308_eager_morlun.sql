ALTER TABLE "Category" ADD COLUMN "filingRules" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "Category" ADD COLUMN "rulesEnabled" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "FileCategory" ADD COLUMN "example" text;--> statement-breakpoint
ALTER TABLE "FileCategory" ADD COLUMN "decidedAt" timestamp (3);--> statement-breakpoint
ALTER TABLE "File" ADD COLUMN "brokerId" text;--> statement-breakpoint
ALTER TABLE "File" ADD COLUMN "brokerSetBy" "FiledValueSetBy";--> statement-breakpoint
ALTER TABLE "File" ADD COLUMN "filingPattern" text;--> statement-breakpoint
ALTER TABLE "File" ADD COLUMN "filingNotes" text;--> statement-breakpoint
ALTER TABLE "File" ADD CONSTRAINT "File_brokerId_Vendor_id_fk" FOREIGN KEY ("brokerId") REFERENCES "public"."Vendor"("id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "File_brokerId_idx" ON "File" USING btree ("brokerId");