-- Embed sessions were only ever allowed to sign. Delete them before dropping the flag, or
-- they would become full account sessions.
DELETE FROM "Session" WHERE "isEmbed" = true;

-- DropForeignKey
ALTER TABLE "EmbedSignature" DROP CONSTRAINT "EmbedSignature_organisationId_fkey";

-- AlterTable
ALTER TABLE "Session" DROP COLUMN "isEmbed";

-- DropTable
DROP TABLE "AuthHandoff";

-- DropTable
DROP TABLE "EmbedSignature";
