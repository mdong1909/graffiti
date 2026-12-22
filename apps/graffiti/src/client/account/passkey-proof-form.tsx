import { formatPath } from "@graffiti/shared/constants/app.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { ZPasskeyChallengeOptionsSchema } from "@graffiti/shared/types/identity-confirmation.ts";
import type {
  TConfirmationMethods,
  TPasskeyProofRequest,
} from "@graffiti/shared/types/identity-confirmation.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { DialogFooter } from "@graffiti/ui/primitives/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Input } from "@graffiti/ui/primitives/input";
import { Notice } from "@graffiti/ui/primitives/notice";
import { PasswordInput } from "@graffiti/ui/primitives/password-input";
import { SkeletonBlock } from "@graffiti/ui/primitives/skeletons";
import { useSession } from "@graffiti/ui/providers/session";
import { Stack, Text } from "@mantine/core";
import { useEffect, useState } from "react";
import { useFateClient } from "react-fate";
import { useForm } from "react-hook-form";
import { match } from "ts-pattern";
import { auth } from "void/client";

import { askForPasskey, isPasskeyPromptError } from "../auth/ask-for-passkey";
import { unwrapMutation } from "../fate/unwrap-mutation";
import { PASSKEY_CHALLENGE_SELECTION, passkeyProofRequest, PasskeyProofView } from "./views";

import shared from "../ui/dialogs.module.css";

type PasskeyProofFormProps = {
  onProved: () => void;
  onCancel: () => void;
};

type ProofFormValues = {
  password: string;
  code: string;
};

/**
 * Proves who is at this browser before a passkey is added: with their password, a passkey they already have, or, for
 * someone who has neither, a code sent to their email.
 */
