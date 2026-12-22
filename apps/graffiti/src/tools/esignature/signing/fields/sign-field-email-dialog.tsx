import { zEmail } from "@graffiti/shared/utils/zod.ts";
import { Button } from "@graffiti/ui/primitives/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@graffiti/ui/primitives/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Input } from "@graffiti/ui/primitives/input";
import { zodResolver } from "@hookform/resolvers/zod";
import { createCallable } from "react-call";
import { useForm } from "react-hook-form";
import { z } from "zod";

import shared from "../../../../client/ui/dialogs.module.css";

const ZSignFieldEmailFormSchema = z.object({
  email: zEmail().min(1, { message: "Email is required" }),
});

type TSignFieldEmailFormSchema = z.infer<typeof ZSignFieldEmailFormSchema>;

export type SignFieldEmailDialogProps = {
  placeholderEmail: string | null;
};

export const SignFieldEmailDialog = createCallable<SignFieldEmailDialogProps, string | null>(
  ({ call, placeholderEmail }) => {
    const form = useForm<TSignFieldEmailFormSchema>({
      resolver: zodResolver(ZSignFieldEmailFormSchema),
      defaultValues: {
        email: placeholderEmail || "",
      },
    });

    return (
      <Dialog open={true} onOpenChange={(value) => (!value ? call.end(null) : null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enter Email</DialogTitle>

            <DialogDescription className={shared.spaced}>
              Please enter your email address
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit((data) => call.end(data.email))}>
              <fieldset className={shared.form} disabled={form.formState.isSubmitting}>
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <DialogFooter>
                  <Button type="button" variant="secondary" onClick={() => call.end(null)}>
                    Cancel
                  </Button>

                  <Button type="submit">Enter</Button>
                </DialogFooter>
              </fieldset>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    );
  },
);
