import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { ZUpdateTeamRequestSchema } from "@graffiti/shared/types/team/update-team.types.ts";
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
import { useFlash } from "@graffiti/ui/primitives/use-flash";
import { zodResolver } from "@hookform/resolvers/zod";
import { Fieldset, Group, Text } from "@mantine/core";
import { useRouter } from "@void/react";
import { useFateClient } from "react-fate";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { TeamIdView } from "~/client/team/views";

import { FormStickySaveBar } from "../ui/form-sticky-save-bar";

import classes from "../ui/form.module.css";

export type UpdateTeamDialogProps = {
  teamId: number;
  teamName: string;
  teamUrl: string;
};

const ZTeamUpdateFormSchema = ZUpdateTeamRequestSchema.shape.data.pick({
  name: true,
  url: true,
});

type TTeamUpdateFormSchema = z.infer<typeof ZTeamUpdateFormSchema>;

export const TeamUpdateForm = ({ teamId, teamName, teamUrl }: UpdateTeamDialogProps) => {
  const router = useRouter();
  const saved = useFlash(5000);

  const form = useForm({
    resolver: zodResolver(ZTeamUpdateFormSchema),
    defaultValues: {
      name: teamName,
      url: teamUrl,
    },
  });

  const fate = useFateClient();

  const onFormSubmit = async ({ name, url }: TTeamUpdateFormSchema) => {
    try {
      await unwrapMutation(
        fate.mutations.team.update({
          input: {
            data: {
              name,
              url,
            },
            teamId,
          },
          view: TeamIdView,
        }),
      );

      form.reset({
        name,
        url,
      });

      saved.flash();

      if (url !== teamUrl) {
        await router.visit(`/t/${url}/settings/general`);
      }
    } catch (error_) {
      const error = AppError.parseError(error_);

      if (error.code === AppErrorCode.ALREADY_EXISTS) {
        form.setError("url", {
          type: "manual",
          message: "This URL is already in use.",
        });

        return;
      }

      form.setError("root", {
        message:
          "We encountered an unknown error while attempting to update your team. Please try again later.",
      });
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onFormSubmit)}>
        <Fieldset
          variant="unstyled"
          className={classes.stack}
          disabled={form.formState.isSubmitting}
        >
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel required>Team Name</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="url"
            render={({ field }) => (
              <FormItem>
                <FormLabel required>Team URL</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                {!form.formState.errors.url && (
                  <Text span size="xs" c="dimmed">
                    {field.value ? (
                      `${getAppUrl()}/t/${field.value}`
                    ) : (
                      <>A unique URL to identify your team</>
                    )}
                  </Text>
                )}

                <FormMessage />
              </FormItem>
            )}
          />

          <FormStickySaveBar
            isDirty={form.formState.isDirty}
            isSubmitting={form.formState.isSubmitting}
            onReset={() => form.reset()}
          />

          <Group justify="flex-end">
            {form.formState.errors.root ? (
              <ControlNote>{form.formState.errors.root.message}</ControlNote>
            ) : (
              <ControlNote tone="positive">
                {saved.isOn && "Your team has been successfully updated."}
              </ControlNote>
            )}
          </Group>
        </Fieldset>
      </form>
    </Form>
  );
};
