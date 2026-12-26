import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { formatPhone, readPhone } from "@graffiti/shared/phone.ts";
import { ZRegisterFromInviteSchema } from "@graffiti/shared/types/auth/register-from-invite.ts";
import type { TRegisterFromInvite } from "@graffiti/shared/types/auth/register-from-invite.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { PhoneInput } from "@graffiti/ui/forms/PhoneInput";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Notice } from "@graffiti/ui/Notice";
import { zodResolver } from "@hookform/resolvers/zod";
import { Box, Divider, Fieldset, PasswordInput, Text, TextInput, Title } from "@mantine/core";
import { GoogleLogoIcon, IdentificationCardIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { postAppRoute } from "~/client/team/post-app-route";

import { authClient } from "./auth-client";
import { AuthDivider, AuthProviderButton } from "./auth-form-parts";

import formClasses from "../ui/form.module.css";
import authClasses from "./auth-form.module.css";
import classes from "./auth-page.module.css";

export type InviteProviders = {
  isGoogleEnabled: boolean;
  isMicrosoftEnabled: boolean;
  isOidcEnabled: boolean;
  oidcLabel?: string;
};

export type RegisterFromInviteProps = {
  token: string;
  email: string;
  teamName: string;
  providers: InviteProviders;
  isDeclining: boolean;
  hasDeclineFailed: boolean;
  onDecline: () => Promise<void>;
};

/** The form an invited person without an account fills in to create one and join. */
export const RegisterFromInvite = ({
  token,
  email,
  teamName,
  providers,
  isDeclining,
  hasDeclineFailed,
  onDecline,
}: RegisterFromInviteProps) => {
  const [registerError, setRegisterError] = useState<string | null>(null);

  const form = useForm<TRegisterFromInvite>({
    defaultValues: {
      name: "",
      whatsappNumber: "",
      password: "",
    },
    resolver: zodResolver(ZRegisterFromInviteSchema),
  });

  const isSubmitting = form.formState.isSubmitting;
  const isDisabled = isSubmitting || isDeclining;

  const onFormSubmit = async (values: TRegisterFromInvite) => {
    setRegisterError(null);

    try {
      await postAppRoute(`/api/invite/${encodeURIComponent(token)}/register`, values);

      window.location.assign("/");
    } catch (error) {
      const { code } = AppError.parseError(error);

      setRegisterError(REGISTER_ERROR_MESSAGES[code] ?? UNKNOWN_ERROR_MESSAGE);
    }
  };

  const onContinueWithProvider = async (provider: "google" | "microsoft" | "oidc") => {
    setRegisterError(null);

    const { error } = await authClient.signIn.social({
      provider,
      callbackURL: "/",
      errorCallbackURL: "/signin",
    });

    if (error) {
      setRegisterError(UNKNOWN_ERROR_MESSAGE);
    }
  };

  const hasProvider =
    providers.isGoogleEnabled || providers.isMicrosoftEnabled || providers.isOidcEnabled;

  return (
    <Box w="100%" maw="32rem">
      <div className={classes.card}>
        <Title order={1} size="h2">
          Join {teamName}
        </Title>

        <Text c="dimmed" size="sm" mt="xs">
          You have been invited to join <strong>{teamName}</strong> on Graffiti. Create your account
          to accept.
        </Text>

        <Divider className={classes.cardDivider} />

        {/* Submitted before React takes over, a form without a method would put the password in the URL. */}
        <form
          method="post"
          className={formClasses.form}
          onSubmit={(event) => {
            void form.handleSubmit(onFormSubmit)(event);
          }}
        >
          <Fieldset variant="unstyled" className={formClasses.stack} disabled={isDisabled}>
            {registerError && <Notice tone="danger">{registerError}</Notice>}

            <TextInput label="Email" type="email" value={email} autoComplete="username" readOnly />

            <Controller
              control={form.control}
              name="name"
              render={({ field, fieldState }) => (
                <TextInput
                  label="Full name"
                  error={fieldState.error?.message}
                  type="text"
                  autoComplete="name"
                  {...field}
                />
              )}
            />

            <Controller
              control={form.control}
              name="whatsappNumber"
              render={({ field, fieldState }) => (
                <PhoneInput
                  name={field.name}
                  label="WhatsApp number"
                  description="For the estate’s admins to reach you."
                  error={fieldState.error?.message}
                  value={readPhone(field.value)}
                  onChange={(phone) => field.onChange(formatPhone(phone))}
                />
              )}
            />

            <Controller
              control={form.control}
              name="password"
              render={({ field, fieldState }) => (
                <PasswordInput
                  label="Password"
                  error={fieldState.error?.message}
                  autoComplete="new-password"
                  {...field}
                />
              )}
            />

            <LoadingButton type="submit" size="md" loading={isSubmitting} loadingLabel="Creating…">
              Create account
            </LoadingButton>

            {hasProvider && <AuthDivider label="Or continue with" />}

            {providers.isGoogleEnabled && (
              <AuthProviderButton
                icon={<GoogleLogoIcon size={16} className={authClasses.providerIcon} />}
                disabled={isDisabled}
                onClick={async () => onContinueWithProvider("google")}
              >
                Google
              </AuthProviderButton>
            )}

            {providers.isMicrosoftEnabled && (
              <AuthProviderButton
                icon={
                  <img
                    className={authClasses.providerImage}
                    alt="Microsoft Logo"
                    src="/static/microsoft.svg"
                  />
                }
                disabled={isDisabled}
                onClick={async () => onContinueWithProvider("microsoft")}
              >
                Microsoft
              </AuthProviderButton>
            )}

            {providers.isOidcEnabled && (
              <AuthProviderButton
                icon={<IdentificationCardIcon size={16} className={authClasses.providerIcon} />}
                disabled={isDisabled}
                onClick={async () => onContinueWithProvider("oidc")}
              >
                {providers.oidcLabel || "OIDC"}
              </AuthProviderButton>
            )}

            {hasProvider && (
              <Text c="dimmed" size="xs" ta="center">
                Use the account that has the email {email}.
              </Text>
            )}
          </Fieldset>
        </form>

        <Box mt="lg" ta="center">
          <LoadingButton
            variant="subtle"
            color="gray"
            size="xs"
            loading={isDeclining}
            loadingLabel="Declining…"
            disabled={isDisabled}
            onClick={onDecline}
          >
            Decline invitation
          </LoadingButton>

          <ControlNote>
            {hasDeclineFailed && "Unable to decline this invitation at this time."}
          </ControlNote>
        </Box>
      </div>
    </Box>
  );
};

const UNKNOWN_ERROR_MESSAGE = "We were unable to create your account. Please try again.";

const REGISTER_ERROR_MESSAGES: Record<string, string> = {
  [AppErrorCode.NOT_FOUND]:
    "This invitation was already used or has expired. Please ask for a new one.",
  [AppErrorCode.ALREADY_EXISTS]: "This email already has an account. Try signing in instead.",
  [AppErrorCode.TOO_MANY_REQUESTS]: "Too many attempts. Please try again in a few minutes.",
  SIGNUP_DISPOSABLE_EMAIL:
    "Disposable email addresses are not allowed. Ask to be invited with a permanent email address.",
};
