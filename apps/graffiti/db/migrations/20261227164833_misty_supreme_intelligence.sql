CREATE TABLE "TagDecision" (
	"estateId" integer NOT NULL,
	"kind" text NOT NULL,
	"recordId" text NOT NULL,
	"categoryId" text NOT NULL,
	"applied" boolean NOT NULL,
	"tenderId" text,
	"pinId" text,
	"mapId" text,
	CONSTRAINT "TagDecision_estateId_kind_recordId_categoryId_pk" PRIMARY KEY("estateId","kind","recordId","categoryId"),
	CONSTRAINT "TagDecision_target_check" CHECK (num_nonnulls("TagDecision"."tenderId","TagDecision"."pinId","TagDecision"."mapId")=1 and case "TagDecision"."kind" when 'Tenders' then "TagDecision"."tenderId" is not distinct from "TagDecision"."recordId" when 'Map' then "TagDecision"."pinId" is not distinct from "TagDecision"."recordId" or "TagDecision"."mapId" is not null else false end)
);
--> statement-breakpoint
ALTER TABLE "TagDecision" ADD CONSTRAINT "TagDecision_estateId_Estate_id_fk" FOREIGN KEY ("estateId") REFERENCES "public"."Estate"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "TagDecision" ADD CONSTRAINT "TagDecision_categoryId_Category_id_fk" FOREIGN KEY ("categoryId") REFERENCES "public"."Category"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "TagDecision" ADD CONSTRAINT "TagDecision_tenderId_Tender_id_fk" FOREIGN KEY ("tenderId") REFERENCES "public"."Tender"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "TagDecision" ADD CONSTRAINT "TagDecision_pinId_MapPin_id_fk" FOREIGN KEY ("pinId") REFERENCES "public"."MapPin"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "TagDecision" ADD CONSTRAINT "TagDecision_mapId_EstateMap_id_fk" FOREIGN KEY ("mapId") REFERENCES "public"."EstateMap"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "TagDecision_categoryId_idx" ON "TagDecision" USING btree ("categoryId");