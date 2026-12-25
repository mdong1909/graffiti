import { z } from "zod";

import { xhrTransport } from "./fileTransport.ts";
import type { FileTransport } from "./fileTransport.ts";
import { OFFLINE_PROBLEM } from "./fileUploads.ts";

export interface SendFileOptions<Answer extends z.ZodType> {
  file: File;
  /** What the route returns when it worked; anything else fails with `failure`. */
  answer: Answer;
  /**
   * `"file"` sends the bare file as the request body, its `name` and `fields` in the URL's query,
   * so a route can stream it on without holding it whole, as it must to read a form. `"form"`,
   * multipart form data, by default.
   */
  body?: "form" | "file" | undefined;
  /** The form field the file goes in; `file` by default. Not sent with `body: "file"`. */
  field?: string | undefined;
  /** The file's name, when it isn't the file's own. */
  name?: string | undefined;
  /** Other fields sent with it: form fields, or with `body: "file"`, query parameters. */
  fields?: Readonly<Record<string, string>> | undefined;
  /** Files that go with it, by form field. Not sent with `body: "file"`. */
  attachments?: Readonly<Record<string, File>> | undefined;
  signal?: AbortSignal | undefined;
  /** Bytes sent of the total, as they go: `useFileUploads`' `progress`. */
  progress?: ((sent: number, total: number) => void) | undefined;
  /** What to say when the route fails without an `{ error }` of its own. */
  failure?: string | undefined;
  /** How the bytes travel: `xhrTransport()` by default. */
  transport?: FileTransport | undefined;
}

/** The `{ error }` Graffiti's routes return when they refuse something. */
const RouteRefusal = z.object({ error: z.string().min(1) });

/** A send that failed, with a message people can read. */
export class SendFileError extends Error {
  /** The route's status, or null when the request never got there. */
  readonly status: number | null;
  constructor(message: string, status: number | null) {
    super(message);
    this.name = "SendFileError";
    this.status = status;
  }
}

/**
 * Sends a file as multipart form data, or with `body: "file"` as the bare request body, through
 * `transport` and resolves with the route's JSON,
 * parsed with `answer`. A failed request rejects with a `SendFileError`: the route's own
 * `{ error }` when it returned one, `failure` otherwise, or “You seem to be offline.” when it
 * never got there. Aborting `signal` cancels the transport and rejects with an `AbortError`.
 */
export function sendFile<Answer extends z.ZodType>(
  url: string,
  options: SendFileOptions<Answer>,
): Promise<z.infer<Answer>> {
  const {
    file,
    answer: schema,
    body = "form",
    field = "file",
    name,
    fields = {},
    attachments = {},
    signal,
    progress,
    failure = "Couldn’t send it. Try again.",
    transport = xhrTransport(),
  } = options;
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Canceled", "AbortError"));
      return;
    }
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) {
      form.append(key, value);
    }
    for (const [key, attachment] of Object.entries(attachments)) {
      form.append(key, attachment);
    }
    form.append(field, file, name ?? file.name);
    const query = new URLSearchParams({ ...fields, name: name ?? file.name });
    const bare = body === "file";
    // The first of an answer, a failure, or a cancel ends it; anything the transport says after is ignored.
    let ended = false;
    const end = () => {
      ended = true;
      signal?.removeEventListener("abort", abort);
    };
    const stop = transport(
      {
        url: bare ? `${url}${url.includes("?") ? "&" : "?"}${query}` : url,
        file,
        body: bare ? file : form,
        form,
      },
      {
        progress: (sent, total) => {
          if (!ended) {
            progress?.(sent, total);
          }
        },
        load: (status, body) => {
          if (ended) {
            return;
          }
          end();
          const json = parseJson(body);
          const parsed = schema.safeParse(json);
          if (status >= 200 && status < 300 && parsed.success) {
            resolve(parsed.data);
            return;
          }
          const refusal = RouteRefusal.safeParse(json);
          reject(new SendFileError(refusal.success ? refusal.data.error : failure, status));
        },
        error: () => {
          if (!ended) {
            end();
            reject(new SendFileError(OFFLINE_PROBLEM, null));
          }
        },
      },
    );
    function abort() {
      if (!ended) {
        end();
        stop();
        reject(new DOMException("Canceled", "AbortError"));
      }
    }
    if (!ended) {
      signal?.addEventListener("abort", abort, { once: true });
    }
  });
}

/** The route's answer as JSON, or null when it isn't (an error page from along the way). */
function parseJson(text: string): z.infer<typeof Json> | null {
  try {
    const parsed = Json.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

const Json = z.json();