export const PasskeyProofForm = ({ onProved, onCancel }: PasskeyProofFormProps) => {
  const { user } = useSession();
  const fate = useFateClient();

  const [methods, setMethods] = useState<TConfirmationMethods | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [isCodeSent, setIsCodeSent] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const form = useForm<ProofFormValues>({
    defaultValues: {
      password: "",
      code: "",
    },
  });

  useEffect(() => {
    let isCurrent = true;

    loadMethods(fate)
      .then((loadedMethods) => {
        if (isCurrent) {
          setMethods(loadedMethods);
        }
      })
      .catch((error: unknown) => {
        if (isCurrent) {
          setErrorCode(AppError.parseError(error).code);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [fate]);

  const attempt = async (action: () => Promise<void>) => {
    setErrorCode(null);
    setIsBusy(true);

    try {
      await action();
    } catch (error) {
      setErrorCode(
        isPasskeyPromptError(error) ? "PASSKEY_NOT_USED" : AppError.parseError(error).code,
      );
    }

    setIsBusy(false);
  };

  const prove = async (proof: TPasskeyProofRequest) => {
    await unwrapMutation(
      fate.mutations.passkeyProof.confirm({
        input: proof,
        view: PasskeyProofView,
      }),
    );

    onProved();
  };

  const proveWithPasskey = async () =>
    await attempt(async () => {
      const { id, options } = await unwrapMutation(
        fate.mutations.passkeyProof.createChallenge({
          input: {},
          view: PASSKEY_CHALLENGE_SELECTION,
        }),
      );

      await prove(
        await askForPasskey({
          challengeId: id,
          options: ZPasskeyChallengeOptionsSchema.parse(JSON.parse(options)),
        }),
      );
    });

  const sendCode = async () =>
    await attempt(async () => {
      await unwrapMutation(
        fate.mutations.passkeyProof.sendCode({
          input: {},
          view: PasskeyProofView,
        }),
      );

      setIsCodeSent(true);
    });

  const onFormSubmit = async ({ password, code }: ProofFormValues) =>
    await attempt(
      async () =>
        await prove(
          methods?.hasPassword ? { type: "PASSWORD", password } : { type: "EMAIL_CODE", code },
        ),
    );

  if (errorCode === "SESSION_NOT_FRESH") {
    return (
      <Stack gap="md">
        <Notice tone="info" title="Sign in again first">
          You signed in a while ago. To add a passkey, sign in again. You will come back to this
          page.
        </Notice>

        <DialogFooter>
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>

          <Button type="button" loading={isBusy} onClick={async () => await attempt(signInAgain)}>
            Sign in again
          </Button>
        </DialogFooter>
      </Stack>
    );
  }

  const error = errorCode && <Notice tone="danger">{getProofErrorMessage(errorCode)}</Notice>;

  if (!methods) {
    return error || <SkeletonBlock height={96} />;
  }

  const isPasskeyOnly = methods.hasPasskey && !methods.hasPassword;
  const isCodeNeeded = !methods.hasPasskey && !methods.hasPassword;

  return (
    <Form {...form}>
      <form method="post" onSubmit={form.handleSubmit(onFormSubmit)}>
        <fieldset className={shared.form} disabled={isBusy}>
          {methods.hasPassword && (
            <FormField
              control={form.control}
              name="password"
              rules={{ required: "Enter your password" }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <PasswordInput {...field} autoComplete="current-password" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          {isPasskeyOnly && (
            <Text size="sm">Use a passkey you already have to confirm that it's you.</Text>
          )}

          {isCodeNeeded && !isCodeSent && (
            <Text size="sm">
              To confirm that it's you, we will send a code to <strong>{user.email}</strong>.
            </Text>
          )}

          {isCodeNeeded && isCodeSent && (
            <FormField
              control={form.control}
              name="code"
              rules={{
                pattern: {
                  value: /^\d{6}$/,
                  message: "Enter the 6 digits from the email",
                },
                required: "Enter the 6 digits from the email",
              }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Code from your email</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          {error}

          <DialogFooter>
            <Button type="button" variant="secondary" onClick={onCancel}>
              Cancel
            </Button>

            {methods.hasPasskey && (
              <Button
                type="button"
                variant={isPasskeyOnly ? "default" : "secondary"}
                loading={isBusy && isPasskeyOnly}
                onClick={proveWithPasskey}
              >
                Use a passkey
              </Button>
            )}

            {isCodeNeeded && (
              <Button
                type="button"
                variant={isCodeSent ? "secondary" : "default"}
                loading={isBusy && !isCodeSent}
                onClick={sendCode}
              >
                {isCodeSent ? "Send a new code" : "Send code"}
              </Button>
            )}

            {(methods.hasPassword || isCodeSent) && (
              <Button type="submit" loading={isBusy}>
                Continue
              </Button>
            )}
          </DialogFooter>
        </fieldset>
      </form>
    </Form>
  );
};

const signInAgain = async () => {
  await auth.signOut();

  window.location.assign(
    formatPath(`/signin?returnTo=${encodeURIComponent(window.location.pathname)}`),
  );
};

const loadMethods = async (
  fate: ReturnType<typeof useFateClient>,
): Promise<TConfirmationMethods> => {
  // Read again each time: the last passkey may have been added or deleted since.
  const { passkeyProof } = await fate.request(passkeyProofRequest(), {
    mode: "network-only",
  });

  if (!passkeyProof) {
    throw new AppError(AppErrorCode.UNAUTHORIZED);
  }

  const { data } = await fate.readView(PasskeyProofView, passkeyProof);

  return {
    hasPassword: data.hasPassword,
    hasPasskey: data.hasPasskey,
  };
};

const getProofErrorMessage = (code: string) =>
  match(code)
    .with("IDENTITY_NOT_CONFIRMED", () => "That isn't right. Please try again.")
    .with("PASSKEY_NOT_USED", () => "Your passkey wasn't used. Please try again.")
    .with(
      AppErrorCode.TOO_MANY_REQUESTS,
      () => "There were too many attempts. Please wait 15 minutes and try again.",
    )
    .otherwise(() => "Something went wrong. Please try again.");
