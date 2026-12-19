import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";

// The real model, when `npm run model` has downloaded it.
const isHere = existsSync(new URL("../.model/model.onnx", import.meta.url));

test("the model finds the right text in English and Urdu", { skip: !isHere }, async () => {
  process.env.REAL_MODEL = "1";
  const { embedPassage, embedQuestion } = await import("@/lib/documents/embed");
  const texts = [
    "Tuition fee must be paid by the 10th of every month. After that a fine of Rs 50 per day is charged.",
    "Van route 1 covers Model Town. Pick-up starts at 6:45 am.",
    "Winter holidays are from 24 December to 5 January.",
  ];
  const vectors: number[][] = [];
  for (const text of texts) vectors.push(await embedPassage(text));
  assert.equal(vectors[0].length, 384);
  const scoresOf = async (question: string) => {
    const asked = await embedQuestion(question);
    return vectors.map((vector) => vector.reduce((sum, value, i) => sum + value * asked[i], 0));
  };
  // An Urdu question is also asked in English, as the chats do.
  for (const [questions, right] of [
    [["When is the last day to pay the fees?"], 0],
    [["فیس جمع کرانے کی آخری تاریخ کیا ہے؟", "When is the last day to pay the fees?"], 0],
    [["What time does the bus come?"], 1],
    [["سردیوں کی چھٹیاں کب سے ہیں؟", "When do the winter holidays start?"], 2],
  ] as [string[], number][]) {
    const all = await Promise.all(questions.map(scoresOf));
    const best = vectors.map((_, i) => Math.max(...all.map((scores) => scores[i])));
    assert.equal(best.indexOf(Math.max(...best)), right, questions[0]);
  }
});
