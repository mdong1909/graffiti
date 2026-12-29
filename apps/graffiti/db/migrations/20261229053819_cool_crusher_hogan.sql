CREATE TABLE "ProjectVendor" (
	"projectId" text NOT NULL,
	"vendorId" text NOT NULL,
	"addedAt" timestamp (3) NOT NULL,
	"addedById" integer NOT NULL,
	"endedAt" timestamp (3),
	CONSTRAINT "ProjectVendor_projectId_vendorId_pk" PRIMARY KEY("projectId","vendorId")
);
--> statement-breakpoint
CREATE TABLE "Project" (
	"id" text PRIMARY KEY NOT NULL,
	"estateId" integer NOT NULL,
	"name" text NOT NULL,
	"createdById" integer NOT NULL,
	"createdAt" timestamp (3) NOT NULL,
	"closedAt" timestamp (3),
	CONSTRAINT "Project_id_estateId_key" UNIQUE("id","estateId")
);
--> statement-breakpoint
ALTER TABLE "Issue" ADD COLUMN "projectId" text;--> statement-breakpoint
ALTER TABLE "ProjectVendor" ADD CONSTRAINT "ProjectVendor_projectId_Project_id_fk" FOREIGN KEY ("projectId") REFERENCES "public"."Project"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "ProjectVendor" ADD CONSTRAINT "ProjectVendor_vendorId_Vendor_id_fk" FOREIGN KEY ("vendorId") REFERENCES "public"."Vendor"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "ProjectVendor" ADD CONSTRAINT "ProjectVendor_addedById_user_id_fk" FOREIGN KEY ("addedById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Project" ADD CONSTRAINT "Project_estateId_Estate_id_fk" FOREIGN KEY ("estateId") REFERENCES "public"."Estate"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Project" ADD CONSTRAINT "Project_createdById_user_id_fk" FOREIGN KEY ("createdById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "ProjectVendor_vendorId_idx" ON "ProjectVendor" USING btree ("vendorId");--> statement-breakpoint
CREATE INDEX "Project_estateId_idx" ON "Project" USING btree ("estateId");--> statement-breakpoint
ALTER TABLE "Issue" ADD CONSTRAINT "Issue_project_fkey" FOREIGN KEY ("projectId","estateId") REFERENCES "public"."Project"("id","estateId") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "Issue_projectId_idx" ON "Issue" USING btree ("projectId");