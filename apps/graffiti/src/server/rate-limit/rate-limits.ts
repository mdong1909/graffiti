import { createRateLimit } from "./rate-limit";

// ---- Auth (Tier 1 - Critical, sends emails) ----

export const request2FAEmailRateLimit = createRateLimit({
  action: "auth.request-2fa-email",
  max: 5,
  globalMax: 20,
  window: "15m",
});

// ---- Auth (Tier 2 - Unauthenticated) ----

// The token in the link is the only credential for accepting or declining a team invite, signed in or not,
// so one limit covers both and keeps guessing slow.
export const teamInviteTokenRateLimit = createRateLimit({
  action: "team.invite-token",
  max: 10,
  window: "15m",
});

// The setup key is all that stands between a stranger and a new installation's first admin account.
export const setupKeyRateLimit = createRateLimit({
  action: "estate.setup-key",
  failClosed: true,
  max: 10,
  window: "15m",
});

// The signing token is the recipient's only credential. Signing posts once per field, so a recipient filling a long
// document keeps the room tRPC gave them.
export const signTokenRateLimit = createRateLimit({
  action: "recipient.sign-token",
  max: 100,
  window: "1m",
});

// The link is all a vendor has to open and replace their bid.
export const bidTokenRateLimit = createRateLimit({
  action: "tender.bid-token",
  max: 100,
  window: "1m",
});

// Each one asks a public register that takes only a few requests at a time from us.
export const lookUpUenRateLimit = createRateLimit({
  action: "tender.look-up-uen",
  max: 20,
  window: "1m",
});

export const submitBidRateLimit = createRateLimit({
  action: "tender.submit-bid",
  max: 20,
  window: "15m",
});

// ---- Auth (Tier 3 - Authenticated, verifies secrets) ----

/**
 * Bounds guessing of the 2FA code that a recipient enters to complete a document.
 */
export const verifyAccess2FACodeRateLimit = createRateLimit({
  action: "recipient.verify-access-2fa-code",
  failClosed: true,
  max: 5,
  globalMax: 50,
  window: "15m",
});

/**
 * Bounds guessing of the password, passkey or emailed code that proves a person's identity. Counted per account and
 * cleared by a right answer, so someone signing many documents is never stopped.
 */
export const confirmIdentityRateLimit = createRateLimit({
  action: "auth.confirm-identity",
  failClosed: true,
  max: 5,
  globalMax: 100,
  window: "15m",
});

export const passkeyCodeEmailRateLimit = createRateLimit({
  action: "auth.passkey-code-email",
  max: 3,
  globalMax: 20,
  window: "15m",
});

// ---- API (Tier 4 - Standard) ----

export const apiFateRateLimit = createRateLimit({
  action: "api.fate",
  max: 100,
  window: "1m",
});

export const apiAccountRateLimit = createRateLimit({
  action: "api.account",
  max: 100,
  window: "1m",
});

// Counted per person.
export const feedbackRateLimit = createRateLimit({
  action: "feedback.send",
  max: 30,
  window: "1d",
});

// Counted per person, since each one costs a call to the AI.
export const pasteRateLimit = createRateLimit({
  action: "issues.paste",
  max: 30,
  window: "1d",
});

// Counted per person, for the same reason. Several go into one round of the estate.
export const transcribeRateLimit = createRateLimit({
  action: "issues.transcribe",
  max: 60,
  window: "1d",
});

// Counted per person.
export const fileEmailRateLimit = createRateLimit({
  action: "files.email",
  max: 100,
  window: "1d",
});

export const feedbackFileRateLimit = createRateLimit({
  action: "api.feedback-file",
  max: 100,
  window: "1m",
});

// A page of tiles asks for one each.
export const filePreviewRateLimit = createRateLimit({
  action: "api.file-preview",
  max: 1000,
  window: "1m",
});

// A tile the pointer rests on fetches its PDF before it is opened, and an office shares one address.
export const filePdfRateLimit = createRateLimit({
  action: "api.file-pdf",
  max: 300,
  window: "1m",
});

export const sendEmailChangeRateLimit = createRateLimit({
  action: "auth.send-email-change",
  max: 3,
  globalMax: 20,
  window: "15m",
});

export const confirmEmailChangeRateLimit = createRateLimit({
  action: "auth.confirm-email-change",
  max: 8,
  globalMax: 40,
  window: "15m",
});

// ---- AI apps ----

// An app asks several times to answer one question. Counted for each person, whichever of their apps asks.
export const aiRequestRateLimit = createRateLimit({
  action: "ai.request",
  max: 120,
  window: "1m",
});

// A link to an original works for some minutes, however often it's opened. Counted for the person it was made for.
export const aiFileLinkRateLimit = createRateLimit({
  action: "ai.file-link",
  max: 60,
  window: "1m",
});

// Each of these opens a page in a browser on Cloudflare, which only opens so many at once.
export const aiDrawPagesRateLimit = createRateLimit({
  action: "ai.draw-pages",
  max: 30,
  window: "5m",
});
