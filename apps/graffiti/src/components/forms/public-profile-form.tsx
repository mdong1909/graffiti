import type { TeamProfile } from "@graffiti/db/types";
import { useCopyToClipboard } from "@graffiti/lib/client-only/hooks/use-copy-to-clipboard";
import { useSession } from "@graffiti/lib/client-only/providers/session";
import { AppError, AppErrorCode } from "@graffiti/lib/errors/app-error";
import {
  MAX_PROFILE_BIO_LENGTH,
  ZUpdateTeamRequestSchema,
} from "@graffiti/lib/types/team/update-team.types";
import { formatUserProfilePath } from "@graffiti/lib/utils/public-profiles";
import { isPersonalLayout } from "@graffiti/lib/utils/teams";
import { cn } from "@graffiti/ui/lib/utils";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Input } from "@graffiti/ui/primitives/input";
import { Textarea } from "@graffiti/ui/primitives/textarea";
import { useFlash } from "@graffiti/ui/primitives/use-flash";
import { zodResolver } from "@hookform/resolvers/zod";
import { Fieldset, Group, Text } from "@mantine/core";
import { CheckSquareIcon, CopyIcon } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { useCurrentTeam } from "~/providers/team";

import formClasses from "./form.module.css";
import classes from "./public-profile-form.module.css";

const ZPublicProfileFormSchema = ZUpdateTeamRequestSchema.shape.data.pick({
  profileBio: true,
  url: true,
});

export type TPublicProfileFormSchema = z.infer<typeof ZPublicProfileFormSchema>;

export type PublicProfileFormProps = {
  className?: string;
  onProfileUpdate: (data: TPublicProfileFormSchema) => Promise<void>;
  profile: TeamProfile;
};
export const PublicProfileForm = ({
  className,
  profile,
  onProfileUpdate,
}: PublicProfileFormProps) => {
  const saved = useFlash(5000);

  const [, copy] = useCopyToClipboard();

  const [copiedTimeout, setCopiedTimeout] = useState<NodeJS.Timeout | null>(null);

  const { teams } = useSession();

  const isPersonalLayoutMode = isPersonalLayout(teams);

  const team = useCurrentTeam();

  const form = useForm<TPublicProfileFormSchema>({
    values: {
      url: team.url,
      profileBio: profile?.bio ?? "",
    },
    resolver: zodResolver(ZPublicProfileFormSchema),
  });

  const isSubmitting = form.formState.isSubmitting;

  const onFormSubmit = async (data: TPublicProfileFormSchema) => {
    try {
      await onProfileUpdate(data);

      saved.flash();

      form.reset({
        url: data.url,
        profileBio: data.profileBio,
      });
    } catch (error_) {
      const error = AppError.parseError(error_);

      switch (error.code) {
        case AppErrorCode.ALREADY_EXISTS:
        case "PREMIUM_PROFILE_URL":
        case "PROFILE_URL_TAKEN":
          form.setError("url", {
            type: "manual",
            message: error.message,
          });

          break;

        default:
          form.setError("root", {
            message:
              "We encountered an unknown error while attempting to update your public profile. Please try again later.",
          });
      }
    }
  };

  const onCopy = async () => {
    await copy(formatUserProfilePath(form.getValues("url") ?? ""));

    if (copiedTimeout) {
      clearTimeout(copiedTimeout);
    }

    setCopiedTimeout(
      setTimeout(() => {
        setCopiedTimeout(null);
      }, 2000),
    );
  };

  return (
    <Form {...form}>
      <form className={cn(formClasses.form, className)} onSubmit={form.handleSubmit(onFormSubmit)}>
        <Fieldset variant="unstyled" className={formClasses.stack} disabled={isSubmitting}>
          <FormField
            control={form.control}
            name="url"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Public profile URL</FormLabel>
                <FormControl>
                  <Input {...field} disabled={field.disabled || !isPersonalLayoutMode} />
                </FormControl>

                {!isPersonalLayoutMode && (
                  <Text size="xs" c="dimmed">
                    You can update the profile URL by updating the team URL in the general settings
                    page.
                  </Text>
                )}

                <div className={classes.urlRow}>
                  {!form.formState.errors.url && (
                    <Text size="sm" c="dimmed" component="div">
                      {field.value ? (
                        <button
                          type="button"
                          className={classes.urlButton}
                          onClick={async () => onCopy()}
                        >
                          <span>
                            {formatUserProfilePath("").replace(/https?:\/\//, "")}
                            <span className={classes.urlSlug}>{field.value}</span>
                          </span>

                          <span className={classes.copyIcon}>
                            <AnimatePresence mode="wait" initial={false}>
                              <motion.span
                                key={copiedTimeout ? "copied" : "copy"}
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0, transition: { duration: 0.1 } }}
                                className={classes.copyIconInner}
                              >
                                {copiedTimeout ? (
                                  <CheckSquareIcon size={14} />
                                ) : (
                                  <CopyIcon size={14} />
                                )}
                              </motion.span>
                            </AnimatePresence>
                          </span>
                        </button>
                      ) : (
                        <p>A unique URL to access your profile</p>
                      )}
                    </Text>
                  )}

                  <FormMessage />
                </div>
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="profileBio"
            render={({ field }) => {
              const remaningLength = MAX_PROFILE_BIO_LENGTH - (field.value || "").length;

              return (
                <FormItem>
                  <FormLabel>Bio</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      placeholder="Write a description to display on your public profile"
                    />
                  </FormControl>

                  {!form.formState.errors.profileBio && (
                    <Text size="sm" c="dimmed">
                      {remaningLength >= 0
                        ? `${remaningLength} ${remaningLength === 1 ? "character" : "characters"} remaining`
                        : `${Math.abs(remaningLength)} ${Math.abs(remaningLength) === 1 ? "character" : "characters"} over the limit`}
                    </Text>
                  )}

                  <FormMessage />
                </FormItem>
              );
            }}
          />

          <Group justify="flex-end" gap="md">
            {form.formState.errors.root ? (
              <ControlNote>{form.formState.errors.root.message}</ControlNote>
            ) : (
              <ControlNote tone="positive">
                {saved.isOn && "Your public profile has been updated."}
              </ControlNote>
            )}

            <AnimatePresence>
              {form.formState.isDirty && (
                <motion.div
                  initial={{
                    opacity: 0,
                  }}
                  animate={{
                    opacity: 1,
                  }}
                  exit={{
                    opacity: 0,
                  }}
                >
                  <Button type="button" variant="secondary" onClick={() => form.reset()}>
                    Reset
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>

            <Button
              type="submit"
              disabled={!form.formState.isDirty}
              loading={form.formState.isSubmitting}
            >
              Update
            </Button>
          </Group>
        </Fieldset>
      </form>
    </Form>
  );
};
