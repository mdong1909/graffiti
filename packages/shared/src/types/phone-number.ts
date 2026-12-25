import { z } from "zod";

import { formatPhone, getPhoneError, readPhone } from "../phone.ts";

/** A whole number as `formatPhone` writes it, which is only the country code until one is typed. */
export const ZPhoneNumberSchema = z
  .string()
  .max(20)
  .superRefine((value, ctx) => {
    const message = getProblem(value);

    if (message) {
      ctx.addIssue({
        code: "custom",
        message,
      });
    }
  });

const getProblem = (value: string) => {
  const phone = readPhone(value);

  if (phone.number === "") {
    return "Please enter a phone number.";
  }

  if (formatPhone(phone) !== value) {
    return "Please enter a valid phone number.";
  }

  return getPhoneError(phone);
};
