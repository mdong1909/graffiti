import { useShortcut } from "@graffiti/ui/shortcuts";
import type { Shortcut } from "@graffiti/ui/shortcuts";
import { useRouter } from "@void/react";

import { useSession } from "~/client/auth/session";
import { toHref } from "~/client/url/href";
import { getVisibleTools } from "~/tools/registry";

import { APP_PLACES } from "./app-places";

/** The keys that open a tool or the settings from any signed-in page, whether or not the sidebar is on screen. */
export const AppShortcuts = () => {
  const { team } = useSession();

  return [...getVisibleTools(team?.access ?? null), ...APP_PLACES].map(
    ({ href, shortcut }) => shortcut && <GoTo key={href} shortcut={shortcut} href={href} />,
  );
};

const GoTo = ({ shortcut, href }: { shortcut: Shortcut; href: string }) => {
  const router = useRouter();

  useShortcut(shortcut, () => void router.visit(toHref(href)));

  return null;
};
