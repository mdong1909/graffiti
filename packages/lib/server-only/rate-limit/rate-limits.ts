import { createRateLimit } from './rate-limit';

// ---- Auth (Tier 1 - Critical, sends emails) ----

export const request2FAEmailRateLimit = createRateLimit({
  action: 'auth.request-2fa-email',
  max: 5,
  globalMax: 20,
  window: '15m',
});

// Each request makes the sender's webhook deliver a code, which usually costs them an SMS.
export const requestExternal2FACodeRateLimit = createRateLimit({
  action: 'auth.request-external-2fa-code',
  max: 5,
  globalMax: 20,
  window: '15m',
});

// ---- Auth (Tier 2 - Unauthenticated) ----

// The token in the link is the only credential for accepting or declining an organisation invite, signed in or not,
// so one limit covers both and keeps guessing slow.
export const organisationInviteTokenRateLimit = createRateLimit({
  action: 'organisation.invite-token',
  max: 10,
  window: '15m',
});

// The signing token is the recipient's only credential. Signing posts once per field, so a recipient filling a long
// document keeps the room `/api/trpc` gave them.
export const signTokenRateLimit = createRateLimit({
  action: 'recipient.sign-token',
  max: 100,
  window: '1m',
});

// ---- Auth (Tier 3 - Authenticated, verifies secrets) ----

/**
 * Bounds guessing of the 2FA code that a recipient enters to complete a document.
 */
export const verifyAccess2FACodeRateLimit = createRateLimit({
  action: 'recipient.verify-access-2fa-code',
  failClosed: true,
  max: 5,
  globalMax: 50,
  window: '15m',
});

// Each test makes the server call the sender's endpoint, so keep it to a manual pace.
export const testExternal2FAEndpointRateLimit = createRateLimit({
  action: 'webhook.test-external-2fa-endpoint',
  max: 10,
  window: '15m',
});

export const reportSenderRateLimit = createRateLimit({
  action: 'recipient.report-sender',
  max: 1,
  window: '7d',
});

// ---- API (Tier 4 - Standard) ----

export const apiTrpcRateLimit = createRateLimit({
  action: 'api.trpc',
  max: 100,
  window: '1m',
});

export const apiFateRateLimit = createRateLimit({
  action: 'api.fate',
  max: 100,
  window: '1m',
});

// Team uploads and token links that were tRPC procedures keep the limit `/api/trpc` gave them.
export const apiTeamRouteRateLimit = createRateLimit({
  action: 'api.team-route',
  max: 100,
  window: '1m',
});

export const apiAccountRateLimit = createRateLimit({
  action: 'api.account',
  max: 100,
  window: '1m',
});

export const brandingLogoUploadRateLimit = createRateLimit({
  action: 'api.branding-logo-upload',
  max: 100,
  window: '1m',
});

export const aiRateLimit = createRateLimit({
  action: 'api.ai',
  max: 3,
  window: '1m',
});

export const envelopeContentRateLimit = createRateLimit({
  action: 'api.envelope-content',
  max: 20,
  window: '1m',
});
