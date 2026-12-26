import { z } from "zod";

export * from "./env.js";
export * from "./files.js";

export const nonEmptyStringSchema = z.string().trim().min(1);
