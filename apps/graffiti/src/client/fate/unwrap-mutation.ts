type MutationOutcome<Result> =
  | {
      error: undefined;
      result: Result;
    }
  | {
      error: Error;
      result: undefined;
    };

/**
 * A fate mutation's result, throwing its error. fate answers an expected refusal (a 400 or a 404, such as an
 * `AppError` the library threw) in `error` and throws the others (401, 403, 5xx, network); this throws both, so
 * one `catch` with `AppError.parseError` handles every failure, as with tRPC.
 */
export const unwrapMutation = async <Result>(
  outcome: Promise<MutationOutcome<Result>>,
): Promise<Result> => {
  const { error, result } = await outcome;

  if (error) {
    throw error;
  }

  return result;
};
