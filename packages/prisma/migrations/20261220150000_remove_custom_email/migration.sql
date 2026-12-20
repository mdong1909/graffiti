/*
  Warnings:

  - You are about to drop the column `emailId` on the `DocumentMeta` table. All the data in the column will be lost.
  - You are about to drop the column `emailTransportId` on the `OrganisationClaim` table. All the data in the column will be lost.
  - You are about to drop the column `emailId` on the `OrganisationGlobalSettings` table. All the data in the column will be lost.
  - You are about to drop the column `emailTransportId` on the `SubscriptionClaim` table. All the data in the column will be lost.
  - You are about to drop the column `emailId` on the `TeamGlobalSettings` table. All the data in the column will be lost.
  - You are about to drop the `EmailDomain` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `EmailTransport` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `OrganisationEmail` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "EmailDomain" DROP CONSTRAINT "EmailDomain_organisationId_fkey";

-- DropForeignKey
ALTER TABLE "OrganisationClaim" DROP CONSTRAINT "OrganisationClaim_emailTransportId_fkey";

-- DropForeignKey
ALTER TABLE "OrganisationEmail" DROP CONSTRAINT "OrganisationEmail_emailDomainId_fkey";

-- DropForeignKey
ALTER TABLE "OrganisationEmail" DROP CONSTRAINT "OrganisationEmail_organisationId_fkey";

-- DropForeignKey
ALTER TABLE "OrganisationGlobalSettings" DROP CONSTRAINT "OrganisationGlobalSettings_emailId_fkey";

-- DropForeignKey
ALTER TABLE "SubscriptionClaim" DROP CONSTRAINT "SubscriptionClaim_emailTransportId_fkey";

-- DropForeignKey
ALTER TABLE "TeamGlobalSettings" DROP CONSTRAINT "TeamGlobalSettings_emailId_fkey";

-- AlterTable
ALTER TABLE "DocumentMeta" DROP COLUMN "emailId";

-- AlterTable
ALTER TABLE "OrganisationClaim" DROP COLUMN "emailTransportId";

-- AlterTable
ALTER TABLE "OrganisationGlobalSettings" DROP COLUMN "emailId";

-- AlterTable
ALTER TABLE "SubscriptionClaim" DROP COLUMN "emailTransportId";

-- AlterTable
ALTER TABLE "TeamGlobalSettings" DROP COLUMN "emailId";

-- DropTable
DROP TABLE "EmailDomain";

-- DropTable
DROP TABLE "EmailTransport";

-- DropTable
DROP TABLE "OrganisationEmail";

-- DropEnum
DROP TYPE "EmailDomainStatus";

-- DropEnum
DROP TYPE "EmailTransportType";
