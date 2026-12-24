import { render } from "@graffiti/email/render";

import type { EmailSample } from "./samples.server";
import { ASSETS } from "./samples.server";

// The app's own copies, which are what a sent email loads.
const IMAGES = import.meta.glob<string>("../../../graffiti/public/static/*.png", {
  eager: true,
  query: "?inline",
  import: "default",
});

const IMAGES_BY_NAME = new Map(
  Object.entries(IMAGES).map(([path, data]) => [path.split("/").at(-1), data]),
);

/** The HTML and plain text the app would send, with the images inlined so it shows without the app. */
export const renderEmail = async ({ react }: EmailSample) => {
  const [html, text] = await Promise.all([render(react), render(react, { plainText: true })]);

  return {
    html: html.replaceAll(
      new RegExp(`${ASSETS}/static/([\\w-]+\\.png)`, "g"),
      (url, name: string) => IMAGES_BY_NAME.get(name) ?? url,
    ),
    text,
  };
};
