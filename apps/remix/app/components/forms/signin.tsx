import { authClient } from '@documenso/auth/client';
import { AuthenticationErrorCode } from '@documenso/auth/server/lib/errors/error-codes';
import { formatPath } from '@documenso/lib/constants/app';
import { AppError, AppErrorCode } from '@documenso/lib/errors/app-error';
import { env } from '@documenso/lib/utils/env';
import { logger } from '@documenso/lib/utils/logger';
import { zEmail } from '@documenso/lib/utils/zod';
import { trpc } from '@documenso/trpc/react';
import { ZCurrentPasswordSchema } from '@documenso/trpc/server/auth-router/schema';
import { cn } from '@documenso/ui/lib/utils';
import { Button } from '@documenso/ui/primitives/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@documenso/ui/primitives/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@documenso/ui/primitives/form/form';
import { Input } from '@documenso/ui/primitives/input';
import { PasswordInput } from '@documenso/ui/primitives/password-input';
import { PinInput, PinInputGroup, PinInputSlot } from '@documenso/ui/primitives/pin-input';
import { useToast } from '@documenso/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import type { TurnstileInstance } from '@marsidev/react-turnstile';
import { Turnstile } from '@marsidev/react-turnstile';
import { browserSupportsWebAuthn, startAuthentication } from '@simplewebauthn/browser';
import { KeyRoundIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FaIdCardClip } from 'react-icons/fa6';
import { FcGoogle } from 'react-icons/fc';
import { Link, useNavigate } from 'react-router';
import { match } from 'ts-pattern';
import { z } from 'zod';

const CommonErrorMessages: Record<string, string> = {
  [AuthenticationErrorCode.AccountDisabled]: 'This account has been disabled. Please contact support.',
};

const handleFallbackErrorMessages = (code: string) => {
  const message = CommonErrorMessages[code];

  if (!message) {
    return 'An unknown error occurred';
  }

  return message;
};

const LOGIN_REDIRECT_PATH = formatPath('/');

export const ZSignInFormSchema = z.object({
  email: zEmail().min(1),
  password: ZCurrentPasswordSchema,
  totpCode: z.string().trim().optional(),
  backupCode: z.string().trim().optional(),
});

export type TSignInFormSchema = z.infer<typeof ZSignInFormSchema>;

export type SignInFormProps = {
  className?: string;
  initialEmail?: string;
  isEmailPasswordSigninEnabled?: boolean;
  isGoogleSSOEnabled?: boolean;
  isMicrosoftSSOEnabled?: boolean;
  isOIDCSSOEnabled?: boolean;
  oidcProviderLabel?: string;
  returnTo?: string;

  hideForgotPassword?: boolean;

  /** Called instead of navigating to `/unverified-account`. */
  onUnverifiedEmail?: () => void;
};

