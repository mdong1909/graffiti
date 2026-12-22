import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { ZNameSchema } from "@graffiti/shared/types/name.ts";
import { ZTeamUrlSchema } from "@graffiti/shared/types/team-url.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import type { DialogProps } from "@graffiti/ui/primitives/dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@graffiti/ui/primitives/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Input } from "@graffiti/ui/primitives/input";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "@void/react";
import { useEffect, useState } from "react";
import { useFateClient } from "react-fate";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { AdminResultView } from "~/client/admin/teams-views";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";

import classes from "../ui/dialogs.module.css";

export type AdminTeamCreateDialogProps = {
  trigger?: React.ReactNode;
  ownerUserId: number;
} & Omit<DialogProps, "children">;

const ZCreateAdminTeamFormSchema = z.object({
  name: ZNameSchema,
  url: ZTeamUrlSchema,
});

type TCreateAdminTeamFormSchema = z.infer<typeof ZCreateAdminTeamFormSchema>;

export const AdminTeamCreateDialog = ({
  trigger,
  ownerUserId,
  ...props
}: AdminTeamCreateDialogProps) => {
  const [open, setOpen] = useState(false);

  const router = useRouter();

  const form = useForm({
    resolver: zodResolver(ZCreateAdminTeamFormSchema),
    defaultValues: {
      name: "",
      url: "",
    },
  });

  const fate = useFateClient();

  const onFormSubmit = async ({ name, url }: TCreateAdminTeamFormSchema) => {
    try {
      const team = await unwrapMutation(
        fate.mutations.adminTeam.create({
          input: {
            ownerUserId,
            data: {
              name,
              url,
            },
          },
          view: AdminResultView,
        }),
      );

      await router.visit(`/admin/teams/${team.id}`);

      setOpen(false);
    } catch (error_) {
      const error = AppError.parseError(error_);

      logger.error(error);

      form.setError("root", {
        message:
          "We encountered an unknown error while attempting to create a team. Please try again later.",
      });
    }
  };

  useEffect(() => {
    form.reset();
  }, [open, form]);

  return (
    <Dialog
      {...props}
      open={open}
      onOpenChange={(value) => !form.formState.isSubmitting && setOpen(value)}
    >
      <DialogTrigger onClick={(e) => e.stopPropagation()} asChild={true}>
        {trigger ?? (
          <Button className={classes.noShrink} variant="secondary">
            Create team
          </Button>
        )}
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Create team</DialogTitle>

          <DialogDescription>Create a team owned by this user</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onFormSubmit)}>
            <fieldset className={classes.form} disabled={form.formState.isSubmitting}>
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
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                {form.formState.errors.root?.message && (
                  <div className={classes.grow}>
                    <ControlNote>{form.formState.errors.root.message}</ControlNote>
                  </div>
                )}

                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                  Cancel
                </Button>

                <Button
                  type="submit"
                  data-testid="dialog-create-team-button"
                  loading={form.formState.isSubmitting}
                >
                  Create
                </Button>
              </DialogFooter>
            </fieldset>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
