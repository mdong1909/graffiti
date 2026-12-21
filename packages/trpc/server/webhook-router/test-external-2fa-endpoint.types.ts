import { z } from 'zod';

export const ZTestExternal2FAEndpointResponseSchema = z.object({
  success: z.boolean(),
  responseCode: z.number().describe('The HTTP status of the response, or 0 when no response arrived.'),
});
