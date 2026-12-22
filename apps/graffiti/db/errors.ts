const UNIQUE_VIOLATION = "23505";

const getPgCode = (error: unknown): string | null => {
  let current: unknown = error;

  while (typeof current === "object" && current !== null) {
    const code = (current as { code?: unknown }).code;

    if (typeof code === "string") {
      return code;
    }

    current = (current as { cause?: unknown }).cause;
  }

  return null;
};

export const isUniqueViolation = (error: unknown) => getPgCode(error) === UNIQUE_VIOLATION;