export const SignInForm = ({
  className,
  initialEmail,
  isEmailPasswordSigninEnabled = true,
  isGoogleSSOEnabled,
  isMicrosoftSSOEnabled,
  isOIDCSSOEnabled,
  oidcProviderLabel,
  returnTo,
  hideForgotPassword = false,
  onUnverifiedEmail,
}: SignInFormProps) => {
  const { toast } = useToast();

  const navigate = useNavigate();

  const [isTwoFactorAuthenticationDialogOpen, setIsTwoFactorAuthenticationDialogOpen] = useState(false);

  const [twoFactorAuthenticationMethod, setTwoFactorAuthenticationMethod] = useState<'totp' | 'backup'>('totp');

  const hasSocialAuthEnabled = isGoogleSSOEnabled || isMicrosoftSSOEnabled || isOIDCSSOEnabled;

  const turnstileSiteKey = env('NEXT_PUBLIC_TURNSTILE_SITE_KEY');
  const turnstileRef = useRef<TurnstileInstance>(null);
  const twoFactorTurnstileRef = useRef<TurnstileInstance>(null);

  const [isPasskeyLoading, setIsPasskeyLoading] = useState(false);

  const redirectPath = useMemo(() => {
    // Handle SSR
    if (typeof window === 'undefined') {
      return LOGIN_REDIRECT_PATH;
    }

    let url = new URL(returnTo || LOGIN_REDIRECT_PATH, window.location.origin);

    // Don't allow different origins
    if (url.origin !== window.location.origin) {
      url = new URL(LOGIN_REDIRECT_PATH, window.location.origin);
    }

    return url.toString();
  }, [returnTo]);

  const { mutateAsync: createPasskeySigninOptions } = trpc.auth.passkey.createSigninOptions.useMutation();

  const form = useForm<TSignInFormSchema>({
    values: {
      email: initialEmail ?? '',
      password: '',
      totpCode: '',
      backupCode: '',
    },
    resolver: zodResolver(ZSignInFormSchema),
  });

  const isSubmitting = form.formState.isSubmitting;

  const onCloseTwoFactorAuthenticationDialog = () => {
    form.setValue('totpCode', '');
    form.setValue('backupCode', '');

    setIsTwoFactorAuthenticationDialogOpen(false);
  };

  const onToggleTwoFactorAuthenticationMethodClick = () => {
    const method = twoFactorAuthenticationMethod === 'totp' ? 'backup' : 'totp';

    if (method === 'totp') {
      form.setValue('backupCode', '');
    }

    if (method === 'backup') {
      form.setValue('totpCode', '');
    }

    setTwoFactorAuthenticationMethod(method);
  };

  const onSignInWithPasskey = async () => {
    if (!browserSupportsWebAuthn()) {
      toast({
        title: 'Not supported',
        description: 'Passkeys are not supported on this browser',
        duration: 10_000,
        variant: 'destructive',
      });

      return;
    }

    try {
      setIsPasskeyLoading(true);

      const { options, sessionId } = await createPasskeySigninOptions();

      const credential = await startAuthentication({ optionsJSON: options });

      await authClient.passkey.signIn({
        credential: JSON.stringify(credential),
        csrfToken: sessionId,
        redirectPath,
      });
    } catch (error_) {
      setIsPasskeyLoading(false);

      // Error from library.
      if (error_ instanceof Error && error_.name === 'NotAllowedError') {
        return;
      }

      const error = AppError.parseError(error_);

      const errorMessage = match(error.code)
        .with(
          AuthenticationErrorCode.NotSetup,
          () => 'This passkey is not configured for this application. Please login and add one in the user settings.',
        )
        .with(AuthenticationErrorCode.SessionExpired, () => 'This session has expired. Please try again.')
        .otherwise(() => handleFallbackErrorMessages(error.code));

      toast({
        title: 'Something went wrong',
        description: errorMessage,
        duration: 10_000,
        variant: 'destructive',
      });
    }
  };

  const onFormSubmit = async ({ email, password, totpCode, backupCode }: TSignInFormSchema) => {
    const $turnstile = isTwoFactorAuthenticationDialogOpen ? twoFactorTurnstileRef.current : turnstileRef.current;

    try {
      let token: string | undefined;

      if (turnstileSiteKey) {
        token = await $turnstile?.getResponsePromise(3000).catch((error: unknown) => undefined);

        if (!token) {
          toast({
            title: 'Human verification required',
            description: 'Please complete the CAPTCHA challenge before signing in.',
            variant: 'destructive',
          });

          return;
        }
      }

      await authClient.emailPassword.signIn({
        email,
        password,
        totpCode,
        backupCode,
        captchaToken: token ?? undefined,
        redirectPath,
      });
    } catch (error_) {
      logger.info(error_);

      const error = AppError.parseError(error_);

      if (error.code === 'TWO_FACTOR_MISSING_CREDENTIALS') {
        setIsTwoFactorAuthenticationDialogOpen(true);

        return;
      }

      if (error.code === AuthenticationErrorCode.UnverifiedEmail) {
        if (onUnverifiedEmail) {
          onUnverifiedEmail();

          return;
        }

        await navigate('/unverified-account');

        toast({
          title: 'Unable to sign in',
          description: 'This account has not been verified. Please verify your account before signing in.',
        });

        return;
      }

      const errorMessage = match(error.code)
        .with(AuthenticationErrorCode.InvalidCredentials, () => 'The email or password provided is incorrect.')
        .with(
          AuthenticationErrorCode.InvalidTwoFactorCode,
          () => 'The two-factor authentication code provided is incorrect.',
        )
        .with(AppErrorCode.INVALID_CAPTCHA, () => `We were unable to verify that you're human. Please try again.`)
        .otherwise(() => handleFallbackErrorMessages(error.code));

      toast({
        title: 'Unable to sign in',
        description: errorMessage,
        variant: 'destructive',
      });

      $turnstile?.reset();
    }
  };

  const onSignInWithGoogleClick = async () => {
    try {
      await authClient.google.signIn({
        redirectPath,
      });
    } catch {
      toast({
        title: 'An unknown error occurred',
        description: 'We encountered an unknown error while attempting to sign you In. Please try again later.',
        variant: 'destructive',
      });
    }
  };

  const onSignInWithMicrosoftClick = async () => {
    try {
      await authClient.microsoft.signIn({
        redirectPath,
      });
    } catch {
      toast({
        title: 'An unknown error occurred',
        description: 'We encountered an unknown error while attempting to sign you In. Please try again later.',
        variant: 'destructive',
      });
    }
  };

  const onSignInWithOIDCClick = async () => {
    try {
      await authClient.oidc.signIn({
        redirectPath,
      });
    } catch {
      toast({
        title: 'An unknown error occurred',
        description: 'We encountered an unknown error while attempting to sign you In. Please try again later.',
        variant: 'destructive',
      });
    }
  };

  useEffect(() => {
    const hash = window.location.hash.slice(1);

    const params = new URLSearchParams(hash);

    const email = params.get('email');

    if (email) {
      form.setValue('email', email);
    }
  }, [form]);

  return (
    <Form {...form}>
      <form className={cn('flex w-full flex-col gap-y-4', className)} onSubmit={form.handleSubmit(onFormSubmit)}>
        <fieldset className="flex w-full flex-col gap-y-4" disabled={isSubmitting || isPasskeyLoading}>
          {isEmailPasswordSigninEnabled && (
            <>
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>

                    <FormControl>
                      <Input type="email" {...field} />
                    </FormControl>

                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Password</FormLabel>

                    <FormControl>
                      <PasswordInput {...field} />
                    </FormControl>

                    <FormMessage />

                    {!hideForgotPassword && (
                      <p className="mt-2 text-right">
                        <Link
                          to="/forgot-password"
                          className="text-muted-foreground text-sm duration-200 hover:opacity-70"
                        >
                          Forgot your password?
                        </Link>
                      </p>
                    )}
                  </FormItem>
                )}
              />

              {turnstileSiteKey && !isTwoFactorAuthenticationDialogOpen && (
                <Turnstile
                  ref={turnstileRef}
                  siteKey={turnstileSiteKey}
                  options={{
                    size: 'flexible',
                    appearance: 'always',
                  }}
                />
              )}

              <Button
                type="submit"
                size="lg"
                loading={isSubmitting}
                className="dark:bg-documenso dark:hover:opacity-90"
              >
                {isSubmitting ? <>Signing in...</> : <>Sign In</>}
              </Button>
            </>
          )}

          {isEmailPasswordSigninEnabled && hasSocialAuthEnabled && (
            <div className="relative flex items-center justify-center gap-x-4 py-2 text-xs uppercase">
              <div className="h-px flex-1 bg-border" />
              <span className="bg-transparent text-muted-foreground">Or continue with</span>
              <div className="h-px flex-1 bg-border" />
            </div>
          )}

          {isGoogleSSOEnabled && (
            <Button
              type="button"
              size="lg"
              variant="outline"
              className="border bg-background text-muted-foreground"
              disabled={isSubmitting}
              onClick={onSignInWithGoogleClick}
            >
              <FcGoogle className="mr-2 h-5 w-5" />
              Google
            </Button>
          )}

          {isMicrosoftSSOEnabled && (
            <Button
              type="button"
              size="lg"
              variant="outline"
              className="border bg-background text-muted-foreground"
              disabled={isSubmitting}
              onClick={onSignInWithMicrosoftClick}
            >
              <img className="mr-2 h-4 w-4" alt="Microsoft Logo" src="/static/microsoft.svg" />
              Microsoft
            </Button>
          )}

          {isOIDCSSOEnabled && (
            <Button
              type="button"
              size="lg"
              variant="outline"
              className="border bg-background text-muted-foreground"
              disabled={isSubmitting}
              onClick={onSignInWithOIDCClick}
            >
              <FaIdCardClip className="mr-2 h-5 w-5" />
              {oidcProviderLabel || 'OIDC'}
            </Button>
          )}

          <Button
            type="button"
            size="lg"
            variant="outline"
            disabled={isSubmitting}
            loading={isPasskeyLoading}
            className="border bg-background text-muted-foreground"
            onClick={onSignInWithPasskey}
          >
            {!isPasskeyLoading && <KeyRoundIcon className="mr-1 -ml-1 h-5 w-5" />}
            Passkey
          </Button>
        </fieldset>
      </form>

      <Dialog open={isTwoFactorAuthenticationDialogOpen} onOpenChange={onCloseTwoFactorAuthenticationDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Two-Factor Authentication</DialogTitle>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onFormSubmit)}>
            <fieldset disabled={isSubmitting}>
              {twoFactorAuthenticationMethod === 'totp' && (
                <FormField
                  control={form.control}
                  name="totpCode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Token</FormLabel>
                      <FormControl>
                        <PinInput {...field} value={field.value ?? ''} maxLength={6}>
                          {Array(6)
                            .fill(null)
                            .map((_, i) => (
                              <PinInputGroup key={i}>
                                <PinInputSlot index={i} />
                              </PinInputGroup>
                            ))}
                        </PinInput>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              {twoFactorAuthenticationMethod === 'backup' && (
                <FormField
                  control={form.control}
                  name="backupCode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Backup Code</FormLabel>
                      <FormControl>
                        <Input type="text" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              {turnstileSiteKey && (
                <div className="mt-4">
                  <Turnstile
                    ref={twoFactorTurnstileRef}
                    siteKey={turnstileSiteKey}
                    options={{
                      size: 'flexible',
                      appearance: 'always',
                    }}
                  />
                </div>
              )}

              <DialogFooter className="mt-4">
                <Button type="button" variant="secondary" onClick={onToggleTwoFactorAuthenticationMethodClick}>
                  {twoFactorAuthenticationMethod === 'totp' ? <>Use Backup Code</> : <>Use Authenticator</>}
                </Button>

                <Button type="submit" loading={isSubmitting}>
                  {isSubmitting ? <>Signing in...</> : <>Sign In</>}
                </Button>
              </DialogFooter>
            </fieldset>
          </form>
        </DialogContent>
      </Dialog>
    </Form>
  );
};
