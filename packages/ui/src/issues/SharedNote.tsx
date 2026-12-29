import { ControlNote } from "../ControlNote.tsx";
import { VendorNames } from "../vendors/VendorNames.tsx";

type SharedNoteProps = {
  /** The vendors whose people see the issue. */
  names: ReadonlyArray<string>;
  /** For a reader from one of them, whom it tells when no other vendor sees it. */
  isForVendor?: boolean;
};

/** Says who else reads what is written or added here: "Example Consultants can see this", "4 vendors can see this". Nothing without anyone. */
export const SharedNote = ({ names, isForVendor = false }: SharedNoteProps) =>
  names.length > 0 && (
    <ControlNote tone="info" size="xs">
      {isForVendor && names.length === 1 && "Only the estate and "}
      <VendorNames vendors={names.map((name) => ({ id: name, name }))} /> can see this
    </ControlNote>
  );
