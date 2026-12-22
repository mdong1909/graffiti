import { zodResolver } from "@hookform/resolvers/zod";
import type { FieldValues, Resolver } from "react-hook-form";
import type { ZodType } from "zod";

/**
 * `zodResolver` types its resolver by the schema's input, while these forms type their values by the
 * schema's output (`z.infer`). Zod 4 and `@hookform/resolvers` v5 no longer treat the two as
 * assignable when a schema has defaults or preprocessors, so this narrows the resolver to the form type.
 */
export const zodFormResolver = <TValues extends FieldValues>(
  schema: ZodType,
): Resolver<TValues> => {
  // oxlint-disable-next-line quality/no-chained-type-assertions, typescript/no-unsafe-type-assertion -- The resolver validates with the same schema whose output is TValues.
  return zodResolver(schema as never) as unknown as Resolver<TValues>;
};
