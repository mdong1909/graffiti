import {
  SITE_SETTINGS_BANNER_ID,
  ZSiteSettingsBannerSchema,
} from "@graffiti/lib/server-only/site-settings/schemas/banner";
import type { TSiteSettingsBannerSchema } from "@graffiti/lib/server-only/site-settings/schemas/banner";
import { Button } from "@graffiti/ui/primitives/button";
import { ColorPicker } from "@graffiti/ui/primitives/color-picker";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { FormRow } from "@graffiti/ui/primitives/form-row";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Section } from "@graffiti/ui/primitives/section";
import { Switch } from "@graffiti/ui/primitives/switch";
import { Textarea } from "@graffiti/ui/primitives/textarea";
import { useFlash } from "@graffiti/ui/primitives/use-flash";
import { zodResolver } from "@hookform/resolvers/zod";
import { Group } from "@mantine/core";
import { CheckIcon } from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";

import { useUpdateSiteSetting } from "~/client/admin/use-update-site-setting";
import { useCspNonce } from "~/utils/nonce";

import classes from "./admin-section.module.css";

const ZBannerFormSchema = ZSiteSettingsBannerSchema;

type TBannerFormInput = z.input<typeof ZBannerFormSchema>;
type TBannerFormSchema = z.output<typeof ZBannerFormSchema>;

type AdminSiteBannerSectionProps = {
  banner: TSiteSettingsBannerSchema | undefined;
};

export const AdminSiteBannerSection = ({ banner }: AdminSiteBannerSectionProps) => {
  const nonce = useCspNonce();

  const router = useRouter();
  const updated = useFlash();

  const [updateError, setUpdateError] = useState<string | null>(null);

  const form = useForm<TBannerFormInput, unknown, TBannerFormSchema>({
    resolver: zodResolver(ZBannerFormSchema),
    defaultValues: {
      id: SITE_SETTINGS_BANNER_ID,
      enabled: banner?.enabled ?? false,
      data: {
        content: banner?.data?.content ?? "",
        bgColor: banner?.data?.bgColor ?? "#000000",
        textColor: banner?.data?.textColor ?? "#FFFFFF",
      },
    },
  });

  const enabled = useWatch({
    control: form.control,
    name: "enabled",
  });

  const { updateSiteSetting, isPending: isUpdateSiteSettingLoading } = useUpdateSiteSetting();

  const onBannerUpdate = async ({ id, enabled, data }: TBannerFormSchema) => {
    setUpdateError(null);

    try {
      await updateSiteSetting({
        id,
        enabled,
        data,
      });

      updated.flash();

      await router.refresh();
    } catch {
      setUpdateError(
        "We encountered an unknown error while attempting to update the banner. Please try again later.",
      );
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onBannerUpdate)} className={classes.form}>
        <Section
          title="Site banner"
          description="The site banner is a message that is shown at the top of the site. It can be used to display important information to your users."
          card
        >
          <FormField
            control={form.control}
            name="enabled"
            render={({ field }) => (
              <FormRow label="Enabled" description="Show the banner at the top of every page.">
                {({ labelId, descriptionId }) => (
                  <Switch
                    aria-labelledby={labelId}
                    aria-describedby={descriptionId}
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                )}
              </FormRow>
            )}
          />
        </Section>

        <Section title="Banner content">
          <fieldset className={classes.fields} disabled={!enabled} aria-disabled={!enabled}>
            <div className={classes.bannerColors}>
              <FormField
                control={form.control}
                name="data.bgColor"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Background Color</FormLabel>

                    <FormControl>
                      <div>
                        <ColorPicker {...field} value={field.value ?? ""} nonce={nonce} />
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
                        <ColorPicker {...field} value={field.value ?? ""} nonce={nonce} />
                      </div>
                    </FormControl>

                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="data.content"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Content</FormLabel>

                  <FormControl>
                    <Textarea className={classes.textarea} {...field} />
                  </FormControl>

                  <FormDescription>
                    The content to show in the banner, HTML is allowed
                  </FormDescription>

                  <FormMessage />
                </FormItem>
              )}
            />
          </fieldset>

          <Group gap="sm" justify="flex-end" wrap="nowrap" className={classes.submit}>
            <ControlNote>{updateError}</ControlNote>

            <Button type="submit" loading={isUpdateSiteSettingLoading}>
              {updated.isOn ? (
                <Group component="span" gap={6} wrap="nowrap">
                  <CheckIcon size={16} />
                  Banner updated
                </Group>
              ) : (
                "Update Banner"
              )}
            </Button>
          </Group>
        </Section>
      </form>
    </Form>
  );
};
