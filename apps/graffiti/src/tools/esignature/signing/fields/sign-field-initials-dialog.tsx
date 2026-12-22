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
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Input } from "@graffiti/ui/primitives/input";
import { zodResolver } from "@hookform/resolvers/zod";
import { createCallable } from "react-call";
import { useForm } from "react-hook-form";
import { z } from "zod";

import shared from "../../../../client/ui/dialogs.module.css";

const ZSignFieldInitialsFormSchema = z.object({
  initials: z.string().min(1, { message: "Initials are required" }),
});

type TSignFieldInitialsFormSchema = z.infer<typeof ZSignFieldInitialsFormSchema>;

export type SignFieldInitialsDialogProps = Record<string, never>;

export const SignFieldInitialsDialog = createCallable<SignFieldInitialsDialogProps, string | null>(
  ({ call }) => {
    const form = useForm<TSignFieldInitialsFormSchema>({
      resolver: zodResolver(ZSignFieldInitialsFormSchema),
      defaultValues: {
        initials: "",
      },
    });

    return (
      <Dialog open={true} onOpenChange={(value) => (!value ? call.end(null) : null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enter Initials</DialogTitle>

            <DialogDescription className={shared.spaced}>
              Please enter your initials
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit((data) => call.end(data.initials))}>
              <fieldset className={shared.form} disabled={form.formState.isSubmitting}>
                <FormField
                  control={form.control}
                  name="initials"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Initials</FormLabel>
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
