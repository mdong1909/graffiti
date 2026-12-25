ALTER TABLE "TenderBid" ADD COLUMN "sha256" text;--> statement-breakpoint
ALTER TABLE "TenderBid" ADD COLUMN "uen" text;--> statement-breakpoint
ALTER TABLE "TenderBid" ADD COLUMN "acraName" text;--> statement-breakpoint
ALTER TABLE "TenderBid" ADD COLUMN "acraStatus" text;--> statement-breakpoint
ALTER TABLE "TenderInvite" ADD COLUMN "declinedAt" timestamp (3);