import { ADMIN_TAG_DESCRIPTION_MAX_LENGTH } from '@graffiti/lib/constants/admin-tags';
import { ADMIN_TAG_TYPE_MAP } from '@graffiti/lib/constants/admin-tags-translations';
import { ZAdminTagTypeSchema } from '@graffiti/lib/types/admin-tags';
import { ZAdminTagDataSchema } from '@graffiti/trpc/server/admin-router/tags/create-admin-tag.types';
import type { TAdminTagData } from '@graffiti/trpc/server/admin-router/tags/create-admin-tag.types';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@graffiti/ui/primitives/form/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@graffiti/ui/primitives/select';
import { Textarea } from '@graffiti/ui/primitives/textarea';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

export type AdminTagFormProps = {
  defaultValues: TAdminTagData;

  /**
   * When hidden, the tag keeps the type from `defaultValues`.
   */
  showTypeField?: boolean;
  onFormSubmit: (data: TAdminTagData) => Promise<void>;
  formSubmitTrigger: React.ReactNode;
};

export const AdminTagForm = ({
  defaultValues,
  showTypeField = true,
  onFormSubmit,
  formSubmitTrigger,
}: AdminTagFormProps) => {
  const form = useForm<TAdminTagData>({
    resolver: zodResolver(ZAdminTagDataSchema),
    defaultValues,
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onFormSubmit)}>
        <fieldset className="flex flex-col gap-y-4" disabled={form.formState.isSubmitting}>
          {showTypeField && (
            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>Type</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {ZAdminTagTypeSchema.options.map((type) => (
                        <SelectItem key={type} value={type}>
                          {ADMIN_TAG_TYPE_MAP[type]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel required>Description</FormLabel>
                <FormControl>
                  <Textarea
                    {...field}
                    autoFocus
                    className="min-h-24"
                    maxLength={ADMIN_TAG_DESCRIPTION_MAX_LENGTH}
                    placeholder="e.g. Changed X setting because of Y"
                  />
                </FormControl>
                <FormMessage />

                <FormDescription>Only admins can see this.</FormDescription>
              </FormItem>
            )}
          />

          {formSubmitTrigger}
        </fieldset>
      </form>
    </Form>
  );
};
