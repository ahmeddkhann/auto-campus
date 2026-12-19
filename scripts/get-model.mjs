// Downloads the small AI model that searches school documents. It runs before
// `next dev` and `next build`, and does nothing when the files are there.
// The model is too big for GitHub, so it is not part of the project's files.
import { createHash } from "node:crypto";
import { createReadStream, existsSync } from "node:fs";
import { mkdir, rename, writeFile } from "node:fs/promises";

// A fixed version with checksums, so the files can never change unnoticed.
// A new model means that all documents have to be processed again.
const SOURCE =
  "https://huggingface.co/Xenova/multilingual-e5-small/resolve/761b726dd34fb83930e26aab4e9ac3899aa1fa78";
const FILES = [
  ["onnx/model_quantized.onnx", "model.onnx", "f80102d3f2a1229f387d3c81909990d8945513e347b0eab049f7de3c6f98c193"],
  ["tokenizer.json", "tokenizer.json", "0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39"],
  ["tokenizer_config.json", "tokenizer_config.json", "a1d6bc8734a6f635dc158508bef000f8e2e5a759c7d92f984b2c86e5ff53425b"],
];
const FOLDER = new URL("../.model/", import.meta.url);
const TRIES = 5;

async function checksum(file) {
  const hash = createHash("sha256");
  for await (const part of createReadStream(file)) hash.update(part);
  return hash.digest("hex");
}

async function download(from, name, expected) {
  const file = new URL(name, FOLDER);
  if (existsSync(file) && (await checksum(file)) === expected) return;

  for (let attempt = 1; ; attempt++) {
    try {
      console.log(`Downloading ${name}…`);
      const response = await fetch(`${SOURCE}/${from}`, {
        signal: AbortSignal.timeout(5 * 60_000),
      });
      if (!response.ok) throw new Error(`the server answered ${response.status}`);
      const data = Buffer.from(await response.arrayBuffer());
      if (createHash("sha256").update(data).digest("hex") !== expected) {
        throw new Error("the file is not complete");
      }
      // Renamed last, so a stopped download never looks finished.
      const part = new URL(`${name}.part`, FOLDER);
      await writeFile(part, data);
      await rename(part, file);
      return;
    } catch (error) {
      if (attempt === TRIES) throw error;
      console.log(`That did not work (${error.message}). Trying again…`);
      await new Promise((resolve) => setTimeout(resolve, 2 ** attempt * 1000));
    }
  }
}

await mkdir(FOLDER, { recursive: true });
try {
  await Promise.all(FILES.map((file) => download(...file)));
} catch (error) {
  console.error(`The model for school documents could not be downloaded: ${error.message}`);
  // A build without it would break document search, so the old site stays up.
  // While developing, everything else still works.
  process.exit(process.argv.includes("--optional") ? 0 : 1);
}
