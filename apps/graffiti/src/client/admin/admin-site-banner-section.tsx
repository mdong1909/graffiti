import { useFlash } from "@graffiti/client/hooks/use-flash.ts";
import {
  SITE_SETTINGS_BANNER_ID,
  ZSiteSettingsBannerSchema,
} from "@graffiti/shared/site-settings/schemas/banner.ts";
import type { TSiteSettingsBannerSchema } from "@graffiti/shared/site-settings/schemas/banner.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { FormRow } from "@graffiti/ui/FormRow";
import { Section } from "@graffiti/ui/Section";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Group, Switch, Textarea } from "@mantine/core";
import { CheckIcon } from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import type { z } from "zod";

import { useUpdateSiteSetting } from "~/client/admin/use-update-site-setting";
import { ColorField } from "~/client/ui/color-field";

import classes from "./admin-section.module.css";

const ZBannerFormSchema = ZSiteSettingsBannerSchema;

type TBannerFormInput = z.input<typeof ZBannerFormSchema>;
type TBannerFormSchema = z.output<typeof ZBannerFormSchema>;

type AdminSiteBannerSectionProps = {
  banner: TSiteSettingsBannerSchema | undefined;
};

export const AdminSiteBannerSection = ({ banner }: AdminSiteBannerSectionProps) => {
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
    <form onSubmit={form.handleSubmit(onBannerUpdate)} className={classes.form}>
      <Section
        title="Site banner"
        description="The site banner is a message that is shown at the top of the site. It can be used to display important information to your users."
        card
      >
        <Controller
          control={form.control}
          name="enabled"
          render={({ field }) => (
            <FormRow label="Enabled" description="Show the banner at the top of every page.">
              {({ labelId, descriptionId }) => (
                <Switch
                  aria-labelledby={labelId}
                  aria-describedby={descriptionId}
                  checked={field.value}
                  onChange={(event) => field.onChange(event.currentTarget.checked)}
                />
              )}
            </FormRow>
          )}
        />
      </Section>

      <Section title="Banner content">
        <fieldset className={classes.fields} disabled={!enabled} aria-disabled={!enabled}>
          <div className={classes.bannerColors}>
            <Controller
              control={form.control}
              name="data.bgColor"
              render={({ field, fieldState }) => (
                <ColorField
                  label="Background Color"
                  error={fieldState.error?.message}
                  {...field}
                  value={field.value ?? ""}
                />
              )}
            />

            <Controller
              control={form.control}
              name="data.textColor"
              render={({ field, fieldState }) => (
                <ColorField
                  label="Text Color"
                  error={fieldState.error?.message}
                  {...field}
                  value={field.value ?? ""}
                />
              )}
            />
          </div>

          <Controller
            control={form.control}
            name="data.content"
            render={({ field, fieldState }) => (
              <Textarea
                label="Content"
                description="The content to show in the banner, HTML is allowed"
                error={fieldState.error?.message}
                classNames={{ input: classes.textarea }}
                {...field}
              />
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
  );
};
