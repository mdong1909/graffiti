import { getConfig } from '../utils/config';

export const getEncryptionKey = () => getConfig().ENCRYPTION_KEY;

export const getSecondaryEncryptionKey = () => getConfig().ENCRYPTION_SECONDARY_KEY;
