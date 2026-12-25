/** A run through the app, screen by screen, with its pictures in `public/flows/<slug>`. */
export type UserFlow = {
  slug: string;
  title: string;
  stages: ReadonlyArray<FlowStage>;
};

type FlowStage = {
  title: string;
  /** Who is doing this and why, in a sentence. */
  description: string;
  screens: ReadonlyArray<FlowScreen>;
};

type FlowScreen = {
  /** What its pictures are named after: `<file>-desktop.webp` and `<file>-phone.webp`. */
  file: string;
  label: string;
};

export type NumberedScreen = FlowScreen & {
  /** What to call it in a comment, such as "B2": the stage's letter, then its place there. */
  id: string;
};

export type FlowDevice = "desktop" | "phone";

/** What was written about each screen, by its file, so comments stay put when screens are added. */
export type FlowComments = Readonly<Record<string, string>>;

export const getFlowStages = ({ stages }: UserFlow) =>
  stages.map((stage, stageIndex) => {
    const letter = String.fromCodePoint(65 + stageIndex);

    return {
      ...stage,
      letter,
      screens: stage.screens.map((screen, index): NumberedScreen => ({
        ...screen,
        id: `${letter}${index + 1}`,
      })),
    };
  });

export const getFlowPictureSrc = (slug: string, file: string, device: FlowDevice) =>
  `/flows/${slug}/${file}-${device}.webp`;

/** The comments as text to paste into a chat, in the order of the screens. Empty without any. */
export const formatFlowComments = (flow: UserFlow, comments: FlowComments) => {
  const lines = getFlowStages(flow).flatMap(({ screens }) =>
    screens.flatMap(({ id, file, label }) => {
      const comment = comments[file]?.trim();

      return comment ? [`${id} ${label} (${file}): ${comment}`] : [];
    }),
  );

  return lines.length > 0 ? [`Comments on ${flow.title}`, "", ...lines].join("\n") : "";
};
