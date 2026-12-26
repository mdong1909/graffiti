import type { StartRecording } from "@graffiti/client/audio/recordMicrophone.ts";

/** Stands in for a microphone: nothing is recorded, and the voice in the meter is made up. */
export const recordMadeUp: StartRecording = async () => {
  const { promise, resolve } = Promise.withResolvers<File>();

  return await Promise.resolve({
    file: promise,
    stop: () => resolve(new File([], "recording")),
    discard: () => {},
    readLevel: () => 0.15 + 0.85 * Math.abs(Math.sin(performance.now() / 170)) * Math.random(),
  });
};

/** No AI listens here, so it hears the same words each time. */
export const writeMadeUp = async (words: string) => {
  await new Promise((resolve) => {
    setTimeout(resolve, 1500);
  });

  return words;
};
