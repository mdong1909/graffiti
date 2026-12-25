CREATE TABLE "TenderBid" (
	"id" text PRIMARY KEY NOT NULL,
	"inviteId" text NOT NULL,
	"storageKey" text NOT NULL,
	"fileName" text NOT NULL,
	"size" integer NOT NULL,
	"submittedAt" timestamp (3) with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "TenderInvite" (
	"id" text PRIMARY KEY NOT NULL,
	"tenderId" text NOT NULL,
	"vendorName" text NOT NULL,
	"email" text NOT NULL,
	"tokenHash" text NOT NULL,
	"sentAt" timestamp (3),
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Tender" (
	"id" text PRIMARY KEY NOT NULL,
	"teamId" integer NOT NULL,
	"createdById" integer NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"closesAt" timestamp (3) with time zone NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "TenderBid" ADD CONSTRAINT "TenderBid_inviteId_TenderInvite_id_fk" FOREIGN KEY ("inviteId") REFERENCES "public"."TenderInvite"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "TenderInvite" ADD CONSTRAINT "TenderInvite_tenderId_Tender_id_fk" FOREIGN KEY ("tenderId") REFERENCES "public"."Tender"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Tender" ADD CONSTRAINT "Tender_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Tender" ADD CONSTRAINT "Tender_createdById_user_id_fk" FOREIGN KEY ("createdById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE UNIQUE INDEX "TenderBid_inviteId_key" ON "TenderBid" USING btree ("inviteId");--> statement-breakpoint
CREATE UNIQUE INDEX "TenderInvite_tokenHash_key" ON "TenderInvite" USING btree ("tokenHash");--> statement-breakpoint
CREATE UNIQUE INDEX "TenderInvite_tenderId_email_key" ON "TenderInvite" USING btree ("tenderId",lower("email"));--> statement-breakpoint
CREATE INDEX "Tender_teamId_closesAt_idx" ON "Tender" USING btree ("teamId","closesAt");--> statement-breakpoint
-- A delete or update from inside another trigger is the team's or user's own, cascading.
-- `void db seed` drops the tables but not these functions, so they may already be here.
CREATE OR REPLACE FUNCTION "refuse_tender_change"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF pg_trigger_depth() > 1 THEN
		IF TG_OP = 'DELETE' THEN
			RETURN OLD;
		END IF;

		RETURN NEW;
	END IF;

	RAISE EXCEPTION 'Tenders cannot be changed or deleted';
END;
$$;--> statement-breakpoint
CREATE TRIGGER "Tender_refuse_change" BEFORE UPDATE OR DELETE ON "Tender" FOR EACH ROW EXECUTE FUNCTION "refuse_tender_change"();--> statement-breakpoint
-- Sending a new link changes only its hash and when it was sent. Another email or tender would hand over the bid.
CREATE TRIGGER "TenderInvite_refuse_change" BEFORE UPDATE OF "id", "tenderId", "vendorName", "email" OR DELETE ON "TenderInvite" FOR EACH ROW EXECUTE FUNCTION "refuse_tender_change"();--> statement-breakpoint
-- A bid can be sent and replaced until its tender closes, by the database's clock, and never after.
CREATE OR REPLACE FUNCTION "refuse_late_bid"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
	closes timestamptz;
BEGIN
	IF TG_OP = 'DELETE' THEN
		IF pg_trigger_depth() > 1 THEN
			RETURN OLD;
		END IF;

		RAISE EXCEPTION 'Bids cannot be deleted';
	END IF;

	IF TG_OP = 'UPDATE' AND (NEW."id" <> OLD."id" OR NEW."inviteId" <> OLD."inviteId") THEN
		RAISE EXCEPTION 'Bids cannot be moved to another vendor';
	END IF;

	SELECT t."closesAt" INTO closes
	FROM "TenderInvite" i JOIN "Tender" t ON t."id" = i."tenderId"
	WHERE i."id" = NEW."inviteId";

	IF closes <= clock_timestamp() THEN
		RAISE EXCEPTION 'This tender has closed' USING ERRCODE = 'TD001';
	END IF;

	RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "TenderBid_refuse_late" BEFORE INSERT OR UPDATE OR DELETE ON "TenderBid" FOR EACH ROW EXECUTE FUNCTION "refuse_late_bid"();
