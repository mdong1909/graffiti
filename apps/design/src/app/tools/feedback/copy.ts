import { fbs } from "fbtee";

/**
 * Copy the Feedback tool shows in more than one file, written once so it reads, and is
 * translated, the same everywhere.
 */

/** The tool's name, which is also its pages' title. */
export const FEEDBACK = () =>
  fbs(
    "Feedback",
    "Name of the tool for sending and reading feedback about Graffiti, also its pages' title",
  );

/** Saving a change to feedback failed without the server saying why. */
export const FEEDBACK_SAVE_FAILED = () =>
  fbs(
    "Couldn’t save. Try again.",
    "Error when a change to feedback (its status, title, or merge) fails without a reason",
  );

/** Counting yourself in on someone else's feedback. */
export const SAME_FOR_ME = () =>
  fbs(
    "Same for me",
    "Button that adds you to the people who said the same about someone else's feedback",
  );

/** The team's action that retitles feedback: its menu item, and the dialog's button. */
export const RENAME = () =>
  fbs(
    "Rename",
    "Menu item on a feedback that asks the team for a new title, and the button in that dialog that saves it",
  );

/** The team's action that merges feedback into other feedback: its menu item, and the dialog's field. */
export const MERGE_INTO = () =>
  fbs(
    "Merge into",
    "Menu item on a feedback that asks which feedback to merge it into, and the label of that dialog's field",
  );

/** The app feedback came from, when it isn't Graffiti. */
export function sentFrom(app: string) {
  return fbs(
    ["Sent from ", fbs.param("app", app)],
    "The outside app a feedback was sent from, on its row's tip and its open page",
  );
}
