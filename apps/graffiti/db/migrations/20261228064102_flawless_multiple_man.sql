ALTER TABLE "FileVersion" ADD COLUMN "sha256" text;--> statement-breakpoint
CREATE INDEX "FileVersion_sha256_idx" ON "FileVersion" USING btree ("sha256");