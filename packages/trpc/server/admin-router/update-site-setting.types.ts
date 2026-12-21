import { ZSiteSettingSchema } from '@graffiti/lib/server-only/site-settings/schema';
import { z } from 'zod';

export const ZUpdateSiteSettingRequestSchema = ZSiteSettingSchema;

export const ZUpdateSiteSettingResponseSchema = z.void();
