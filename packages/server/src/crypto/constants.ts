import { getConfig } from "@graffiti/shared/utils/config.ts";

export const getEncryptionKey = () => getConfig().ENCRYPTION_KEY;

export const getSecondaryEncryptionKey = () => getConfig().ENCRYPTION_SECONDARY_KEY;
