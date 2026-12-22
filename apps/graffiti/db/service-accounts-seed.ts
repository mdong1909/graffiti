import { deletedAccountServiceAccount } from "@graffiti/lib/server-only/user/service-accounts/deleted-account";
import { setConfigSource } from "@graffiti/lib/utils/config";

// The app creates this account on first use; seeding it keeps a seeded database's ids stable.
export const seedDeletedServiceAccount = async () => {
  setConfigSource(() => ({
    APP_URL: process.env.APP_URL,
    DELETED_SERVICE_ACCOUNT_EMAIL: process.env.DELETED_SERVICE_ACCOUNT_EMAIL,
  }));

  await deletedAccountServiceAccount();
};
