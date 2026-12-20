import communityCardsImage from '@documenso/assets/images/community-cards.png';
import { authClient } from '@documenso/auth/client';
import {
  NEXT_PUBLIC_IMPRINT_URL,
  NEXT_PUBLIC_PRIVACY_POLICY_URL,
  NEXT_PUBLIC_TERMS_OF_SERVICE_URL,
} from '@documenso/lib/constants/app';
import { AppError, AppErrorCode } from '@documenso/lib/errors/app-error';
import { ZNameSchema } from '@documenso/lib/types/name';
import { env } from '@documenso/lib/utils/env';
import { zEmail } from '@documenso/lib/utils/zod';
import { ZPasswordSchema } from '@documenso/trpc/server/auth-router/schema';
import { cn } from '@documenso/ui/lib/utils';
import { Button } from '@documenso/ui/primitives/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@documenso/ui/primitives/form/form';
import { Input } from '@documenso/ui/primitives/input';
import { PasswordInput } from '@documenso/ui/primitives/password-input';
import { SignaturePadDialog } from '@documenso/ui/primitives/signature-pad/signature-pad-dialog';
import { useToast } from '@documenso/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import type { TurnstileInstance } from '@marsidev/react-turnstile';
import { Turnstile } from '@marsidev/react-turnstile';
import type { ReactNode } from 'react';
import { Fragment, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { FaIdCardClip } from 'react-icons/fa6';
import { FcGoogle } from 'react-icons/fc';
import { Link, useNavigate } from 'react-router';
import { z } from 'zod';

import { UserProfileTimur } from '~/components/general/user-profile-timur';

export const ZSignUpFormSchema = z
  .object({
    name: ZNameSchema,
    email: zEmail().min(1),
    password: ZPasswordSchema,
    signature: z.string().min(1, { message: 'We need your signature to sign documents' }),
  })
  .refine(
    (data) => {
      const { name, email, password } = data;
      return !password.includes(name) && !password.includes(email.split('@')[0]);
    },
    {
      message: 'Password should not be common or based on personal information',
      path: ['password'],
    },
  );

export const SIGNUP_ERROR_MESSAGES: Record<string, string> = {
  SIGNUP_DISABLED: 'Signup is currently disabled or not available for your email domain.',
  SIGNUP_DISPOSABLE_EMAIL: 'Disposable email addresses are not allowed. Please sign up with a permanent email address.',
  [AppErrorCode.ALREADY_EXISTS]:
    'We were unable to create your account. If you already have an account, try signing in instead.',
  [AppErrorCode.INVALID_REQUEST]:
    'We were unable to create your account. Please review the information you provided and try again.',
};

export type TSignUpFormSchema = z.infer<typeof ZSignUpFormSchema>;

export type SignUpFormProps = {
  className?: string;
  initialEmail?: string;
  isEmailPasswordSignupEnabled?: boolean;
  isGoogleSignupEnabled?: boolean;
  isMicrosoftSignupEnabled?: boolean;
  isOidcSignupEnabled?: boolean;
  returnTo?: string;
};

export const SignUpForm = ({
  className,
  initialEmail,
  isEmailPasswordSignupEnabled = true,
  isGoogleSignupEnabled,
  isMicrosoftSignupEnabled,
  isOidcSignupEnabled,
  returnTo,
}: SignUpFormProps) => {
  const { toast } = useToast();

  const navigate = useNavigate();
  const turnstileSiteKey = env('NEXT_PUBLIC_TURNSTILE_SITE_KEY');
  const turnstileRef = useRef<TurnstileInstance>(null);

  const hasSocialAuthEnabled = isGoogleSignupEnabled || isMicrosoftSignupEnabled || isOidcSignupEnabled;

  const form = useForm<TSignUpFormSchema>({
    values: {
      name: '',
      email: initialEmail ?? '',
      password: '',
      signature: '',
    },
    mode: 'onChange',
    resolver: zodResolver(ZSignUpFormSchema),
  });

  const isSubmitting = form.formState.isSubmitting;

  const legalLinks: Array<{ href: string | undefined; label: ReactNode }> = [
    { href: NEXT_PUBLIC_TERMS_OF_SERVICE_URL(), label: <>Terms of Service</> },
    { href: NEXT_PUBLIC_PRIVACY_POLICY_URL(), label: <>Privacy Policy</> },
    { href: NEXT_PUBLIC_IMPRINT_URL(), label: <>Imprint</> },
  ];

  const availableLegalLinks = legalLinks.filter((link): link is { href: string; label: ReactNode } => !!link.href);

  const onFormSubmit = async ({ name, email, password, signature }: TSignUpFormSchema) => {
    try {
      let token: string | undefined;

      if (turnstileSiteKey) {
        token = await turnstileRef.current?.getResponsePromise(3000).catch((error: unknown) => undefined);

        if (!token) {
          toast({
            title: 'Human verification required',
            description: 'Please complete the CAPTCHA challenge before signing in.',
            variant: 'destructive',
          });

          return;
        }
      }

      await authClient.emailPassword.signUp({
        name,
        email,
        password,
        signature,
        captchaToken: token ?? undefined,
      });

      await navigate(returnTo ? returnTo : '/unverified-account');

      toast({
        title: 'Registration Successful',
        description:
          'You have successfully registered. Please verify your account by clicking on the link you received in the email.',
        duration: 5000,
      });
    } catch (error_) {
      const error = AppError.parseError(error_);

      const errorMessage = SIGNUP_ERROR_MESSAGES[error.code] ?? SIGNUP_ERROR_MESSAGES.INVALID_REQUEST;

      toast({
        title: 'An error occurred',
        description: errorMessage,
        variant: 'destructive',
      });

      turnstileRef.current?.reset();
    }
  };

  const onSignUpWithGoogleClick = async () => {
    try {
      await authClient.google.signIn();
    } catch {
      toast({
        title: 'An unknown error occurred',
        description: 'We encountered an unknown error while attempting to sign you Up. Please try again later.',
        variant: 'destructive',
      });
    }
  };

  const onSignUpWithMicrosoftClick = async () => {
    try {
      await authClient.microsoft.signIn();
    } catch {
      toast({
        title: 'An unknown error occurred',
        description: 'We encountered an unknown error while attempting to sign you Up. Please try again later.',
        variant: 'destructive',
      });
    }
  };

  const onSignUpWithOIDCClick = async () => {
    try {
      await authClient.oidc.signIn();
    } catch {
      toast({
        title: 'An unknown error occurred',
        description: 'We encountered an unknown error while attempting to sign you Up. Please try again later.',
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
    <div className={cn('flex justify-center gap-x-12', className)}>
      <div className="relative hidden flex-1 overflow-hidden rounded-xl border border-border xl:flex">
        <div className="absolute -inset-8 -z-[2] backdrop-blur">
          <img
            src={communityCardsImage}
            alt="community-cards"
            className="h-full w-full object-cover dark:brightness-95 dark:contrast-[70%] dark:invert"
          />
        </div>

        <div className="absolute -inset-8 -z-[1] bg-background/50 backdrop-blur-[2px]" />

        <div className="relative flex h-full w-full flex-col items-center justify-evenly">
          <div className="rounded-2xl border bg-background px-4 py-1 font-medium text-sm">User profiles are here!</div>

          <div className="w-full max-w-md">
            <UserProfileTimur rows={2} className="rounded-2xl border border-border bg-background shadow-md" />
          </div>

          <div />
        </div>
      </div>

      <div className="relative z-10 flex min-h-[min(850px,80vh)] w-full max-w-lg flex-col rounded-xl border border-border bg-neutral-100 p-6 dark:bg-background">
        <div className="h-20">
          <h1 className="font-semibold text-xl md:text-2xl">Create a new account</h1>

          <p className="mt-2 text-muted-foreground text-xs md:text-sm">
            Create your account and start using state-of-the-art document signing. Open and beautiful signing is within
            your grasp.
          </p>
        </div>

        <hr className="-mx-6 my-4" />

        <Form {...form}>
          <form className="flex w-full flex-1 flex-col gap-y-4" onSubmit={form.handleSubmit(onFormSubmit)}>
            <fieldset className="flex w-full flex-col gap-y-4" disabled={isSubmitting}>
              {isEmailPasswordSignupEnabled && (
                <>
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Full Name</FormLabel>
                        <FormControl>
                          <Input type="text" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email Address</FormLabel>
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
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="signature"
                    render={({ field: { onChange, value } }) => (
                      <FormItem>
                        <FormLabel>Sign Here</FormLabel>
                        <FormControl>
                          <SignaturePadDialog
                            disabled={isSubmitting}
                            value={value}
                            onChange={(v) => onChange(v ?? '')}
                          />
                        </FormControl>

                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </>
              )}

              {turnstileSiteKey && (
                <Turnstile
                  ref={turnstileRef}
                  siteKey={turnstileSiteKey}
                  options={{
                    size: 'flexible',
                    appearance: 'always',
                  }}
                />
              )}

              {hasSocialAuthEnabled && (
                <div className="relative flex items-center justify-center gap-x-4 py-2 text-xs uppercase">
                  <div className="h-px flex-1 bg-border" />
                  <span className="bg-transparent text-muted-foreground">Or</span>
                  <div className="h-px flex-1 bg-border" />
                </div>
              )}

              {isGoogleSignupEnabled && (
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  className="border bg-background text-muted-foreground"
                  disabled={isSubmitting}
                  onClick={onSignUpWithGoogleClick}
                >
                  <FcGoogle className="mr-2 h-5 w-5" />
                  Sign Up with Google
                </Button>
              )}

              {isMicrosoftSignupEnabled && (
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  className="border bg-background text-muted-foreground"
                  disabled={isSubmitting}
                  onClick={onSignUpWithMicrosoftClick}
                >
                  <img className="mr-2 h-4 w-4" alt="Microsoft Logo" src="/static/microsoft.svg" />
                  Sign Up with Microsoft
                </Button>
              )}

              {isOidcSignupEnabled && (
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  className="border bg-background text-muted-foreground"
                  disabled={isSubmitting}
                  onClick={onSignUpWithOIDCClick}
                >
                  <FaIdCardClip className="mr-2 h-5 w-5" />
                  Sign Up with OIDC
                </Button>
              )}

              <p className="mt-4 text-muted-foreground text-sm">
                Already have an account?{' '}
                <Link to="/signin" className="text-documenso-700 duration-200 hover:opacity-70">
                  Sign in instead
                </Link>
              </p>
            </fieldset>

            {isEmailPasswordSignupEnabled && (
              <Button loading={form.formState.isSubmitting} type="submit" size="lg" className="mt-6 w-full">
                Create account
              </Button>
            )}
          </form>
        </Form>
        {availableLegalLinks.length > 0 && (
          <p className="mt-6 text-muted-foreground text-xs">
            By proceeding, you agree to our{' '}
            {availableLegalLinks.map((link, index) => (
              <Fragment key={link.href}>
                {index > 0 && <> and </>}
                <Link
                  to={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-documenso-700 duration-200 hover:opacity-70"
                >
                  {link.label}
                </Link>
              </Fragment>
            ))}
            .
          </p>
        )}
      </div>
    </div>
  );
};
