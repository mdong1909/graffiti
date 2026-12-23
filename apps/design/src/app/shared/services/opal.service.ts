import { defineService } from "./define.ts";

export default defineService({
  id: "opal",
  name: "Opal",
  icon: { phosphor: "KeyIcon" },
  color: "teal",
  order: 200,
  description: "Access requests and reviews, for the Permissions tool and admin roles.",
  origin: "https://iga.example.com",
  permissions: "per-user",
  reach: { kind: "none" },
  production: { state: "blocked" },
  local: { state: "blocked" },
});
