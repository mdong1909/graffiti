import {
  SITE_SETTINGS_BANNER_ID,
  ZSiteSettingsBannerSchema,
} from '@graffiti/lib/server-only/site-settings/schemas/banner';
import type { TSiteSettingsBannerSchema } from '@graffiti/lib/server-only/site-settings/schemas/banner';
import { trpc as trpcReact } from '@graffiti/trpc/react';
import { Button } from '@graffiti/ui/primitives/button';
import { ColorPicker } from '@graffiti/ui/primitives/color-picker';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@graffiti/ui/primitives/form/form';
import { Switch } from '@graffiti/ui/primitives/switch';
import { Textarea } from '@graffiti/ui/primitives/textarea';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from '@void/react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';

import { useCspNonce } from '~/utils/nonce';

const ZBannerFormSchema = ZSiteSettingsBannerSchema;

type TBannerFormInput = z.input<typeof ZBannerFormSchema>;
type TBannerFormSchema = z.output<typeof ZBannerFormSchema>;

type AdminSiteBannerSectionProps = {
  banner: TSiteSettingsBannerSchema | undefined;
};

export const AdminSiteBannerSection = ({ banner }: AdminSiteBannerSectionProps) => {
  const nonce = useCspNonce();

  const { toast } = useToast();
  const router = useRouter();

  const form = useForm<TBannerFormInput, unknown, TBannerFormSchema>({
    resolver: zodResolver(ZBannerFormSchema),
    defaultValues: {
      id: SITE_SETTINGS_BANNER_ID,
      enabled: banner?.enabled ?? false,
      data: {
        content: banner?.data?.content ?? '',
        bgColor: banner?.data?.bgColor ?? '#000000',
        textColor: banner?.data?.textColor ?? '#FFFFFF',
      },
    },
  });

  const enabled = form.watch('enabled');

  const { mutateAsync: updateSiteSetting, isPending: isUpdateSiteSettingLoading } =
    trpcReact.admin.updateSiteSetting.useMutation();

  const onBannerUpdate = async ({ id, enabled, data }: TBannerFormSchema) => {
    try {
      await updateSiteSetting({
        id,
        enabled,
        data,
      });

      toast({
        title: 'Banner Updated',
        description: 'Your banner has been updated successfully.',
        duration: 5000,
      });

      await router.refresh();
    } catch {
      toast({
        title: 'An unknown error occurred',
        variant: 'destructive',
        description: 'We encountered an unknown error while attempting to update the banner. Please try again later.',
      });
    }
  };

  return (
    <div>
      <h2 className="font-semibold">Site Banner</h2>
      <p className="mt-2 text-muted-foreground text-sm">
        The site banner is a message that is shown at the top of the site. It can be used to display important
        information to your users.
      </p>

      <Form {...form}>
        <form className="mt-4 flex flex-col rounded-md" onSubmit={form.handleSubmit(onBannerUpdate)}>
          <div className="mt-4 flex flex-col gap-4 md:flex-row">
            <FormField
              control={form.control}
              name="enabled"
              render={({ field }) => (
                <FormItem className="flex-1">
                  <FormLabel>Enabled</FormLabel>

                  <FormControl>
                    <div>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </div>
                  </FormControl>
                </FormItem>
              )}
            />

            <fieldset className="flex flex-col gap-4 md:flex-row" disabled={!enabled} aria-disabled={!enabled}>
              <FormField
                control={form.control}
                name="data.bgColor"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Background Color</FormLabel>

                    <FormControl>
                      <div>
                        <ColorPicker {...field} value={field.value ?? ''} nonce={nonce} />
                      </div>
                    </FormControl>

                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="data.textColor"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Text Color</FormLabel>

                    <FormControl>
                      <div>
                        <ColorPicker {...field} value={field.value ?? ''} nonce={nonce} />
                      </div>
                    </FormControl>

                    <FormMessage />
                  </FormItem>
                )}
              />
            </fieldset>
          </div>

          <fieldset disabled={!enabled} aria-disabled={!enabled}>
            <FormField
              control={form.control}
              name="data.content"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Content</FormLabel>

                  <FormControl>
                    <Textarea className="h-32 resize-none" {...field} />
                  </FormControl>

                  <FormDescription>The content to show in the banner, HTML is allowed</FormDescription>

                  <FormMessage />
                </FormItem>
              )}
            />
          </fieldset>

          <Button type="submit" loading={isUpdateSiteSettingLoading} className="mt-4 justify-end self-end">
            Update Banner
          </Button>
        </form>
      </Form>
    </div>
  );
};
