/**
 * Screenshots for feedback: a frame of the real tab, taken through the browser's screen sharing
 * when the sender asks for one. Nothing is captured on its own, and nothing leaves the tab until
 * the sender presses Send. Where a browser can't share a tab (phones, Safari without it), people
 * attach a screenshot they took themselves as a file.
 */

/** A screenshot in the composer, before it's sent. */
export type FeedbackShot = {
  id: string;
  blob: Blob;
  /** An object URL for the thumbnail and the editor; revoked when it's removed. */
  url: string;
  width: number;
  height: number;
  /** The sender covered part of it with Redact, so what's under that isn't in the image. */
  redacted: boolean;
};

/** A rectangle in CSS pixels, from the viewport's top left. */
export type ShotRect = { x: number; y: number; w: number; h: number };

let shotCount = 0;

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The screenshot couldn’t be encoded."))),
      "image/png",
    );
  });
}

/** Whether this browser can take a screenshot of the tab: desktop browsers that share one. */
export function canCaptureTab(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getDisplayMedia === "function" &&
    !matchMedia("(pointer: coarse)").matches
  );
}

/** Waits for the browser to paint, twice, so a hidden composer is gone from the screen. */
function painted(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

/**
 * Takes one frame of the real tab through screen sharing, then stops sharing. The browser asks
 * first; resolves to null when the sender says no or sharing is blocked. `hide` and `show` take
 * the composer off screen while the frame is taken.
 */
export async function captureTab(hide: () => void, show: () => void): Promise<FeedbackShot | null> {
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: { displaySurface: "browser" },
      audio: false,
      // Chrome's: offer this tab first, and allow it.
      preferCurrentTab: true,
      selfBrowserSurface: "include",
    } as DisplayMediaStreamOptions);
  } catch {
    return null;
  }
  try {
    hide();
    await painted();
    const video = document.createElement("video");
    video.muted = true;
    video.srcObject = stream;
    await video.play();
    // A moment for the frame without the composer to arrive.
    await new Promise((resolve) => {
      setTimeout(resolve, 250);
    });
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")?.drawImage(video, 0, 0);
    video.srcObject = null;
    const blob = await toBlob(canvas);
    shotCount += 1;
    return {
      id: `shot-${shotCount}`,
      blob,
      url: URL.createObjectURL(blob),
      width: canvas.width,
      height: canvas.height,
      redacted: false,
    };
  } finally {
    for (const track of stream.getTracks()) {
      track.stop();
    }
    show();
  }
}

/** Frees a screenshot's object URL once it's gone from the composer. */
export function releaseShot(shot: FeedbackShot) {
  URL.revokeObjectURL(shot.url);
}
