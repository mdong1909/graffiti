import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { Vendor, VendorProject } from "@graffiti/shared/vendors/vendor.ts";
import { useState } from "react";

import { useCurrentTeam } from "../../client/team/team-provider";
import { useSearchParams } from "../../client/url/use-search-params";
import { MergeVendorsDialog } from "./merge-vendors-dialog";
import { OPEN_VENDOR_PARAM } from "./paths";
import { useVendorActions } from "./use-vendor-actions";
import { VendorForm } from "./vendor-form";
import { VendorList } from "./vendor-list";
import { VendorPage } from "./vendor-page";

type VendorsPageProps = {
  /** From A to Z, archived ones too. */
  vendors: ReadonlyArray<Vendor>;
  /** The estate's own list. */
  categories: ReadonlyArray<{ id: string; name: string }>;
  /** The ones the viewer may see, with the vendors on each now. */
  projects: ReadonlyArray<VendorProject & { vendorIds: ReadonlyArray<string> }>;
  /** The vendors that can go on a project. */
  contractorVendorIds: ReadonlyArray<string>;
  onChanged: () => Promise<void>;
};

type Task = { kind: "add" } | { kind: "edit" } | { kind: "merge"; withId: string | null };

/** Every vendor, or the one the address names, with the forms that change them. */
export const VendorsPage = ({
  vendors,
  categories,
  projects,
  contractorVendorIds,
  onChanged,
}: VendorsPageProps) => {
  const { access } = useCurrentTeam();
  const canUpdate = hasPermission(access, "vendors.update");
  const canChangeProjects = hasPermission(access, "issues.update");
  const canMerge = hasPermission(access, "vendors.merge");
  const [searchParams, setSearchParams] = useSearchParams();
  const [task, setTask] = useState<Task | null>(null);
  const openId = searchParams.get(OPEN_VENDOR_PARAM);
  const open = vendors.find(({ id }) => id === openId);

  const on = projects.filter(({ vendorIds }) => open && vendorIds.includes(open.id));
  const projectChoices = projects.filter((project) => !project.isClosed && !on.includes(project));
  const hasContractors = open !== undefined && contractorVendorIds.includes(open.id);

  const actions = useVendorActions({
    onChanged,
    onOpen: (id) => void setSearchParams(id === null ? {} : { [OPEN_VENDOR_PARAM]: id }),
  });

  const close = () => setTask(null);

  return (
    <>
      {open ? (
        <VendorPage
          key={open.id}
          vendor={open}
          vendors={vendors}
          projects={on}
          projectChoices={projectChoices}
          hasContractors={hasContractors}
          canChangeProjects={canChangeProjects}
          actions={canUpdate ? actions : undefined}
          onEdit={() => setTask({ kind: "edit" })}
          onMerge={canMerge ? (withId) => setTask({ kind: "merge", withId }) : undefined}
        />
      ) : (
        <VendorList
          vendors={vendors}
          isMissing={openId !== null}
          onAdd={canUpdate ? () => setTask({ kind: "add" }) : undefined}
        />
      )}
      {canUpdate && (task?.kind === "add" || (task?.kind === "edit" && open)) && (
        <VendorForm
          vendor={task.kind === "edit" ? open : undefined}
          categories={categories}
          actions={actions}
          projects={
            canChangeProjects
              ? { onCount: on.length, choices: projectChoices, canAdd: hasContractors }
              : undefined
          }
          merge={
            canMerge
              ? {
                  hasOthers: vendors.length > 1,
                  onOpen: () => setTask({ kind: "merge", withId: null }),
                }
              : undefined
          }
          onClose={close}
        />
      )}
      {canMerge && open && task?.kind === "merge" && (
        <MergeVendorsDialog
          vendor={open}
          vendors={vendors}
          withId={task.withId}
          onMerge={actions.merge}
          onClose={close}
        />
      )}
    </>
  );
};
