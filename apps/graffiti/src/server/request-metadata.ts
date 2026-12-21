import type { RequestMetadata } from '@graffiti/lib/universal/extract-request-metadata';
import { z } from 'zod';

const ZIpSchema = z.union([z.ipv4(), z.ipv6()]);

export type RequestInfo = {
  requestMetadata: RequestMetadata;
  requestId: string;
};

// Only `cf-connecting-ip` counts: Cloudflare sets it from the connection, while `x-forwarded-for`
// and its relatives are whatever the client sent, which would let anyone pick the address that
// audit logs and rate limits record.
export const readRequestInfo = (headers: Headers, createId: () => string): RequestInfo => {
  const ip = ZIpSchema.safeParse(headers.get('cf-connecting-ip')?.trim());

  return {
    requestMetadata: {
      ipAddress: ip.success ? ip.data : undefined,
      userAgent: headers.get('user-agent') ?? undefined,
    },
    requestId: headers.get('cf-ray') ?? createId(),
  };
};
