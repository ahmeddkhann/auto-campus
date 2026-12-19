import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";

import { Tokenizer } from "@huggingface/tokenizers";
import * as ort from "onnxruntime-web";

/**
 * Turns text into vectors with a small model inside this app, so the text goes
 * nowhere else. Texts with a similar meaning get similar vectors, also when one
 * is in Urdu and the other in English.
 *
 * `scripts/get-model.mjs` downloads the files. Another model would need all
 * documents to be processed again.
 */
const FOLDER = path.join(process.cwd(), ".model");
const MAX_TOKENS = 512;

// One thread: it runs everywhere, also where threads are not allowed.
ort.env.wasm.numThreads = 1;

async function load() {
  const read = (name: string) => readFile(path.join(FOLDER, name));
  const [model, words, config] = await Promise.all([
    read("model.onnx"),
    read("tokenizer.json"),
    read("tokenizer_config.json"),
  ]);
  return {
    session: await ort.InferenceSession.create(model, { executionProviders: ["wasm"] }),
    tokenizer: new Tokenizer(JSON.parse(words.toString()), JSON.parse(config.toString())),
  };
}

let loaded: ReturnType<typeof load> | undefined;

/** Loaded once, when it is first needed. A failed load is tried again. */
function getModel() {
  loaded ??= load().catch((error) => {
    loaded = undefined;
    throw error;
  });
  return loaded;
}

async function embed(text: string) {
  const { session, tokenizer } = await getModel();
  const ids = tokenizer.encode(text).ids;
  // The last token marks the end and has to stay.
  const tokens = ids.length > MAX_TOKENS ? [...ids.slice(0, MAX_TOKENS - 1), ids.at(-1)!] : ids;
  const tensor = (values: number[]) =>
    new ort.Tensor("int64", BigInt64Array.from(values, BigInt), [1, values.length]);
  const all = {
    input_ids: tensor(tokens),
    attention_mask: tensor(tokens.map(() => 1)),
    token_type_ids: tensor(tokens.map(() => 0)),
  };
  const output = await session.run(
    Object.fromEntries(Object.entries(all).filter(([name]) => session.inputNames.includes(name)))
  );
  // The model keeps the server busy for up to a few seconds. This short pause
  // lets other requests go on, and closed connections be noticed.
  await new Promise((resolve) => setTimeout(resolve, 5));
  const { data, dims } = output[session.outputNames[0]];
  const values = data as Float32Array;
  const size = dims[2];

  // The average over all tokens, made to length 1.
  const vector = new Array<number>(size).fill(0);
  for (let i = 0; i < values.length; i++) vector[i % size] += values[i];
  const length = Math.hypot(...vector);
  return vector.map((value) => value / length);
}

// The model was trained with these two words in front of each text.
export const embedPassage = (text: string) => embed(`passage: ${text}`);
export const embedQuestion = (text: string) => embed(`query: ${text}`);
