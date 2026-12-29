import { permalinkHref } from "@graffiti/shared/permalinks.ts";
import type { VendorProject } from "@graffiti/shared/vendors/vendor.ts";
import { Anchor } from "@mantine/core";
import { FolderIcon } from "@phosphor-icons/react";

import { PageFact } from "../PageFact.tsx";
import { VENDOR_PROJECTS_ANCHOR } from "./anchors.ts";

/** The project a vendor is on, or how many, among its page's facts. Links to them further down. */
export const VendorProjectsFact = ({ projects }: { projects: ReadonlyArray<VendorProject> }) => (
  <PageFact icon={FolderIcon}>
    <Anchor href={permalinkHref(VENDOR_PROJECTS_ANCHOR)} inherit>
      {projects.length === 1 ? projects[0].name : `${projects.length} projects`}
    </Anchor>
  </PageFact>
);
