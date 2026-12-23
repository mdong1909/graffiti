import { bannerEditProblem, bannerLastsMs } from "@graffiti/shared/admin/banner/banner.ts";
import type { SiteBannerRules } from "@graffiti/shared/admin/banner/banner.ts";
import { ClockTime } from "@graffiti/ui/ClockTime";
import { SHARED_CONCEPTS } from "@graffiti/ui/concepts";
import { Paper, Stack, Text } from "@mantine/core";

import type { CustomEditor, JsonValue } from "../types.ts";
import { BannerEditor } from "./BannerEditor.tsx";
import { SiteBanner } from "./SiteBanner.tsx";

/**
 * The site banner setting's editor, which `SettingsPanel` uses for `site.banner`: `BannerEditor`
 * to change it, the banner as pages show it for its value, and its end deciding how long the
 * change lasts, so it has no Lasts menu.
 */
export function siteBannerEditor(rules: SiteBannerRules): CustomEditor {
  const read = (value: JsonValue) => rules.settingSchema.safeParse(value).data ?? null;

  // The banner as pages show it, with its window in the reader's zone (the tip names it), or that
  // there's none.
  function BannerValue({ value }: { value: JsonValue }) {
    const banner = read(value);
    if (!banner) {
      return (
        <Text span fz="md" fw={600}>
          No banner
        </Text>
      );
    }
    return (
      <Stack gap={6}>
        <Paper withBorder radius="md" style={{ overflow: "hidden" }}>
          <SiteBanner rules={rules} banner={banner} />
        </Paper>
        {(!banner.dismissible || banner.menuBar) && (
          <Text size="xs" c="dimmed" fw={400}>
            {banner.dismissible
              ? "Shows in the menu bar."
              : "Persistent: can’t be dismissed, and shows in the menu bar."}
          </Text>
        )}
        {(banner.startsAt || banner.endsAt) && (
          <Text size="xs" c="dimmed" fw={400}>
            {banner.startsAt && (
              <>
                Starts{" "}
                <ClockTime at={Date.parse(banner.startsAt)} verb="Starts" sentence focusable />
                {banner.endsAt ? ". " : null}
              </>
            )}
            {banner.endsAt && (
              <>
                Ends <ClockTime at={Date.parse(banner.endsAt)} verb="Ends" sentence focusable />
              </>
            )}
          </Text>
        )}
      </Stack>
    );
  }

  function Editor(props: { text: string; onChange: (text: string) => void; error: string | null }) {
    return <BannerEditor rules={rules} {...props} />;
  }

  return {
    Editor,
    icon: SHARED_CONCEPTS.announcement.icon,
    Value: BannerValue,
    problem: (value, now) => bannerEditProblem(read(value), now),
    lastsMs: (value, now) => bannerLastsMs(read(value), now),
  };
}
