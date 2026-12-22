import { Button } from "@graffiti/ui/primitives/button";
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
import { Textarea } from "@graffiti/ui/primitives/textarea";
import { zodResolver } from "@hookform/resolvers/zod";
import { Box, Stack } from "@mantine/core";
import { ProhibitIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { rejectSigning } from "~/client/signing/sign-routes";

import { useSearchParams } from "../../../../src/client/use-search-params";

const ZRejectDocumentFormSchema = z.object({
  reason: z.string().max(500, "Reason must be less than 500 characters"),
});

type TRejectDocumentFormSchema = z.infer<typeof ZRejectDocumentFormSchema>;

export interface DocumentSigningRejectDialogProps {
  envelopeId: string;
  token: string;
  onRejected?: (reason: string) => void | Promise<void>;
  trigger?: React.ReactNode;
}

export function DocumentSigningRejectDialog({
  envelopeId,
  token,
  onRejected,
  trigger,
}: DocumentSigningRejectDialogProps) {
  const [searchParams] = useSearchParams();

  const [isOpen, setIsOpen] = useState(false);
  const [rejectError, setRejectError] = useState<string | null>(null);

  const form = useForm<TRejectDocumentFormSchema>({
    resolver: zodResolver(ZRejectDocumentFormSchema),
    defaultValues: {
      reason: "",
    },
  });

  const onRejectDocument = async ({ reason }: TRejectDocumentFormSchema) => {
    setRejectError(null);

    try {
      await rejectSigning(token, {
        envelopeId,
        reason,
      });

      setIsOpen(false);

      if (onRejected) {
        await onRejected(reason);
      } else {
        window.location.href = `/sign/${token}/rejected`;
      }
    } catch {
      setRejectError("An error occurred while rejecting the document. Please try again.");
    }
  };

  useEffect(() => {
    if (searchParams?.get("reject") === "true") {
      setIsOpen(true);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) {
      form.reset();
      setRejectError(null);
    }
  }, [isOpen]);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {trigger ?? <Button variant="outline">Reject Document</Button>}
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader icon={ProhibitIcon}>
          <DialogTitle>Reject this document?</DialogTitle>

          <DialogDescription>
            The document owner will be told, along with any reason you give. This can't be undone.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <Stack component="form" gap="md" onSubmit={form.handleSubmit(onRejectDocument)}>
            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reason</FormLabel>

                  <FormControl>
                    <Textarea
                      {...field}
                      rows={4}
                      placeholder="Why are you rejecting this document?"
                      disabled={form.formState.isSubmitting}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              {rejectError && (
                <Box flex={1}>
                  <ControlNote>{rejectError}</ControlNote>
                </Box>
              )}

              <Button
                type="button"
                variant="outline"
                onClick={() => setIsOpen(false)}
                disabled={form.formState.isSubmitting}
              >
                Cancel
              </Button>

              <Button
                type="submit"
                variant="destructive"
                loading={form.formState.isSubmitting}
                disabled={!form.formState.isValid}
              >
                Reject
              </Button>
            </DialogFooter>
          </Stack>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
