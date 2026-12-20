import { Button } from '@documenso/ui/primitives/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@documenso/ui/primitives/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@documenso/ui/primitives/form/form';
import { Input } from '@documenso/ui/primitives/input';
import { zodResolver } from '@hookform/resolvers/zod';
import { createCallable } from 'react-call';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

const ZSignFieldInitialsFormSchema = z.object({
  initials: z.string().min(1, { message: 'Initials are required' }),
});

type TSignFieldInitialsFormSchema = z.infer<typeof ZSignFieldInitialsFormSchema>;

export type SignFieldInitialsDialogProps = Record<string, never>;

export const SignFieldInitialsDialog = createCallable<SignFieldInitialsDialogProps, string | null>(({ call }) => {
  const form = useForm<TSignFieldInitialsFormSchema>({
    resolver: zodResolver(ZSignFieldInitialsFormSchema),
    defaultValues: {
      initials: '',
    },
  });

  return (
    <Dialog open={true} onOpenChange={(value) => (!value ? call.end(null) : null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Enter Initials</DialogTitle>

          <DialogDescription className="mt-4">Please enter your initials</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit((data) => call.end(data.initials))}>
            <fieldset className="flex h-full flex-col space-y-4" disabled={form.formState.isSubmitting}>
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
});
