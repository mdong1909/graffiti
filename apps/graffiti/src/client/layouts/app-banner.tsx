import type { TSiteSettingsBannerSchema } from "@graffiti/shared/site-settings/schemas/banner.ts";
import { Notice } from "@graffiti/ui/Notice";

export type AppBannerProps = {
  banner: TSiteSettingsBannerSchema;
};

export const AppBanner = ({ banner }: AppBannerProps) => {
  if (!banner.enabled || !banner.data.content) {
    return null;
  }

  return (
    <Notice banner tone={banner.data.tone} data-testid="site-banner">
      {banner.data.content}
    </Notice>
  );
};
