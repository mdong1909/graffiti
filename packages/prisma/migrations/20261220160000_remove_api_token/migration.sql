-- DropForeignKey
ALTER TABLE "ApiToken" DROP CONSTRAINT "ApiToken_teamId_fkey";

-- DropForeignKey
ALTER TABLE "ApiToken" DROP CONSTRAINT "ApiToken_userId_fkey";

-- DropTable
DROP TABLE "ApiToken";

-- DropEnum
DROP TYPE "ApiTokenAlgorithm";
