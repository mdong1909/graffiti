import { Input } from "@mantine/core";

export type FormErrorMessageProps = {
  className?: string;
  error: { message?: string } | undefined | unknown;
};

const isErrorWithMessage = (error: unknown): error is { message?: string } => {
  return typeof error === "object" && error !== null && "message" in error;
};

export const FormErrorMessage = ({ error, className }: FormErrorMessageProps) => {
  if (!isErrorWithMessage(error)) {
    return null;
  }

  return <Input.Error className={className}>{error.message}</Input.Error>;
};
