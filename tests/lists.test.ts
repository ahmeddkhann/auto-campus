import assert from "node:assert/strict";
import { test } from "node:test";

import { sortRows } from "@/lib/utils/sort-rows";

test("a list is sorted as a person would, with empty values last", () => {
  const rows = [{ roll: "10", fee: 5 }, { roll: null, fee: 7 }, { roll: "9", fee: 100 }, { roll: "A1", fee: 20 }];
  const by = (sort?: string, dir?: string) =>
    sortRows(rows, { sort, dir }, { roll: (row) => row.roll, fee: (row) => row.fee });

  assert.deepEqual(by("roll").map((row) => row.roll), ["9", "10", "A1", null]);
  assert.deepEqual(by("roll", "desc").map((row) => row.roll), ["A1", "10", "9", null]);
  assert.deepEqual(by("fee", "desc").map((row) => row.fee), [100, 20, 7, 5]);
  // Anything else in the address is ignored.
  for (const sort of [undefined, "salary", "constructor"]) assert.deepEqual(by(sort), rows);
});
