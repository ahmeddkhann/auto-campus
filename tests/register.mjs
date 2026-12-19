// Lets Node's built-in test runner resolve the "@/..." imports from tsconfig,
// and swaps the modules that only work inside Next.js for small stand-ins.
import { existsSync } from "node:fs";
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
    if (!specifier.startsWith("@/")) return next(specifier, context);
    const file = new URL(`${specifier.slice(2)}.ts`, root);
    const folder = new URL(`${specifier.slice(2)}/index.ts`, root);
    return next((existsSync(file) ? file : folder).href, context);
  },
});
