// Lets Node's built-in test runner resolve the "@/..." imports from tsconfig,
// and swaps the modules that only work inside Next.js for small stand-ins.
import { registerHooks } from "node:module";

const root = new URL("../", import.meta.url);
const STAND_INS = new Set([
  "server-only",
  "next/cache",
  "next/navigation",
  "next/headers",
  "nodemailer",
]);

registerHooks({
  resolve(specifier, context, next) {
    if (STAND_INS.has(specifier)) {
      return next(new URL("tests/stand-ins.mjs", root).href, context);
    }
    return specifier.startsWith("@/")
      ? next(new URL(`${specifier.slice(2)}.ts`, root).href, context)
      : next(specifier, context);
  },
});
