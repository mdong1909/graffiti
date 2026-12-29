import { ControlNote } from "../ControlNote.tsx";

type SharedNoteProps = {
  /** The vendors whose people see the issue. */
  names: ReadonlyArray<string>;
  /** For a reader from one of them, whom it tells when no other vendor sees it. */
  isForVendor?: boolean;
};

/** Says who else reads what is written or added here: "Example Consultants can see this". Nothing without anyone. */
export const SharedNote = ({ names, isForVendor = false }: SharedNoteProps) =>
  names.length > 0 && (
    <ControlNote tone="info" size="xs">
      {isForVendor && names.length === 1
        ? `Only the estate and ${names[0]} can see this`
        : `${LIST.format(names)} can see this`}
    </ControlNote>
  );

const LIST = new Intl.ListFormat("en-US");
