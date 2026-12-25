import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import type {
  AddItemsInput,
  CreateEquipmentInput,
  LinkFileInput,
  ReplaceUnitInput,
  SetRetiredInput,
  UnlinkFileInput,
  UpdateEquipmentInput,
  UpdateItemInput,
} from "@graffiti/shared/equipment/inputs.ts";

/** What a form says when a save failed and gave no reason. */
export const SAVE_FAILURE = "Couldn’t save it. Try again.";

type Save<Input> = (input: Input) => Promise<PendingActionOutcome>;

/** Each saves a change, and resolves to why it didn't work, or to nothing once the equipment shows it. */
export type EquipmentActions = {
  create: Save<CreateEquipmentInput>;
  update: Save<UpdateEquipmentInput>;
  addItems: Save<AddItemsInput>;
  updateItem: Save<UpdateItemInput>;
  replaceUnit: Save<ReplaceUnitInput>;
  setRetired: Save<SetRetiredInput>;
  linkFile: Save<LinkFileInput>;
  unlinkFile: Save<UnlinkFileInput>;
};
