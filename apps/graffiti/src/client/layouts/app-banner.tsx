import type { TSiteSettingsBannerSchema } from "@graffiti/shared/site-settings/schemas/banner.ts";

import classes from "./app-banner.module.css";

export type AppBannerProps = {
  banner: TSiteSettingsBannerSchema;
};

export const AppBanner = ({ banner }: AppBannerProps) => {
  if (!banner.enabled) {
    return null;
  }

  return (
    <div className={classes.banner} style={{ background: banner.data.bgColor }}>
      <div className={classes.content} style={{ color: banner.data.textColor }}>
        <span dangerouslySetInnerHTML={{ __html: banner.data.content }} />
      </div>
    </div>
  );
};
