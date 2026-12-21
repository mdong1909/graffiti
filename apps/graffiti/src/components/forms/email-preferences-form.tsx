import { TeamType } from '@graffiti/db/enums';
import type { TeamGlobalSettings } from '@graffiti/db/types';
import { useSession } from '@graffiti/lib/client-only/providers/session';
import { DEFAULT_DOCUMENT_EMAIL_SETTINGS, ZDocumentEmailSettingsSchema } from '@graffiti/lib/types/document-email';
import { zEmail } from '@graffiti/lib/utils/zod';
import { DocumentEmailCheckboxes } from '@graffiti/ui/components/document/document-email-checkboxes';
import { Alert } from '@graffiti/ui/primitives/alert';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@graffiti/ui/primitives/form/form';
import { Input } from '@graffiti/ui/primitives/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@graffiti/ui/primitives/select';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { useCurrentTeam } from '~/providers/team';

import { FormStickySaveBar } from './form-sticky-save-bar';

const ZEmailPreferencesFormSchema = z.object({
  emailReplyTo: zEmail().nullable(),
  emailDocumentSettings: ZDocumentEmailSettingsSchema,
  includeSenderDetails: z.boolean(),
});

export type TEmailPreferencesFormSchema = z.infer<typeof ZEmailPreferencesFormSchema>;

type SettingsSubset = Pick<TeamGlobalSettings, 'emailReplyTo' | 'emailDocumentSettings' | 'includeSenderDetails'>;

export type EmailPreferencesFormProps = {
  settings: SettingsSubset;
  onFormSubmit: (data: TEmailPreferencesFormSchema) => Promise<void>;
};

export const EmailPreferencesForm = ({ settings, onFormSubmit }: EmailPreferencesFormProps) => {
  const { user } = useSession();
  const team = useCurrentTeam();

  const isPersonalTeam = team.type === TeamType.PERSONAL;

  const placeholderEmail = user.email ?? 'user@example.com';

  const form = useForm<z.input<typeof ZEmailPreferencesFormSchema>, unknown, TEmailPreferencesFormSchema>({
    defaultValues: {
      emailReplyTo: settings.emailReplyTo,
      emailDocumentSettings: settings.emailDocumentSettings,
      includeSenderDetails: settings.includeSenderDetails,
    },
    resolver: zodResolver(ZEmailPreferencesFormSchema),
  });

  const handleFormSubmit = form.handleSubmit(async (data) => {
    try {
      await onFormSubmit(data);
    } catch {
      // The page handler surfaces its own error toast. Keep the form dirty so
      // the save bar stays visible and the user can retry.
      return;
    }

    form.reset(data);
  });

  return (
    <Form {...form}>
      <form onSubmit={handleFormSubmit}>
        <fieldset className="flex h-full flex-col gap-y-6" disabled={form.formState.isSubmitting}>
          <FormField
            control={form.control}
            name="emailReplyTo"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Reply to email</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    value={field.value ?? ''}
                    onChange={(value) => field.onChange(value.target.value || null)}
                    placeholder="noreply@example.com"
                    type="email"
                  />
                </FormControl>
                <FormMessage />
                <FormDescription>
                  The email address which will show up in the "Reply To" field in emails
                </FormDescription>
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="emailDocumentSettings"
            render={({ field }) => (
              <FormItem className="flex-1">
                <FormLabel>Default Email Settings</FormLabel>
                <div className="space-y-2 rounded-md border p-4">
                  <DocumentEmailCheckboxes
                    value={{ ...DEFAULT_DOCUMENT_EMAIL_SETTINGS, ...field.value }}
                    onChange={(value) => field.onChange(value)}
                  />
                </div>

                <FormDescription>
                  Controls the default email settings when new documents or templates are created. Updating these
                  settings will not affect existing documents or templates.
                </FormDescription>
              </FormItem>
            )}
          />

          {!isPersonalTeam && (
            <FormField
              control={form.control}
              name="includeSenderDetails"
              render={({ field }) => (
                <FormItem className="flex-1">
                  <FormLabel>Include Sender Details</FormLabel>
                  <FormControl>
                    <Select
                      {...field}
                      value={field.value.toString()}
                      onValueChange={(value) => field.onChange(value === 'true')}
                    >
                      <SelectTrigger
                        className="bg-background text-muted-foreground"
                        data-testid="include-sender-details-trigger"
                      >
                        <SelectValue />
                      </SelectTrigger>

                      <SelectContent>
                        <SelectItem value="true">Yes</SelectItem>

                        <SelectItem value="false">No</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormControl>

                  <div className="pt-2">
                    <div className="font-medium text-muted-foreground text-xs">Preview</div>

                    <Alert variant="neutral" className="mt-1 px-2.5 py-1.5 text-sm">
                      {field.value ? (
                        <>"{placeholderEmail}" on behalf of "Team Name" has invited you to sign "example document".</>
                      ) : (
                        <>"Team Name" has invited you to sign "example document".</>
                      )}
                    </Alert>
                  </div>

                  <FormDescription>
                    Choose Yes to show the individual sender's name alongside the team name in signing invitations.
                    Choose No to show only the team name.
                    <span className="mt-2 block">
                      If a custom message has been provided while configuring the document, it replaces the default body
                      text, but the heading still follows this setting.
                    </span>
                  </FormDescription>
                </FormItem>
              )}
            />
          )}

          <FormStickySaveBar
            isDirty={form.formState.isDirty}
            isSubmitting={form.formState.isSubmitting}
            onReset={() => form.reset()}
          />
        </fieldset>
      </form>
    </Form>
  );
};
