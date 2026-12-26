/** Something being recorded, from a microphone or made up. */
export type LiveRecording = {
  /** The whole recording, once `stop` is called or the microphone goes away. It never comes after `discard`. */
  file: Promise<File>;
  stop: () => void;
  /** Turns the microphone off and forgets what was said. */
  discard: () => void;
  /** How loud it is now, from 0 to 1. */
  readLevel: () => number;
};

export type StartRecording = () => Promise<LiveRecording>;

/** Asks for the microphone, and records until it's stopped. Rejects with a message for the person when it can't. */
export const recordMicrophone: StartRecording = async () => {
  // Pages without HTTPS have no `mediaDevices`, whatever its type says.
  const devices: MediaDevices | undefined = navigator.mediaDevices;

  if (!devices || typeof MediaRecorder === "undefined") {
    throw new Error("This browser can’t record. Type it instead.");
  }

  const stream = await devices.getUserMedia({ audio: true }).catch((error: unknown) => {
    throw new Error(explain(error));
  });

  const turnOff = () => {
    for (const track of stream.getTracks()) {
      track.stop();
    }
  };

  try {
    const mimeType = TYPES.find((type) => MediaRecorder.isTypeSupported(type));
    const recorder = new MediaRecorder(stream, {
      audioBitsPerSecond: SPEECH_BITRATE,
      ...(mimeType && { mimeType }),
    });
    const meter = measure(stream);
    const parts: Array<Blob> = [];
    let isDiscarded = false;

    const file = new Promise<File>((resolve) => {
      recorder.addEventListener("dataavailable", ({ data }) => parts.push(data));
      recorder.addEventListener("stop", () => {
        turnOff();
        meter.close();

        if (!isDiscarded) {
          resolve(new File(parts, "recording", { type: recorder.mimeType }));
        }
      });
    });

    recorder.start();

    const stop = () => {
      if (recorder.state !== "inactive") {
        recorder.stop();
      }
    };

    return {
      file,
      stop,
      discard: () => {
        isDiscarded = true;
        stop();
      },
      readLevel: meter.read,
    };
  } catch {
    turnOff();

    throw new Error("This browser can’t record. Type it instead.");
  }
};

const explain = (error: unknown) => {
  const name = error instanceof DOMException ? error.name : "";

  if (name === "NotAllowedError") {
    return "The microphone is blocked. Allow it for this site in your browser’s settings.";
  }

  return name === "NotFoundError"
    ? "No microphone was found."
    : "The microphone didn’t start. Another app may be using it.";
};

const measure = (stream: MediaStream) => {
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  const samples = new Float32Array(analyser.fftSize);

  context.createMediaStreamSource(stream).connect(analyser);

  return {
    read: () => {
      analyser.getFloatTimeDomainData(samples);

      const power = samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length;

      // Ordinary speech is a tenth of the loudest there is, so it's scaled to fill the meter.
      return Math.min(1, Math.sqrt(power) * 6);
    },
    close: () => void context.close(),
  };
};

// Safari records only MP4, and Chrome and Firefox make WebM smaller.
const TYPES = ["audio/webm;codecs=opus", "audio/mp4"];

const SPEECH_BITRATE = 32_000;
