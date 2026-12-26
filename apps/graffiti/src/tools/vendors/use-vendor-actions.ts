import { AppError } from "@graffiti/shared/errors/app-error.ts";
import type {
  CreateVendorInput,
  MergeVendorsInput,
  SetVendorArchivedInput,
  UpdateVendorInput,
} from "@graffiti/shared/vendors/inputs.ts";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import { VendorsPageView, VendorView } from "./views";

/** What people do to vendors. Each resolves to why it didn't work, or nothing when it did. */
export const useVendorActions = ({
  onChanged,
  onOpen,
}: {
  /** The list has one more or one less. Settles once it's read again. */
  onChanged: () => Promise<void>;
  onOpen: (id: string | null) => void;
}) => {
  const { vendor } = useFateClient().mutations;

  return {
    create: async (input: CreateVendorInput) =>
      await save(async () => {
        const { id } = await unwrapMutation(vendor.create({ input, view: VendorView }));

        await onChanged();
        onOpen(`${id}`);
      }),
    update: async (input: UpdateVendorInput) =>
      await save(async () => {
        await unwrapMutation(vendor.update({ input, view: VendorView }));
      }),
    setArchived: async (input: SetVendorArchivedInput) =>
      await save(async () => {
        await unwrapMutation(vendor.setArchived({ input, view: VendorView }));
      }),
    remove: async (id: string) =>
      await save(async () => {
        await unwrapMutation(
          vendor.delete({
            input: {
              id,
            },
            view: VendorsPageView,
          }),
        );
        onOpen(null);
        await onChanged();
      }),
    merge: async (input: MergeVendorsInput) =>
      await save(async () => {
        await unwrapMutation(vendor.merge({ input, view: VendorsPageView }));
        onOpen(input.id);
        await onChanged();
      }),
  };
};

export type VendorActions = ReturnType<typeof useVendorActions>;

const save = async (run: () => Promise<void>) => {
  try {
    await run();
  } catch (error) {
    return AppError.parseError(error).userMessage ?? "Couldn’t save it. Try again.";
  }
};
