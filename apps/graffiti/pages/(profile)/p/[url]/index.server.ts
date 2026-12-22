import { defineHandler } from "void";
import type { InferProps } from "void";

import { getPublicProfileByUrl } from "~/server/profile/get-public-profile-by-url";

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
