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
    // The real model is a big download. tests/embed.test.ts tries it.
    if (specifier === "@/lib/documents/embed" && !process.env.REAL_MODEL) {
      return next(new URL("tests/fake-embed.ts", root).href, context);
    }
    if (STAND_INS.has(specifier)) {
      return next(new URL("tests/stand-ins.mjs", root).href, context);
    }
    // Next.js finds this without the ending, Node does not.
    if (specifier === "next/server") return next("next/server.js", context);
    if (!specifier.startsWith("@/")) return next(specifier, context);
    const file = new URL(`${specifier.slice(2)}.ts`, root);
    const folder = new URL(`${specifier.slice(2)}/index.ts`, root);
    return next((existsSync(file) ? file : folder).href, context);
  },
});
