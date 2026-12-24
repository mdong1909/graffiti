import { sql } from "drizzle-orm";

import { db } from "../client";

/**
 * Puts back the columns `20261224064902_remove_signing_leftovers.sql` drops, for the tests of it and of the migrations
 * that ran before it.
 */
export const restoreEnvelopeTypes = async () => {
  for (const statement of STATEMENTS) {
    await db.execute(sql.raw(statement));
  }
};

const STATEMENTS = [
  `CREATE TYPE "EnvelopeType" AS ENUM('DOCUMENT', 'TEMPLATE')`,
  `CREATE TYPE "DocumentSource" AS ENUM('DOCUMENT', 'TEMPLATE', 'TEMPLATE_DIRECT_LINK')`,
  `CREATE TYPE "TemplateType" AS ENUM('PUBLIC', 'PRIVATE')`,
  `ALTER TABLE "Envelope"
    ADD COLUMN "type" "EnvelopeType" NOT NULL DEFAULT 'DOCUMENT',
    ADD COLUMN "source" "DocumentSource" NOT NULL DEFAULT 'DOCUMENT',
    ADD COLUMN "templateType" "TemplateType" NOT NULL DEFAULT 'PRIVATE',
    ADD COLUMN "publicTitle" text NOT NULL DEFAULT '',
    ADD COLUMN "publicDescription" text NOT NULL DEFAULT ''`,
  `CREATE INDEX "Envelope_type_idx" ON "Envelope" ("type")`,
  `ALTER TABLE "DocumentMeta" ADD COLUMN "language" text NOT NULL DEFAULT 'en'`,
  `ALTER TABLE "TeamGlobalSettings" ADD COLUMN "documentLanguage" text NOT NULL DEFAULT 'en'`,
];
