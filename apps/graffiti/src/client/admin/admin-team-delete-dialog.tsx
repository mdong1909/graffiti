import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { Checkbox } from "@graffiti/ui/primitives/checkbox";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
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
import { Notice } from "@graffiti/ui/primitives/notice";
import { zodResolver } from "@hookform/resolvers/zod";
import { Text } from "@mantine/core";
import { useEffect, useState } from "react";
import { useFateClient } from "react-fate";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { AdminResultView } from "~/client/admin/teams-views";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";

import classes from "../ui/dialogs.module.css";

export type AdminTeamDeleteDialogProps = {
  teamId: number;
  teamName: string;
  trigger?: React.ReactNode;
};

export const AdminTeamDeleteDialog = ({
  teamId,
  teamName,
  trigger,
}: AdminTeamDeleteDialogProps) => {
  const [open, setOpen] = useState(false);

  const deleteMessage = `delete ${teamName}`;

  const ZAdminDeleteTeamFormSchema = z.object({
    teamName: z.literal(deleteMessage, {
      message: `You must enter '${deleteMessage}' to proceed`,
    }),
    sendEmailToOwner: z.boolean(),
  });

  type TAdminDeleteTeamFormSchema = z.infer<typeof ZAdminDeleteTeamFormSchema>;

  const form = useForm<TAdminDeleteTeamFormSchema>({
    resolver: zodResolver(ZAdminDeleteTeamFormSchema),
    defaultValues: {
      teamName: "",
      sendEmailToOwner: true,
    },
  });

  const fate = useFateClient();

  const onFormSubmit = async (values: TAdminDeleteTeamFormSchema) => {
    try {
      await unwrapMutation(
        fate.mutations.adminTeam.delete({
          input: {
            teamId,
            teamName,
            sendEmailToOwner: values.sendEmailToOwner,
          },
          view: AdminResultView,
        }),
      );

      setOpen(false);
    } catch (error_) {
      const error = AppError.parseError(error_);
      logger.error(error);

      form.setError("root", {
        message:
          "We encountered an error while attempting to delete this team. Please try again later.",
      });
    }
  };

  useEffect(() => {
    if (!open) {
      form.reset();
    }
  }, [open, form]);

  return (
    <Dialog open={open} onOpenChange={(value) => !form.formState.isSubmitting && setOpen(value)}>
      <DialogTrigger asChild>
        {trigger ?? <Button variant="destructive">Delete</Button>}
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Delete team</DialogTitle>

          <DialogDescription>
            You are about to delete{" "}
            <Text span fw={600}>
              {teamName}
            </Text>
            . This action is not reversible. All documents will be orphaned to the deleted-account
            service account.
          </DialogDescription>
        </DialogHeader>

        <Notice tone="danger">
          The deletion will run in the background, and can take up to a few minutes to complete. Do
          not re-run this deletion.
        </Notice>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onFormSubmit)}>
            <fieldset className={classes.form} disabled={form.formState.isSubmitting}>
              <FormField
                control={form.control}
                name="teamName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Confirm by typing <span className={classes.danger}>{deleteMessage}</span>
                    </FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="sendEmailToOwner"
                render={({ field }) => (
                  <FormItem className={classes.checkRow}>
                    <FormControl>
                      <Checkbox
                        id="admin-delete-team-send-email"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>

                    <label htmlFor="admin-delete-team-send-email" className={classes.checkLabel}>
                      Email the team owner to notify them of the deletion.
                    </label>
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

                <Button type="submit" variant="destructive" loading={form.formState.isSubmitting}>
                  Delete
                </Button>
              </DialogFooter>
            </fieldset>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
