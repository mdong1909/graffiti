import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { Equipment } from "@graffiti/shared/equipment/equipment.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { TilesPage } from "@graffiti/shell/layouts/TilesPage.tsx";
import { EquipmentBrowser } from "@graffiti/ui/equipment/EquipmentBrowser";
import { VisuallyHidden } from "@mantine/core";
import type { ComponentProps } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import { useCurrentTeam } from "../../client/team/team-provider";
import { useLinkedId } from "../../client/url/use-linked-id";
import { formatFilePath } from "../files/paths";
import { OPEN_EQUIPMENT_PARAM } from "./paths";
import { EquipmentView } from "./views";

type BrowserProps = ComponentProps<typeof EquipmentBrowser>;

type EquipmentPageProps = {
  equipment: ReadonlyArray<Equipment>;
  /** Every file there is to link. */
  files: BrowserProps["files"];
  /** Today in the estate, as `YYYY-MM-DD`. */
  today: string;
  /** A new tile was saved. Settles once it's in the list. */
  onAdded: () => Promise<void>;
};

export const EquipmentPage = ({ equipment, files, today, onAdded }: EquipmentPageProps) => {
  const canUpdate = hasPermission(useCurrentTeam().access, "equipment.update");
  const [openId, setOpenId] = useLinkedId(OPEN_EQUIPMENT_PARAM);
  const actions = useEquipmentActions(async (id) => {
    await onAdded();
    setOpenId(id);
  });

  return (
    <TilesPage>
      <VisuallyHidden component="h1">Equipment</VisuallyHidden>
      <EquipmentBrowser
        equipment={equipment}
        files={files}
        today={today}
        openId={openId}
        onOpenChange={setOpenId}
        getFileHref={formatFilePath}
        actions={canUpdate ? actions : undefined}
      />
    </TilesPage>
  );
};

const useEquipmentActions = (
  onCreated: (id: string) => Promise<void>,
): NonNullable<BrowserProps["actions"]> => {
  const { equipment } = useFateClient().mutations;
  const view = EquipmentView;

  return {
    create: async (input) =>
      await save(async () => {
        const { id } = await unwrapMutation(equipment.create({ input, view }));

        await onCreated(`${id}`);
      }),
    update: async (input) =>
      await save(async () => await unwrapMutation(equipment.update({ input, view }))),
    addItems: async (input) =>
      await save(async () => await unwrapMutation(equipment.addItems({ input, view }))),
    updateItem: async (input) =>
      await save(async () => await unwrapMutation(equipment.updateItem({ input, view }))),
    replaceUnit: async (input) =>
      await save(async () => await unwrapMutation(equipment.replaceUnit({ input, view }))),
    setRetired: async (input) =>
      await save(async () => await unwrapMutation(equipment.setRetired({ input, view }))),
    linkFile: async (input) =>
      await save(async () => await unwrapMutation(equipment.linkFile({ input, view }))),
    unlinkFile: async (input) =>
      await save(async () => await unwrapMutation(equipment.unlinkFile({ input, view }))),
  };
};

const save = async (run: () => Promise<object | void>) => {
  try {
    await run();
  } catch (error) {
    return AppError.parseError(error).userMessage ?? "Couldn’t save it. Try again.";
  }
};
