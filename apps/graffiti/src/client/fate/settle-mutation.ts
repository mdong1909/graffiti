import { AppError } from "@graffiti/shared/errors/app-error.ts";

import { unwrapMutation } from "./unwrap-mutation";

/** Waits for a write that shows its own failure: null once it's saved, or what to say when it didn't work. */
export const settleMutation = async (write: Parameters<typeof unwrapMutation>[0]) => {
  try {
    await unwrapMutation(write);

    return null;
  } catch (error) {
    return AppError.parseError(error).userMessage ?? "Couldn’t save it. Try again.";
  }
};
