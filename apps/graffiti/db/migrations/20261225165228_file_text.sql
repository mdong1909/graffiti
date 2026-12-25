ALTER TABLE "FileVersion" ADD COLUMN "text" text;--> statement-breakpoint
CREATE INDEX "FileVersion_text_idx" ON "FileVersion" USING gin (to_tsvector('simple', "text"));