import { z } from 'zod';

// `void/client`'s `auth` does not carry the passkey client plugin, so these call the Better Auth
// passkey endpoints directly. The session cookie authenticates both requests.
const PASSKEY_ENDPOINT = '/api/auth/passkey';

const ZPasskeyListSchema = z.array(
  z.object({
    id: z.coerce.number(),
    name: z.string().nullish(),
  }),
);

export type PasskeySummary = {
  id: number;
  name: string | null;
};

export const listUserPasskeys = async (): Promise<Array<PasskeySummary>> => {
  const response = await fetch(`${PASSKEY_ENDPOINT}/list-user-passkeys`, {
    credentials: 'same-origin',
  });

  if (!response.ok) {
    throw new Error('Unable to load passkeys');
  }

  const passkeys = ZPasskeyListSchema.parse(await response.json());

  return passkeys.map((passkey) => ({
    id: passkey.id,
    name: passkey.name ?? null,
  }));
};
