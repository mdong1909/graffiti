import { z } from "zod";

const ZIpSchema = z.union([z.ipv4(), z.ipv6()]);

export const ZRequestMetadataSchema = z.object({
  ipAddress: ZIpSchema.optional(),
  userAgent: z.string().optional(),
});

export type RequestMetadata = z.infer<typeof ZRequestMetadataSchema>;

export type ApiRequestMetadata = {
  /**
   * The general metadata of the request.
   */
  requestMetadata: RequestMetadata;

  /**
   * The source of the request.
   */
  source: "app";

  /**
   * The method of authentication used to access the API.
   *
   * If the request is not authenticated, the value will be `null`.
   */
  auth: "session" | null;

  /**
   * The user that is performing the action.
   *
   * If a team API key is used, the user will classified as the team.
   */
  auditUser?: {
    id: number | null;
    email: string | null;
    name: string | null;
  };
};

// Only `cf-connecting-ip` counts: Cloudflare sets it from the connection, while `x-forwarded-for` and its relatives are
// whatever the client sent, which would let a signer pick the address on the certificate. Without it, as on a local
// server, the address is unknown and stays that way.
export const extractRequestMetadata = (headers: Headers): RequestMetadata => {
  const ip = ZIpSchema.safeParse(headers.get("cf-connecting-ip")?.trim());

  return {
    ipAddress: ip.success ? ip.data : undefined,
    userAgent: headers.get("user-agent") ?? undefined,
  };
};
