import { ControlNote } from "../ControlNote.tsx";

type SharedNoteProps = {
  /** The vendors whose people see the issue. */
  names: ReadonlyArray<string>;
};

/** Says who else reads what is written or added here: "Example Consultants can see this". Nothing without anyone. */
export const SharedNote = ({ names }: SharedNoteProps) =>
  names.length > 0 && (
    <ControlNote tone="info" size="xs">{`${LIST.format(names)} can see this`}</ControlNote>
  );

const LIST = new Intl.ListFormat("en-US");
