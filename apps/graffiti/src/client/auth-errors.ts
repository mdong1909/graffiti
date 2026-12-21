/**
 * Better Auth error codes that the sign-in and sign-up forms react to.
 */
export const AuthErrorCode = {
  InvalidCredentials: 'INVALID_EMAIL_OR_PASSWORD',
  UnverifiedEmail: 'EMAIL_NOT_VERIFIED',
  InvalidTwoFactorCode: 'INVALID_CODE',
  InvalidBackupCode: 'INVALID_BACKUP_CODE',
  InvalidToken: 'INVALID_TOKEN',
  UserBanned: 'BANNED_USER',
  SigninDisabled: 'SIGNIN_DISABLED',
  MissingCaptcha: 'MISSING_RESPONSE',
  CaptchaFailed: 'VERIFICATION_FAILED',
} as const;

type AuthErrorLike = {
  code?: string;
  message?: string;
  status?: number;
} | null;

/**
 * The code Better Auth sent with a failed call, or `UNKNOWN_ERROR` when it sent none.
 */
export const getAuthErrorCode = (error: AuthErrorLike | undefined) => {
  return error?.code ?? 'UNKNOWN_ERROR';
};
