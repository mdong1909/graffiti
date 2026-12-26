import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { ZSetUpEstateSchema } from "@graffiti/shared/types/auth/set-up-estate.ts";
import type { TSetUpEstate } from "@graffiti/shared/types/auth/set-up-estate.ts";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Notice } from "@graffiti/ui/Notice";
import { zodResolver } from "@hookform/resolvers/zod";
import { Box, Divider, Fieldset, PasswordInput, Text, TextInput, Title } from "@mantine/core";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { postAppRoute } from "~/client/team/post-app-route";

import formClasses from "../ui/form.module.css";
import classes from "./auth-page.module.css";

/** The form that creates the estate and its first admin, shown until there is an estate. */
export const SetUpEstateForm = () => {
  const [setupError, setSetupError] = useState<string | null>(null);

  const form = useForm<TSetUpEstate>({
    defaultValues: {
      setupKey: "",
      estateName: "",
      name: "",
      email: "",
      password: "",
    },
    resolver: zodResolver(ZSetUpEstateSchema),
  });

  const isSubmitting = form.formState.isSubmitting;

  const onFormSubmit = async (values: TSetUpEstate) => {
    setSetupError(null);

    try {
      await postAppRoute("/api/setup", values);

      window.location.assign("/");
    } catch (error) {
      const { code } = AppError.parseError(error);

      if (code === AppErrorCode.UNAUTHORIZED) {
        form.setError("setupKey", { message: "This isn't the setup key." }, { shouldFocus: true });

        return;
      }

      setSetupError(SETUP_ERROR_MESSAGES[code] ?? UNKNOWN_ERROR_MESSAGE);
    }
  };

  return (
    <Box w="100%" maw="32rem">
      <div className={classes.card}>
        <Title order={1} size="h2">
          Set up Graffiti
        </Title>

        <Text c="dimmed" size="sm" mt="xs">
          Name your estate and create its first admin. You can invite everyone else afterwards.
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
          <Fieldset variant="unstyled" className={formClasses.stack} disabled={isSubmitting}>
            {setupError && <Notice tone="danger">{setupError}</Notice>}

            <Controller
              control={form.control}
              name="setupKey"
              render={({ field, fieldState }) => (
                <PasswordInput
                  label="Setup key"
                  description="The SETUP_KEY secret of this installation"
                  error={fieldState.error?.message}
                  autoComplete="off"
                  {...field}
                />
              )}
            />

            <Controller
              control={form.control}
              name="estateName"
              render={({ field, fieldState }) => (
                <TextInput
                  label="Estate name"
                  error={fieldState.error?.message}
                  autoComplete="organization"
                  {...field}
                />
              )}
            />

            <Controller
              control={form.control}
              name="name"
              render={({ field, fieldState }) => (
                <TextInput
                  label="Your full name"
                  error={fieldState.error?.message}
                  autoComplete="name"
                  {...field}
                />
              )}
            />

            <Controller
              control={form.control}
              name="email"
              render={({ field, fieldState }) => (
                <TextInput
                  label="Email"
                  type="email"
                  error={fieldState.error?.message}
                  autoComplete="username"
                  {...field}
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
              Create admin
            </LoadingButton>
          </Fieldset>
        </form>
      </div>
    </Box>
  );
};

const UNKNOWN_ERROR_MESSAGE = "We were unable to set up the estate. Please try again.";

const SETUP_ERROR_MESSAGES: Record<string, string> = {
  [AppErrorCode.ALREADY_EXISTS]:
    "The estate is already set up, or this email already has an account. Try signing in instead.",
  [AppErrorCode.TOO_MANY_REQUESTS]: "Too many attempts. Please try again in a few minutes.",
};
