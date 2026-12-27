/**
 * How a file's bytes travel. `sendFile` owns the rest (the promise, aborting, reading the
 * route's answer and its errors) and `useFileUploads` owns each file's state, retry, and cancel,
 * so a transport only starts a request and reports what happens to it.
 */

/** One file to send, with what `sendFile` sends it as. */
export interface FileTransferRequest {
  readonly url: string;
  readonly file: File;
  /**
   * What to send: the form `sendFile` built around the file (it in its form field, with any other
   * fields), or with `sendFile`'s `body: "file"`, the bare file, its name and fields in `url`'s query.
   */
  readonly body: FormData | File;
  /**
   * The file in its form field, with any other fields, built even for a bare file.
   * @deprecated Send `body`, which is this form unless `sendFile` was asked for the bare file.
   */
  readonly form: FormData;
}

/** What a transport reports, the same for every transport. */
export interface FileTransferEvents {
  /** Bytes sent of the total, as they go. One that can't count never calls it, and the file shows Saving. */
  progress: (sent: number, total: number) => void;
  /** The server responded, with its status and body. */
  load: (status: number, body: string) => void;
  /** It never reached the server. */
  error: () => void;
}

/**
 * Starts sending `request` and reports through `events`. Returns what cancels it; after that,
 * events are ignored.
 */
export type FileTransport = (
  request: FileTransferRequest,
  events: FileTransferEvents,
) => () => void;

/** The parts of `XMLHttpRequest` `xhrTransport` uses, so a test can hand it a fake. */
export interface FileRequest {
  open: (method: string, url: string) => void;
  setRequestHeader: (name: string, value: string) => void;
  send: (body: FormData | File) => void;
  abort: () => void;
  readonly status: number;
  readonly responseText: string;
  readonly upload: { onprogress: ((event: ProgressEvent) => void) | null };
  onload: ((event: ProgressEvent) => void) | null;
  onerror: ((event: ProgressEvent) => void) | null;
}

/**
 * Posts `body` with `XMLHttpRequest`, since `fetch` can't report bytes sent. `sendFile` uses it
 * unless given another. A bare file goes with its type as `Content-Type`
 * (`application/octet-stream` when it has none), and the browser sets `Content-Length`.
 */
export function xhrTransport(
  request: () => FileRequest = () => new XMLHttpRequest(),
  headers: Readonly<Record<string, string>> = {},
): FileTransport {
  return ({ url, file, body }, events) => {
    const xhr = request();
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        events.progress(event.loaded, event.total);
      }
    };
    xhr.onload = () => events.load(xhr.status, xhr.responseText);
    xhr.onerror = () => events.error();
    xhr.open("POST", url);
    if (body === file) {
      xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    }
    for (const [name, value] of Object.entries(headers)) {
      xhr.setRequestHeader(name, value);
    }
    xhr.send(body);
    return () => xhr.abort();
  };
}
