import { formatPath } from "@graffiti/shared/constants/app.ts";
import { auth } from "void/client";

/** Signs out and leaves for the sign-in page, since the page that's open would stay as it was. */
export const signOut = async () => {
  await auth.signOut();

  window.location.assign(formatPath("/signin"));
};
