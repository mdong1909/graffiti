import { watchBuild } from "@graffiti/client/version/watchBuild.ts";
import { UpdateNotice } from "@graffiti/ui/UpdateNotice";
import { useEffect, useState } from "react";
import { useFateClient, view } from "react-fate";

import type { AppVersion } from "../../server/fate/server";

import classes from "./update-prompt.module.css";

/**
 * Offers a refresh once a deploy has replaced the build this page came from. Void loads a stale tab afresh when it
 * next follows a link; this is for one that stays on its page.
 */
export const UpdatePrompt = () => {
  const fate = useFateClient();

  const [newBuild, setNewBuild] = useState<string | null>(null);
  const [dismissedBuild, setDismissedBuild] = useState<string | null>(null);

  useEffect(() => {
    const pageBuild = readPageBuild();

    if (!pageBuild) {
      return;
    }

    return watchBuild({
      page: document,
      fetchBuild: async () => await fetchBuild(fate),
      // Back to null when a rollback returns the server to this page's build.
      onBuild: (build) => setNewBuild(build === pageBuild ? null : build),
    });
  }, [fate]);

  if (newBuild === null || newBuild === dismissedBuild) {
    return null;
  }

  return (
    <div className={classes.prompt}>
      <UpdateNotice
        onRefresh={() => window.location.reload()}
        onDismiss={() => setDismissedBuild(newBuild)}
      />
    </div>
  );
};

const AppVersionView = view<AppVersion>()({
  id: true,
  build: true,
});

const fetchBuild = async (fate: ReturnType<typeof useFateClient>) => {
  const { appVersion } = await fate.request(
    {
      appVersion: {
        view: AppVersionView,
      },
    },
    {
      mode: "network-only",
    },
  );

  if (!appVersion) {
    return null;
  }

  const { data } = await fate.readView(AppVersionView, appVersion);

  return data.build;
};

/** Written by Void into every page of a build; `vp dev` leaves it out. */
const readPageBuild = () =>
  document.querySelector<HTMLMetaElement>('meta[name="void-pages-build"]')?.content;
