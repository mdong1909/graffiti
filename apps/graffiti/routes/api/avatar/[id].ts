import { getAvatarImage } from "@graffiti/lib/server-only/profile/get-avatar-image";
import { defineHandler } from "void";

export const GET = defineHandler(async (c) => {
  const result = await getAvatarImage({ id: c.req.param("id") ?? "" });

  if (!result) {
    return c.json({ status: "error", message: "Not found" }, 404);
  }

  return new Response(result.content, {
    headers: {
      "Content-Type": result.contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
