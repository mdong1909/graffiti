ALTER TABLE "Category" ADD COLUMN "monthlyInvoiceDefault" boolean DEFAULT false NOT NULL;--> statement-breakpoint
WITH candidates AS (
  SELECT "id", "estateId",
    lower(trim(regexp_replace("name", '\s+', ' ', 'g'))) = 'finance' AS exact
  FROM "Category"
  WHERE EXISTS (
    SELECT 1 FROM unnest(array_prepend("name", "aliases")) AS term
    WHERE lower(trim(term)) = 'finance'
  )
), destinations AS (
  SELECT "id", exact,
    count(*) OVER (PARTITION BY "estateId") AS matches
  FROM candidates
)
UPDATE "Category" SET "monthlyInvoiceDefault" = true
WHERE "id" IN (SELECT "id" FROM destinations WHERE exact OR matches = 1);
