import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { DocumentAuth } from "@graffiti/shared/types/document-auth.ts";
import type { TRecipientActionAuth } from "@graffiti/shared/types/document-auth.ts";
import { UserAuthMethod } from "@graffiti/shared/types/user-auth-method.ts";
import type { TUserAuthMethod } from "@graffiti/shared/types/user-auth-method.ts";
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
import { SkeletonBlock, SkeletonLine } from "@graffiti/ui/primitives/skeletons";
import { zodResolver } from "@hookform/resolvers/zod";
import { Group, Stack } from "@mantine/core";
import { useEffect, useState } from "react";
import { useFateClient } from "react-fate";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { ViewerAuthMethodsView, viewerAuthMethodsRequest } from "~/client/account/views";

import { useRequiredDocumentSigningAuthContext } from "./document-signing-auth-provider";
import { DocumentSigningAuthSetPassword } from "./document-signing-auth-set-password";

export type DocumentSigningAuthPasswordProps = {
  open: boolean;
  onOpenChange: (value: boolean) => void;
  onReauthFormSubmit: (values?: TRecipientActionAuth) => Promise<void> | void;
};

const ZPasswordAuthFormSchema = z.object({
  password: z
    .string()
    .min(1, { message: "Password is required" })
    .max(72, { message: "Password must be at most 72 characters long" }),
});

type TPasswordAuthFormSchema = z.infer<typeof ZPasswordAuthFormSchema>;

export const DocumentSigningAuthPassword = ({
  onReauthFormSubmit,
  open,
  onOpenChange,
}: DocumentSigningAuthPasswordProps) => {
  const { user, isCurrentlyAuthenticating, setIsCurrentlyAuthenticating } =
    useRequiredDocumentSigningAuthContext();

  const fate = useFateClient();

  // Fetched on demand since this is only needed once the user opts for password auth.
  const [authMethods, setAuthMethods] = useState<ReadonlyArray<TUserAuthMethod> | null>(null);
  const [isAuthMethodsPending, setIsAuthMethodsPending] = useState(true);

  useEffect(() => {
    if (!user) {
      return;
    }

    let isCurrent = true;

    void fate
      .request(viewerAuthMethodsRequest(), { mode: "network-only" })
      .then(async ({ viewer }) =>
        viewer ? await fate.readView(ViewerAuthMethodsView, viewer) : null,
      )
      .then((snapshot) => {
        if (isCurrent && snapshot) {
          setAuthMethods(snapshot.data.authMethods);
        }
      })
      .catch(() => null)
      .finally(() => {
        if (isCurrent) {
          setIsAuthMethodsPending(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [user?.id]);

  const form = useForm<TPasswordAuthFormSchema>({
    resolver: zodResolver(ZPasswordAuthFormSchema),
    defaultValues: {
      password: "",
    },
  });

  const [formErrorCode, setFormErrorCode] = useState<string | null>(null);

  // If the query fails we fall through to the regular password form rather than blocking.
  const isPasswordSetupRequired =
    !!user && !!authMethods && !authMethods.includes(UserAuthMethod.PASSWORD);

  const onFormSubmit = async ({ password }: TPasswordAuthFormSchema) => {
    try {
      setIsCurrentlyAuthenticating(true);

      await onReauthFormSubmit({
        type: DocumentAuth.PASSWORD,
        password,
      });

      setIsCurrentlyAuthenticating(false);

      onOpenChange(false);
    } catch (error_) {
      setIsCurrentlyAuthenticating(false);

      const error = AppError.parseError(error_);
      setFormErrorCode(error.code);
    }
  };

  const [previousOpen, setPreviousOpen] = useState(open);

  if (open !== previousOpen) {
    setPreviousOpen(open);
    setFormErrorCode(null);
  }

  useEffect(() => {
    form.reset({
      password: "",
    });
  }, [open]);

  if (user && isAuthMethodsPending) {
    return <PasswordFormSkeleton />;
  }

  if (isPasswordSetupRequired) {
    return <DocumentSigningAuthSetPassword onOpenChange={onOpenChange} />;
  }

  return (
    <Form {...form}>
      {/* method="post" so a pre-hydration native submit can't leak the password into the URL. */}
      <form method="post" onSubmit={form.handleSubmit(onFormSubmit)}>
        <fieldset disabled={isCurrentlyAuthenticating}>
          <Stack gap="md">
            {formErrorCode && (
              <Notice tone="danger" title="Unauthorized">
                We were unable to verify your details. Please try again or contact support
              </Notice>
            )}

            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>Password</FormLabel>

                  <FormControl>
                    <Input
                      type="password"
                      placeholder="Enter your password"
                      {...field}
                      autoComplete="current-password"
                    />
                  </FormControl>

                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>

              <Button type="submit" loading={isCurrentlyAuthenticating}>
                Sign
              </Button>
            </DialogFooter>
          </Stack>
        </fieldset>
      </form>
    </Form>
  );
};

const PasswordFormSkeleton = () => (
  <Stack gap="md" aria-busy>
    <Stack gap="xs">
      <SkeletonLine width={80} />
      <SkeletonBlock height={36} />
    </Stack>

    <Group justify="flex-end" gap="sm">
      <SkeletonLine width={80} height={36} />
      <SkeletonLine width={80} height={36} />
    </Group>
  </Stack>
);
