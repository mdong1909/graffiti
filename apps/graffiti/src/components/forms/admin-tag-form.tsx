import { ADMIN_TAG_DESCRIPTION_MAX_LENGTH } from '@graffiti/lib/constants/admin-tags';
import { ADMIN_TAG_TYPE_MAP } from '@graffiti/lib/constants/admin-tags-translations';
import { ZAdminTagTypeSchema } from '@graffiti/lib/types/admin-tags';
import { ZAdminTagDataSchema } from '@graffiti/lib/types/admin/tags';
import type { TAdminTagData } from '@graffiti/lib/types/admin/tags';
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
import { Fieldset, Stack } from '@mantine/core';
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
        <Fieldset variant="unstyled" disabled={form.formState.isSubmitting}>
          <Stack gap="md">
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
          </Stack>
        </Fieldset>
      </form>
    </Form>
  );
};
