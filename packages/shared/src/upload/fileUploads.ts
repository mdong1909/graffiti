/**
 * Files on their way somewhere, and how far each is: the state behind `useFileUploads`. A store
 * with no React in it, so its rules are tested without a page.
 */

/**
 * Where one file is. `sending` while its bytes go (only a send that reports progress has it),
 * `saving` once they're sent or when they can't be counted (a fate mutation), then `sent` or
 * `failed`.
 */
export type FileUploadStage = "waiting" | "sending" | "saving" | "sent" | "failed";

/** One file and how far it is. A new object on every change, so it can be compared. */
export interface FileUpload {
  readonly id: string;
  readonly file: File;
  readonly stage: FileUploadStage;
  /** Bytes sent so far, from the send's progress; the file's size once it's sent. */
  readonly sentBytes: number;
  readonly totalBytes: number;
  /** How far, 0 to 100, while its bytes are counted; null while waiting, saving, or failed. */
  readonly percent: number | null;
  /** Why it failed, for its chip: the send's message or “You seem to be offline.” */
  readonly error: string | null;
  /** What it failed for being a copy of. Retrying it sends it anyway. */
  readonly copyOf?: FileCopyOf | undefined;
}

/** What is already where a file was going, with the same contents. */
export interface FileCopyOf {
  readonly id: string;
  readonly name: string;
}

/**
 * Every file together, for a button or a summary line. `idle` with nothing to send, `sending`
 * while any file is waiting or sending, `saving` while the rest are being stored, `failed` once
 * nothing is left going and one failed, and `sent` once every file is in.
 */
export interface FileUploadsSummary {
  readonly stage: "idle" | "sending" | "saving" | "failed" | "sent";
  readonly files: number;
  readonly sentFiles: number;
  readonly failedFiles: number;
  /** How many of the failed ones are copies of what's already there. */
  readonly copiedFiles: number;
  readonly sentBytes: number;
  readonly totalBytes: number;
  /** How far across every file, 0 to 100; null when no bytes are counted (fate sends). */
  readonly percent: number | null;
}

/** What a send is handed besides the file. */
export interface FileUploadContext {
  /** Aborted when the file is canceled or removed; pass it on to `sendFile` or `fetch`. */
  signal: AbortSignal;
  /** Bytes sent of the total, as they go. A send that never calls it shows Saving. */
  progress: (sent: number, total: number) => void;
  /** Someone was told it's a copy and sends it anyway. */
  isCopyAllowed: boolean;
}

/**
 * Sends one file. Resolves to nothing when it worked, or to what to show when it didn't, like
 * `usePendingAction`'s actions; one that throws shows its error's message. One that wasn't sent
 * because it's already there resolves to what it's a copy of.
 */
export type SendFileUpload = (
  file: File,
  context: FileUploadContext,
) => Promise<string | { copyOf: FileCopyOf } | null | undefined | void>;

export interface FileUploadsOptions {
  send: SendFileUpload;
  /** How many files send at once, in the order added. 2 by default. */
  parallel?: number | undefined;
}

export interface FileUploads {
  /** Every file added and not removed, in the order added. The same array until one changes. */
  readonly list: ReadonlyArray<FileUpload>;
  /** Every file together. The same object until one changes. */
  readonly summary: FileUploadsSummary;
  /**
   * Starts sending files. Resolves once each has ended, with each as it ended: `sent`, `failed`
   * with its `error`, or as it was when it was removed.
   */
  add: (files: Iterable<File>) => Promise<ReadonlyArray<FileUpload>>;
  /** The upload for a file added earlier, for its chip. */
  of: (file: File) => FileUpload | undefined;
  /** Sends a failed file again. */
  retry: (id: string) => void;
  /** Sends every failed file again. Resolves as `add` does, once they've each ended again. */
  retryFailed: () => Promise<ReadonlyArray<FileUpload>>;
  /** Stops a file sending and takes it out of the list. */
  remove: (id: string) => void;
  /** Stops everything and empties the list. */
  clear: () => void;
  /** Resolves once nothing is waiting, sending, or saving. */
  settled: () => Promise<void>;
  /**
   * Resolves once every file left has sent: the failed ones retried until they did, or removed.
   * For finishing what the files were attached to.
   */
  allSent: () => Promise<void>;
  subscribe: (listener: () => void) => () => void;
}

