import { Button } from '@documenso/ui/primitives/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@documenso/ui/primitives/dialog';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@documenso/ui/primitives/form/form';
import { Input } from '@documenso/ui/primitives/input';
import { zodResolver } from '@hookform/resolvers/zod';
import { createCallable } from 'react-call';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

const ZSignFieldNameFormSchema = z.object({
  name: z.string().min(1, { message: 'Name is required' }),
});

type TSignFieldNameFormSchema = z.infer<typeof ZSignFieldNameFormSchema>;

export type SignFieldNameDialogProps = Record<string, never>;

export const SignFieldNameDialog = createCallable<SignFieldNameDialogProps, string | null>(({ call }) => {
  const form = useForm<TSignFieldNameFormSchema>({
    resolver: zodResolver(ZSignFieldNameFormSchema),
    defaultValues: {
      name: '',
    },
  });

  return (
    <Dialog open={true} onOpenChange={(value) => (!value ? call.end(null) : null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Enter Name</DialogTitle>

          <DialogDescription className="mt-4">Please enter your full name</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit((data) => call.end(data.name))}>
            <fieldset className="flex h-full flex-col space-y-4" disabled={form.formState.isSubmitting}>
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
});
