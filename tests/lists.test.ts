import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { test } from "node:test";

import { crumbsFor } from "@/components/layout/page-titles";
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

test("every link above a page leads to a page, and has its own title", () => {
  const pages = ["admin", "teacher"].flatMap((area) =>
    readdirSync(`app/${area}`, { recursive: true, encoding: "utf8" })
      .filter((file) => /(^|\/)page\.tsx$/.test(file))
      .map((file) => `/${area}/${file}`.slice(0, -"/page.tsx".length))
  );
  assert.ok(pages.length > 50);
  for (const page of pages) {
    const crumbs = crumbsFor(page);
    assert.equal(crumbs.at(-1)?.href, page);
    for (const { href, title } of crumbs) {
      assert.ok(existsSync(`app${href}/page.tsx`), `${page}: ${href} is not a page`);
      assert.ok(!["Admin", "Teacher"].includes(title), `${href} has no title`);
    }
    const titles = crumbs.map(({ title }) => title);
    assert.equal(new Set(titles).size, titles.length, `${page}: ${titles.join(" / ")}`);
  }
});
