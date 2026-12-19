/** A stand-in for the model. `fail` makes the next calls fail. */
export const embedCalls: { texts: string[]; fail: number } = { texts: [], fail: 0 };

async function embed(text: string) {
  if (embedCalls.fail > 0) {
    embedCalls.fail -= 1;
    throw new Error("Out of memory");
  }
  embedCalls.texts.push(text);
  return [text.length, 0, 0];
}
export const embedPassage = embed;
export const embedQuestion = embed;
