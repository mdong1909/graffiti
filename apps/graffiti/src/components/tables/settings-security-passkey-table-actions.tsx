import { ZNameSchema } from "@graffiti/shared/types/name.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import {
  Dialog,
  DialogClose,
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
import { Box, Fieldset, Group } from "@mantine/core";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { authClient } from "../../client/auth-client";

import classes from "./tables.module.css";

export type SettingsSecurityPasskeyTableActionsProps = {
  className?: string;
  passkeyId: string;
  passkeyName: string;
  onChange: () => Promise<void>;
};

const ZUpdatePasskeySchema = z.object({
  name: ZNameSchema,
});

type TUpdatePasskeySchema = z.infer<typeof ZUpdatePasskeySchema>;

export const SettingsSecurityPasskeyTableActions = ({
  className,
  passkeyId,
  passkeyName,
  onChange,
}: SettingsSecurityPasskeyTableActionsProps) => {
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isUpdateDialogOpen, setIsUpdateDialogOpen] = useState(false);

  const form = useForm<TUpdatePasskeySchema>({
    resolver: zodResolver(ZUpdatePasskeySchema),
    defaultValues: {
      name: passkeyName,
    },
  });

  const [isUpdatingPasskey, setIsUpdatingPasskey] = useState(false);
  const [isDeletingPasskey, setIsDeletingPasskey] = useState(false);

  const [updateError, setUpdateError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const updatePasskey = async ({ name }: TUpdatePasskeySchema) => {
    setIsUpdatingPasskey(true);
    setUpdateError(null);

    const { error } = await authClient.passkey.updatePasskey({
      id: passkeyId,
      name,
    });

    setIsUpdatingPasskey(false);

    if (error) {
      setUpdateError("We are unable to update this passkey at the moment. Please try again later.");

      return;
    }

    await onChange();

    setIsUpdateDialogOpen(false);
  };

  const deletePasskey = async () => {
    setIsDeletingPasskey(true);
    setDeleteError(null);

    const { error } = await authClient.passkey.deletePasskey({
      id: passkeyId,
    });

    setIsDeletingPasskey(false);

    if (error) {
      setDeleteError("We are unable to remove this passkey at the moment. Please try again later.");

      return;
    }

    await onChange();

    setIsDeleteDialogOpen(false);
  };

  return (
    <Group justify="flex-end" gap="xs" wrap="nowrap" className={className}>
      <Dialog
        open={isUpdateDialogOpen}
        onOpenChange={(value) => {
          if (isUpdatingPasskey) {
            return;
          }

          setUpdateError(null);
          setIsUpdateDialogOpen(value);
        }}
      >
        <DialogTrigger onClick={(e) => e.stopPropagation()} asChild>
          <Button variant="outline" size="sm">
            Edit
          </Button>
        </DialogTrigger>

        <DialogContent position="center">
          <DialogHeader>
            <DialogTitle>Update passkey</DialogTitle>

            <DialogDescription className={classes.spacedTop}>
              You are currently updating the <strong>{passkeyName}</strong> passkey.
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(updatePasskey)}>
              <Fieldset variant="unstyled" disabled={isUpdatingPasskey}>
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Name</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <DialogFooter className={classes.spacedTop}>
                  {updateError && (
                    <Box flex={1}>
                      <ControlNote>{updateError}</ControlNote>
                    </Box>
                  )}

                  <DialogClose asChild>
                    <Button type="button" variant="secondary">
                      Cancel
                    </Button>
                  </DialogClose>

                  <Button type="submit" loading={isUpdatingPasskey}>
                    Update
                  </Button>
                </DialogFooter>
              </Fieldset>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={isDeleteDialogOpen}
        onOpenChange={(value) => {
          if (isDeletingPasskey) {
            return;
          }

          setDeleteError(null);
          setIsDeleteDialogOpen(value);
        }}
      >
        <DialogTrigger onClick={(e) => e.stopPropagation()} asChild={true}>
          <Button variant="destructive" size="sm">
            Delete
          </Button>
        </DialogTrigger>

        <DialogContent position="center">
          <DialogHeader>
            <DialogTitle>Delete passkey</DialogTitle>

            <DialogDescription className={classes.spacedTop}>
              Are you sure you want to remove the <strong>{passkeyName}</strong> passkey?
            </DialogDescription>
          </DialogHeader>

          <fieldset disabled={isDeletingPasskey}>
            <DialogFooter>
              {deleteError && (
                <Box flex={1}>
                  <ControlNote>{deleteError}</ControlNote>
                </Box>
              )}

              <DialogClose asChild>
                <Button type="button" variant="secondary">
                  Cancel
                </Button>
              </DialogClose>

              <Button onClick={deletePasskey} variant="destructive" loading={isDeletingPasskey}>
                Delete
              </Button>
            </DialogFooter>
          </fieldset>
        </DialogContent>
      </Dialog>
    </Group>
  );
};
