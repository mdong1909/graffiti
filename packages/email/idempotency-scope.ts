import { AsyncLocalStorage } from "node:async_hooks";

type Scope = {
  key: string;
  sent: number;
};

const storage = new AsyncLocalStorage<Scope>();

/**
 * Marks everything `sendMail` sends inside `callback` as belonging to one durable step. Each send
 * gets a key built from `key`, its position in the step and its recipients, so a retried step sends
 * the same keys again and the provider drops the repeats.
 */
export const withEmailIdempotencyScope = async <T>(
  key: string,
  callback: () => Promise<T>,
): Promise<T> => await storage.run({ key, sent: 0 }, callback);

export const nextScopedIdempotencyKey = (recipients: Array<string>): string | undefined => {
  const scope = storage.getStore();

  if (!scope) {
    return undefined;
  }

  scope.sent += 1;

  return `${scope.key}:${scope.sent}:${recipients.join(",")}`;
};
