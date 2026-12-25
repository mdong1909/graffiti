import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { checkMap } from "@graffiti/shared/estate-map/map-file.ts";

/** The map that was checked, or an error that says the first thing wrong with it. */
export const readOrRefuse = ({ estate, problems }: ReturnType<typeof checkMap>) => {
  if (!estate) {
    const message = problems[0] ?? "This map can’t be used";

    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message,
      userMessage: `${message}.`,
    });
  }

  return estate;
};
