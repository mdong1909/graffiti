/**
 * Better Auth error codes that the sign-in form reacts to.
 */
export const AuthErrorCode = {
  InvalidCredentials: "INVALID_EMAIL_OR_PASSWORD",
  UnverifiedEmail: "EMAIL_NOT_VERIFIED",
  InvalidTwoFactorCode: "INVALID_CODE",
  InvalidBackupCode: "INVALID_BACKUP_CODE",
  InvalidToken: "INVALID_TOKEN",
  UserBanned: "BANNED_USER",
  MissingCaptcha: "MISSING_RESPONSE",
  CaptchaFailed: "VERIFICATION_FAILED",
} as const;

const NOT_INVITED_MESSAGE =
  "There is no invitation for this email. Ask the person who runs your estate to invite you, then sign in with the email they invited.";

/**
 * What to show for the codes a refused sign-in carries, from the form or in `?error=` after a provider sent the
 * person back. The keys are upper case, because `/signin` reads the parameter that way.
 */
export const SIGN_IN_ERROR_MESSAGES: Record<string, string> = {
  [AuthErrorCode.UserBanned]: "This account has been switched off. Please contact support.",
  INVITE_REQUIRED: NOT_INVITED_MESSAGE,
  SIGNUP_UNVERIFIED_EMAIL:
    "Your sign-in provider has not verified your email. Open the link in your invitation and choose a password instead.",
  SIGNUP_DISPOSABLE_EMAIL:
    "Disposable email addresses are not allowed. Ask to be invited with a permanent email address.",
  ACCOUNT_NOT_LINKED:
    "This email already has an account with another sign-in method. Sign in with that method instead.",
};

type AuthErrorLike = {
  code?: string;
  message?: string;
  status?: number;
} | null;

/**
 * The code Better Auth sent with a failed call, or `UNKNOWN_ERROR` when it sent none.
 */
export const getAuthErrorCode = (error: AuthErrorLike | undefined) => {
  return error?.code ?? "UNKNOWN_ERROR";
};
