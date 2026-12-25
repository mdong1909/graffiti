CREATE TABLE "EstateMap" (
	"id" text PRIMARY KEY NOT NULL,
	"teamId" integer NOT NULL,
	"drawing" jsonb NOT NULL,
	"importedById" integer NOT NULL,
	"importedAt" timestamp (3) NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "MapPin" (
	"id" text PRIMARY KEY NOT NULL,
	"mapId" text NOT NULL,
	"kind" text NOT NULL,
	"name" text,
	"note" text,
	"floorId" text NOT NULL,
	"x" double precision NOT NULL,
	"y" double precision NOT NULL,
	"placeId" text,
	"level" integer,
	"facing" double precision,
	"createdById" integer NOT NULL,
	"updatedById" integer NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "EstateMap" ADD CONSTRAINT "EstateMap_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EstateMap" ADD CONSTRAINT "EstateMap_importedById_user_id_fk" FOREIGN KEY ("importedById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "MapPin" ADD CONSTRAINT "MapPin_mapId_EstateMap_id_fk" FOREIGN KEY ("mapId") REFERENCES "public"."EstateMap"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "MapPin" ADD CONSTRAINT "MapPin_createdById_user_id_fk" FOREIGN KEY ("createdById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "MapPin" ADD CONSTRAINT "MapPin_updatedById_user_id_fk" FOREIGN KEY ("updatedById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE UNIQUE INDEX "EstateMap_teamId_key" ON "EstateMap" USING btree ("teamId");--> statement-breakpoint
CREATE INDEX "MapPin_mapId_idx" ON "MapPin" USING btree ("mapId");