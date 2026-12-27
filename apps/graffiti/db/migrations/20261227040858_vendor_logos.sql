ALTER TABLE "Vendor" ADD COLUMN "logoImageId" text;--> statement-breakpoint
ALTER TABLE "Vendor" ADD COLUMN "logoWebsite" text;--> statement-breakpoint
ALTER TABLE "Vendor" ADD COLUMN "isLogoChosen" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "Vendor" ADD CONSTRAINT "Vendor_logoImageId_AvatarImage_id_fk" FOREIGN KEY ("logoImageId") REFERENCES "public"."AvatarImage"("id") ON DELETE set null ON UPDATE cascade;