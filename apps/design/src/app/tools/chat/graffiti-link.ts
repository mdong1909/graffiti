import { defineGraffitiLink } from "../../shared/graffiti-link.ts";

/**
 * A Google Chat space, group chat, or direct message, linked by its id, opens in Chat. Threads,
 * and direct messages linked by email address, stay on Google Chat.
 */
export default defineGraffitiLink({
  service: "google-chat",
  map: ({ pathname }) => {
    const space = /^\/(?:u\/\d+\/)?(?:room|dm|app\/chat)\/([\w-]+)\/?$/.exec(pathname)?.[1];
    return space ? { kind: "chat", id: `spaces/${space}`, href: `/chat/${space}` } : null;
  },
});
