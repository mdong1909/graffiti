import { extractRequestMetadata } from "../extract-request-metadata.ts";
/* oxlint-disable quality/no-unsafe-dictionary-type -- Log fields are free-form by design and are only serialised. */
import type { BaseApiLog } from "../types/api-logs.ts";

type LogLevel = "debug" | "info" | "warn" | "error";

export type LogFields = Record<string, unknown>;

export type LogSink = (level: LogLevel, message: string, fields: LogFields) => void;

type LogMethod = {
  (fields: LogFields, message?: string): void;
  (message: string, ...args: Array<unknown>): void;
  (error: unknown): void;
  (...args: Array<unknown>): void;
};

export type Logger = {
  debug: LogMethod;
  info: LogMethod;
  warn: LogMethod;
  error: LogMethod;
  child: (bindings: LogFields) => Logger;
};

const DEFAULT_MESSAGE = "log";

const serializeError = (error: Error): LogFields => {
  return {
    name: error.name,
    message: error.message,
    stack: error.stack,
  };
};

const serializeFields = (fields: object): LogFields => {
  const serialized: LogFields = {};

  for (const [key, value] of Object.entries(fields)) {
    serialized[key] = value instanceof Error ? serializeError(value) : value;
  }

  return serialized;
};

/**
 * Normalises the logger call shapes the codebase uses (`(fields, message)`, `(message)`,
 * `(error)`) into the `(message, fields)` shape that `void/log` takes.
 */
export const toSinkArguments = (
  args: Array<unknown>,
  bindings: LogFields = {},
): { message: string; fields: LogFields } => {
  const [first, second, ...rest] = args;

  if (typeof first === "string") {
    const extra = args.slice(1);

    return {
      message: first,
      fields: extra.length > 0 ? { ...bindings, args: extra } : { ...bindings },
    };
  }

  if (first instanceof Error) {
    return {
      message: typeof second === "string" ? second : first.message || DEFAULT_MESSAGE,
      fields: { ...bindings, err: serializeError(first) },
    };
  }

  if (typeof first === "object" && first !== null) {
    const fields = { ...bindings, ...serializeFields(first) };

    return {
      message: typeof second === "string" ? second : DEFAULT_MESSAGE,
      fields: rest.length > 0 ? { ...fields, args: rest } : fields,
    };
  }

  return {
    message: DEFAULT_MESSAGE,
    fields: args.length > 0 ? { ...bindings, args } : { ...bindings },
  };
};

const consoleSink: LogSink = (level, message, fields) => {
  const line = JSON.stringify({ level, message, ...fields });

  if (level === "error") {
    // oxlint-disable-next-line no-console -- Fallback sink for Node scripts and tests, before the app installs void/log.
    console.error(line);
    return;
  }

  if (level === "warn") {
    // oxlint-disable-next-line no-console -- Fallback sink.
    console.warn(line);
    return;
  }

  // oxlint-disable-next-line no-console -- Fallback sink.
  console.log(line);
};

let sink: LogSink = consoleSink;

/**
 * Packages cannot import `void/log`, so the app installs its sink here. Until then, and in Node
 * scripts and tests, lines go to the console as JSON.
 */
export const setLogSink = (nextSink: LogSink) => {
  sink = nextSink;
};

const createLogger = (bindings: LogFields): Logger => {
  const write = (level: LogLevel) => {
    return (...args: Array<unknown>) => {
      const { message, fields } = toSinkArguments(args, bindings);

      sink(level, message, fields);
    };
  };

  return {
    debug: write("debug"),
    info: write("info"),
    warn: write("warn"),
    error: write("error"),
    child: (childBindings) => createLogger({ ...bindings, ...serializeFields(childBindings) }),
  };
};

export const logger = createLogger({});

export const logDocumentAccess = ({
  request,
  envelopeId,
  userId,
}: {
  request: Request;
  envelopeId: string;
  userId: number;
}) => {
  const metadata = extractRequestMetadata(request.headers);

  const data: BaseApiLog = {
    ipAddress: metadata.ipAddress,
    userAgent: metadata.userAgent,
    path: new URL(request.url).pathname,
    auth: "session",
    source: "app",
    userId,
  };

  logger.info({
    ...data,
    input: {
      envelopeId,
    },
  });
};
