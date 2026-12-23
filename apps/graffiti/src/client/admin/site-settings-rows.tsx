import { BANNER_MESSAGE_MAX, BANNER_TONES } from "@graffiti/shared/admin/banner/banner.ts";
import type { BannerTone } from "@graffiti/shared/admin/banner/banner.ts";
import type { TSiteSettingSchema } from "@graffiti/shared/site-settings/schema.ts";
import { DEFAULT_BANNER_TONE } from "@graffiti/shared/site-settings/schemas/banner.ts";
import type { TSiteSettingsBannerSchema } from "@graffiti/shared/site-settings/schemas/banner.ts";
import { parseBlocklistDomains } from "@graffiti/shared/site-settings/schemas/email-blocklist.ts";
import type { TSiteSettingsEmailBlocklistSchema } from "@graffiti/shared/site-settings/schemas/email-blocklist.ts";
import { SavedSettingsRow } from "@graffiti/ui/SavedSettingsRow";
import { Select, Textarea } from "@mantine/core";
import { useRouter } from "@void/react";
import { useEffect, useRef } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../fate/unwrap-mutation";
import { AdminResultView } from "./users-views";

type BannerRowsProps = {
  banner: TSiteSettingsBannerSchema;
  /** Who changed it and when. */
  changed: string | undefined;
};

/** The banner's message and tone. It shows while there's a message. */
export const BannerRows = ({ banner, changed }: BannerRowsProps) => {
  const saveBanner = useSaveBanner(banner);

  return (
    <>
      <SavedSettingsRow
        label="Message"
        description="One line across the top of every page, until it’s changed."
        value={banner.enabled ? banner.data.content : ""}
        format={(message) => message || "No banner"}
        standard=""
        changed={changed}
        renderControl={({ value, onChange }) => (
          <Textarea
            aria-label="Message"
            placeholder="What everyone should know"
            autosize
            minRows={2}
            value={value}
            onChange={(event) => onChange(event.currentTarget.value)}
          />
        )}
        onSave={async (value) => {
          const content = value.trim();

          if (content.length > BANNER_MESSAGE_MAX) {
            return `Keep the message under ${BANNER_MESSAGE_MAX} characters.`;
          }

          await saveBanner((current) => ({
            ...current,
            enabled: content !== "",
            data: {
              ...current.data,
              content,
            },
          }));
        }}
      />

      <SavedSettingsRow<BannerTone>
        label="Tone"
        value={banner.data.tone}
        format={(tone) => TONE_LABELS[tone]}
        standard={DEFAULT_BANNER_TONE}
        changed={changed}
        renderControl={({ value, onChange }) => (
          <Select
            aria-label="Tone"
            data={BANNER_TONES.map((tone) => ({
              value: tone,
              label: TONE_LABELS[tone],
            }))}
            value={value}
            allowDeselect={false}
            onChange={(next) => next && onChange(next)}
          />
        )}
        onSave={async (tone) =>
          await saveBanner((current) => ({
            ...current,
            data: {
              ...current.data,
              tone,
            },
          }))
        }
      />
    </>
  );
};

type BlocklistRowProps = {
  blocklist: TSiteSettingsEmailBlocklistSchema;
  /** Who changed it and when. */
  changed: string | undefined;
};

export const BlocklistRow = ({ blocklist, changed }: BlocklistRowProps) => {
  const saveSetting = useSaveSiteSetting();

  return (
    <SavedSettingsRow
      label="Blocked email domains"
      description="No one can make an account from these or their subdomains, even with an invitation. Known throwaway domains are always blocked."
      value={blocklist.enabled ? blocklist.data.domains.join(", ") : ""}
      format={(domains) => domains || "None added"}
      standard=""
      changed={changed}
      renderControl={({ value, onChange }) => (
        <Textarea
          aria-label="Blocked email domains"
          placeholder="bad.example, spam.example"
          autosize
          minRows={2}
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
        />
      )}
      onSave={async (value) => {
        const domains = parseBlocklistDomains(value);

        await saveSetting({
          ...blocklist,
          enabled: domains.length > 0,
          data: {
            domains,
          },
        });
      }}
    />
  );
};

/**
 * Both rows write the whole banner, so their saves take turns and each starts from what the one before it wrote.
 * Sent together, the last to finish would undo the other.
 */
const useSaveBanner = (banner: TSiteSettingsBannerSchema) => {
  const saveSetting = useSaveSiteSetting();
  const latest = useRef(banner);
  const lastSave = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    latest.current = banner;
  }, [banner]);

  return async (change: (current: TSiteSettingsBannerSchema) => TSiteSettingsBannerSchema) => {
    const save = lastSave.current.then(async () => {
      const next = change(latest.current);

      await saveSetting(next);
      latest.current = next;
    });

    // A failed save must not stop the ones after it.
    lastSave.current = save.catch(() => {});

    await save;
  };
};

/** Saves one site setting, then loads the page's settings again. */
const useSaveSiteSetting = () => {
  const fate = useFateClient();
  const router = useRouter();

  return async (input: TSiteSettingSchema) => {
    await unwrapMutation(
      fate.mutations.siteSetting.update({
        input,
        view: AdminResultView,
      }),
    );

    await router.refresh();
  };
};

const TONE_LABELS: Record<BannerTone, string> = {
  info: "Information",
  warning: "Warning",
  danger: "Urgent",
};
