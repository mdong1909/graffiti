export type BuildEnvelopeEmailHeadersOptions = {
  userId: number;
  envelopeId: string;
  estateId: number;
};

/**
 * Builds opaque sender-attribution headers stamped onto outgoing user-triggered
 * envelope emails. These appear in AWS SES bounce/complaint notifications (when
 * "include original headers" is enabled) so an abusive send can be traced back
 * to the originating Graffiti user in the database.
 *
 * Only opaque IDs are included so recipients cannot see the sender's email
 * address or name in the delivered message source.
 */
export const buildEnvelopeEmailHeaders = ({
  userId,
  envelopeId,
  estateId,
}: BuildEnvelopeEmailHeadersOptions): Record<string, string> => {
  return {
    "X-Graffiti-Sender-User-Id": String(userId),
    "X-Graffiti-Envelope-Id": envelopeId,
    "X-Graffiti-Team-Id": String(estateId),
  };
};
