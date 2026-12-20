import type { MiddlewareFunction } from 'react-router';
import { createContext } from 'react-router';

import { getRequestNonce } from '../../server/load-context';

/**
 * Per-request CSP nonce. Set by the root route middleware, read with
 * `context.get(nonceContext)` in loaders/actions and `entry.server`.
 */
export const nonceContext = createContext<string>('');

export const nonceMiddleware: MiddlewareFunction = ({ context }) => {
  context.set(nonceContext, getRequestNonce());
};
