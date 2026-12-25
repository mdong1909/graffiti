import type { ScreenshotDevice, ScreenshotScheme } from "@graffiti/ui/ScreenshotTile";

type GravityScreen = {
  /** What its pictures are named after in `public/gravity`. */
  slug: string;
  title: string;
};

type GravityArea = {
  title: string;
  screens: ReadonlyArray<GravityScreen>;
};

/** The gravity screens with pictures here, by what they're for. */
export const GRAVITY_AREAS: ReadonlyArray<GravityArea> = [
  {
    title: "Home and updates",
    screens: [
      { slug: "home", title: "Home" },
      { slug: "inbox", title: "Inbox" },
      { slug: "feed", title: "Feed" },
      { slug: "news", title: "News" },
    ],
  },
  {
    title: "People",
    screens: [
      { slug: "people", title: "People" },
      { slug: "profile", title: "Profile" },
      { slug: "teams", title: "Teams" },
      { slug: "team", title: "Team" },
      { slug: "chat", title: "Chat" },
    ],
  },
  {
    title: "Work",
    screens: [
      { slug: "tickets", title: "Tickets" },
      { slug: "code", title: "Code" },
      { slug: "merge-request", title: "Merge request" },
      { slug: "changes", title: "Changes" },
    ],
  },
  {
    title: "Services",
    screens: [
      { slug: "services", title: "Services" },
      { slug: "service", title: "Service" },
      { slug: "alerts", title: "Alerts" },
    ],
  },
  {
    title: "Reference",
    screens: [
      { slug: "wiki", title: "Wiki" },
      { slug: "wiki-page", title: "Wiki page" },
      { slug: "help", title: "Help" },
    ],
  },
  {
    title: "Feedback and integrations",
    screens: [
      { slug: "feedback", title: "Feedback" },
      { slug: "feedback-report", title: "Feedback report" },
      { slug: "integrations", title: "Integrations" },
    ],
  },
];

/** Every screen in the order the page shows them, which the viewer steps through. */
export const GRAVITY_SCREENS = GRAVITY_AREAS.flatMap(({ screens }) => screens);

export const GRAVITY_DEVICES: ReadonlyArray<{ device: ScreenshotDevice; width: number }> = [
  { device: "desktop", width: 1440 },
  { device: "phone", width: 390 },
];

export const GRAVITY_SCHEMES: ReadonlyArray<ScreenshotScheme> = ["light", "dark"];

export const getGravityShotSrc = (
  slug: string,
  device: ScreenshotDevice,
  scheme: ScreenshotScheme,
) => `/gravity/${slug}-${device}-${scheme}.webp`;
