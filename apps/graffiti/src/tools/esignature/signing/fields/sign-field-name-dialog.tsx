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

const ZSignFieldNameFormSchema = z.object({
  name: z.string().min(1, { message: "Name is required" }),
});

type TSignFieldNameFormSchema = z.infer<typeof ZSignFieldNameFormSchema>;

export type SignFieldNameDialogProps = Record<string, never>;

export const SignFieldNameDialog = createCallable<SignFieldNameDialogProps, string | null>(
  ({ call }) => {
    const form = useForm<TSignFieldNameFormSchema>({
      resolver: zodResolver(ZSignFieldNameFormSchema),
      defaultValues: {
        name: "",
      },
    });

    return (
      <Dialog open={true} onOpenChange={(value) => (!value ? call.end(null) : null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enter Name</DialogTitle>

            <DialogDescription className={shared.spaced}>
              Please enter your full name
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit((data) => call.end(data.name))}>
              <fieldset className={shared.form} disabled={form.formState.isSubmitting}>
                <FormField
                  control={form.control}
                  name="name"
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