export const OFFLINE_PROBLEM = "You seem to be offline.";
const COPY_PROBLEM = "Already uploaded";
const SEND_FAILURE = "Couldn’t send it. Try again.";

type Entry = {
  upload: FileUpload;
  controller: AbortController | null;
  /** Kept, so one sent anyway that then fails isn't asked about again. */
  isCopyAllowed: boolean;
  done: Array<(upload: FileUpload) => void>;
};

let nextId = 0;

/** `FileUploads` with its send swappable, for `useFileUploads` to keep it current. */
export interface FileUploadsStore extends FileUploads {
  /** The send files start with from now on. */
  setSend: (send: SendFileUpload) => void;
}

/** A store of files sending through `send`, `parallel` at a time. */
export function createFileUploads(options: FileUploadsOptions): FileUploadsStore {
  let send = options.send;
  const entries = new Map<string, Entry>();
  const listeners = new Set<() => void>();
  let list: ReadonlyArray<FileUpload> = [];
  let summary = summarize(list);

  const changed = () => {
    list = [...entries.values()].map((entry) => entry.upload);
    summary = summarize(list);
    for (const listener of listeners) {
      listener();
    }
  };

  const update = (id: string, change: Partial<FileUpload>) => {
    const entry = entries.get(id);
    if (entry) {
      entry.upload = withPercent({ ...entry.upload, ...change });
      changed();
    }
  };

  const finish = (id: string, { error, copyOf }: Pick<FileUpload, "error" | "copyOf">) => {
    const entry = entries.get(id);
    if (!entry) {
      return;
    }
    entry.controller = null;
    entry.upload = withPercent({
      ...entry.upload,
      stage: error === null ? "sent" : "failed",
      error,
      copyOf,
      sentBytes: error === null ? entry.upload.totalBytes : entry.upload.sentBytes,
    });
    const done = entry.done.splice(0);
    changed();
    for (const resolve of done) {
      resolve(entry.upload);
    }
    pump();
  };

  const start = (entry: Entry) => {
    const { id, file } = entry.upload;
    const controller = new AbortController();
    entry.controller = controller;
    update(id, { stage: "saving", sentBytes: 0, error: null });
    const progress = (sent: number, total: number) => {
      if (controller.signal.aborted) {
        return;
      }
      update(id, {
        stage: sent >= total ? "saving" : "sending",
        sentBytes: Math.min(sent, total),
        totalBytes: total,
      });
    };
    const context = {
      signal: controller.signal,
      progress,
      isCopyAllowed: entry.isCopyAllowed,
    };
    void settle(() => send(file, context)).then((result) => {
      if (!controller.signal.aborted) {
        finish(id, result);
      }
    });
  };

  const pump = () => {
    const parallel = Math.max(1, options.parallel ?? 2);
    let going = list.filter(
      (upload) => upload.stage === "sending" || upload.stage === "saving",
    ).length;
    for (const entry of entries.values()) {
      if (going >= parallel) {
        return;
      }
      if (entry.upload.stage === "waiting") {
        start(entry);
        going += 1;
      }
    }
  };

  const ended = (id: string) =>
    new Promise<FileUpload>((resolve) => {
      entries.get(id)?.done.push(resolve);
    });

  const all = (ids: ReadonlyArray<string>) => Promise.all(ids.map((id) => ended(id)));

  const requeue = (id: string) => {
    const entry = entries.get(id);
    if (entry?.upload.stage !== "failed") {
      return false;
    }
    entry.isCopyAllowed ||= entry.upload.copyOf !== undefined;
    entry.upload = withPercent({
      ...entry.upload,
      stage: "waiting",
      sentBytes: 0,
      error: null,
      copyOf: undefined,
    });
    return true;
  };

  const drop = (id: string) => {
    const entry = entries.get(id);
    if (!entry) {
      return;
    }
    entry.controller?.abort();
    entries.delete(id);
    // Whoever waits on a removed file hears it as it was: not sent.
    for (const resolve of entry.done) {
      resolve(entry.upload);
    }
  };

  return {
    get list() {
      return list;
    },
    get summary() {
      return summary;
    },
    add(files) {
      const ids: Array<string> = [];
      for (const file of files) {
        const id = `upload-${(nextId += 1)}`;
        ids.push(id);
        entries.set(id, {
          upload: withPercent({
            id,
            file,
            stage: "waiting",
            sentBytes: 0,
            totalBytes: file.size,
            percent: null,
            error: null,
          }),
          controller: null,
          isCopyAllowed: false,
          done: [],
        });
      }
      const result = all(ids);
      changed();
      pump();
      return result;
    },
    of(file) {
      return list.find((upload) => upload.file === file);
    },
    retry(id) {
      if (requeue(id)) {
        changed();
        pump();
      }
    },
    retryFailed() {
      const ids = list.filter((upload) => requeue(upload.id)).map((upload) => upload.id);
      const result = all(ids);
      changed();
      pump();
      return result;
    },
    remove(id) {
      drop(id);
      changed();
      pump();
    },
    clear() {
      for (const id of entries.keys()) {
        drop(id);
      }
      changed();
    },
    async settled() {
      await Promise.all(
        list.filter((upload) => going(upload.stage)).map((upload) => ended(upload.id)),
      );
    },
    allSent() {
      return new Promise<void>((resolve) => {
        const check = () => {
          if (summary.stage === "sent" || summary.stage === "idle") {
            listeners.delete(check);
            resolve();
          }
        };
        listeners.add(check);
        check();
      });
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setSend(next) {
      send = next;
    },
  };
}

function going(stage: FileUploadStage): boolean {
  return stage === "waiting" || stage === "sending" || stage === "saving";
}

async function settle(
  run: () => ReturnType<SendFileUpload>,
): Promise<Pick<FileUpload, "error" | "copyOf">> {
  try {
    const problem = (await run()) ?? null;
    return typeof problem === "object" && problem !== null
      ? { error: COPY_PROBLEM, copyOf: problem.copyOf }
      : { error: problem };
  } catch (error) {
    return { error: error instanceof Error && error.message ? error.message : SEND_FAILURE };
  }
}

function withPercent(upload: FileUpload): FileUpload {
  const percent =
    upload.stage === "sending" ? toPercent(upload.sentBytes, upload.totalBytes) : null;
  return upload.percent === percent ? upload : { ...upload, percent };
}

function toPercent(sent: number, total: number): number {
  return total <= 0 ? 0 : Math.min(100, Math.round((sent / total) * 100));
}

/** Every file together; exported for pieces drawn from a list of uploads of their own. */
export function summarize(list: ReadonlyArray<FileUpload>): FileUploadsSummary {
  const totalBytes = list.reduce((sum, upload) => sum + upload.totalBytes, 0);
  const sentBytes = list.reduce((sum, upload) => sum + upload.sentBytes, 0);
  const sentFiles = list.filter((upload) => upload.stage === "sent").length;
  const failedFiles = list.filter((upload) => upload.stage === "failed").length;
  const copiedFiles = list.filter(
    (upload) => upload.stage === "failed" && upload.copyOf !== undefined,
  ).length;
  const counted = list.some((upload) => upload.stage === "sending");
  const stage =
    list.length === 0
      ? "idle"
      : sentFiles === list.length
        ? "sent"
        : list.some((upload) => upload.stage === "waiting" || upload.stage === "sending")
          ? "sending"
          : list.some((upload) => upload.stage === "saving")
            ? "saving"
            : "failed";
  return {
    stage,
    files: list.length,
    sentFiles,
    failedFiles,
    copiedFiles,
    sentBytes,
    totalBytes,
    percent: counted ? toPercent(sentBytes, totalBytes) : null,
  };
}
