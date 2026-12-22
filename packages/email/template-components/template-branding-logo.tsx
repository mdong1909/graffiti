import { Img } from "../components";
import { getEmailAssetUrl } from "../utils/asset-url";

export type TemplateBrandingLogoProps = {
  assetBaseUrl: string;
  className?: string;
};

export const TemplateBrandingLogo = ({
  assetBaseUrl,
  className = "mb-4 h-6",
}: TemplateBrandingLogoProps) => {
  return (
    <Img
      src={getEmailAssetUrl(assetBaseUrl, "static/logo.png")}
      alt="Graffiti Logo"
      className={className}
    />
  );
};
