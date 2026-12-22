import { getPublicProfileByUrl } from "@graffiti/lib/server-only/profile/get-public-profile-by-url";
import { defineHandler } from "void";
import type { InferProps } from "void";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const profileUrl = c.req.param("url");

  if (!profileUrl) {
    return c.redirect("/");
  }

  const publicProfile = await getPublicProfileByUrl({
    profileUrl,
  }).catch(() => null);

  if (!publicProfile || !publicProfile.profile.enabled) {
    return c.notFound();
  }

  return {
    publicProfile,
  };
});
