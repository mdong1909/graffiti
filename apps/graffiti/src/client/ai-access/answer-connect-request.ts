import { z } from "zod";

const ZAnswerSchema = z.object({
  url: z.string(),
});

/** Sends the person's answer, then sends them back to the app. Resolves to why it didn't work. */
export const answerConnectRequest = async (query: string, isAllowed: boolean) => {
  try {
    const response = await fetch("/api/auth/oauth2/consent", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        accept: isAllowed,
        oauth_query: query,
      }),
    });

    window.location.assign(ZAnswerSchema.parse(await response.json()).url);
  } catch {
    return "That didn’t work. Go back to your AI app and connect Graffiti again.";
  }
};
