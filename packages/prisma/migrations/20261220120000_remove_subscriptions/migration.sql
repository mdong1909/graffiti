-- DropForeignKey
ALTER TABLE "Subscription" DROP CONSTRAINT "Subscription_organisationId_fkey";

-- DropIndex
DROP INDEX "Organisation_customerId_key";

-- AlterTable
ALTER TABLE "Organisation" DROP COLUMN "customerId";

-- DropTable
DROP TABLE "Subscription";

-- DropEnum
DROP TYPE "SubscriptionStatus";
