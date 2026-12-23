import { view } from "react-fate";

import type { Viewer } from "../../records.ts";

/** The viewer's recent picks in the emoji picker, newest first. */
export const PickerRecentView = view<Viewer>()({
  id: true,
  pickerRecent: true,
});
