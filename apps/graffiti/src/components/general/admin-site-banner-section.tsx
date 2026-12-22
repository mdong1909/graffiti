import {
  SITE_SETTINGS_BANNER_ID,
  ZSiteSettingsBannerSchema,
} from '@graffiti/lib/server-only/site-settings/schemas/banner';
import type { TSiteSettingsBannerSchema } from '@graffiti/lib/server-only/site-settings/schemas/banner';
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
import { Stack, Text, Title } from '@mantine/core';
import { useRouter } from '@void/react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';

import { useCspNonce } from '~/utils/nonce';

import { useUpdateSiteSetting } from '~/client/admin/use-update-site-setting';

import classes from './admin-section.module.css';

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

  const { updateSiteSetting, isPending: isUpdateSiteSettingLoading } = useUpdateSiteSetting();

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
      <Title order={2} size="h5">
        Site Banner
      </Title>
      <Text mt="xs" size="sm" c="dimmed">
        The site banner is a message that is shown at the top of the site. It can be used to display important
        information to your users.
      </Text>

      <Form {...form}>
        <Stack component="form" gap={0} mt="md" onSubmit={form.handleSubmit(onBannerUpdate)}>
          <div className={classes.bannerRow}>
            <FormField
              control={form.control}
              name="enabled"
              render={({ field }) => (
                <FormItem className={classes.grow}>
                  <FormLabel>Enabled</FormLabel>

                  <FormControl>
                    <div>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </div>
                  </FormControl>
                </FormItem>
              )}
            />

            <fieldset className={classes.bannerColors} disabled={!enabled} aria-disabled={!enabled}>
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
                    <Textarea className={classes.textarea} {...field} />
                  </FormControl>

                  <FormDescription>The content to show in the banner, HTML is allowed</FormDescription>

                  <FormMessage />
                </FormItem>
              )}
            />
          </fieldset>

          <Button type="submit" loading={isUpdateSiteSettingLoading} className={classes.submit}>
            Update Banner
          </Button>
        </Stack>
      </Form>
    </div>
  );
};
