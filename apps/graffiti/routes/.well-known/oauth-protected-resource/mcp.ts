import { defineHandler } from "void";
import { getAuth } from "void/auth";

// Where an AI app learns how to connect. Better Auth answers it, but Void sends it only what is under `/api/auth`.
export const GET = defineHandler(async (c) => await getAuth(c).handler(c.req.raw));
