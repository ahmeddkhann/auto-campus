import assert from "node:assert/strict";
import { test } from "node:test";

import { callTool } from "@/lib/ai/tools/call";
import { confirmAction } from "@/lib/services/ai-actions";
import type { Actor } from "@/lib/services/core";
import { siteContentFromRow } from "@/lib/website/content";
import { fakeSupabase, uuid } from "@/tests/fake-supabase";

const ADMIN: Actor = { role: "admin", userId: uuid(1) };

test("the AI changes only the sections it names, and nothing before Confirm", async () => {
  const db = fakeSupabase({
    site_settings: [{ id: uuid(6), school_name: "Test School", meta_data: {}, custom_sections: [] }],
    ai_settings: [{ id: uuid(5), enabled: true, provider: "claude", model_level: "medium" }],
    ai_actions: [],
  });
  const read = () => siteContentFromRow(db.tables.site_settings[0] as never);
  const before = read();
  const result = await callTool(
    ADMIN,
    "update_website",
    {
      tagline: "New line",
      show: { roles: false },
      sections: [
        { id: "features", title: "Why us", text: "Because" },
        { title: "Our history", text: "Since 1990" },
      ],
    },
    { source: "admin_chat" }
  );
  assert.ok(result.ok, JSON.stringify(result));
  assert.deepEqual(read(), before);

  const [action] = db.tables.ai_actions;
  const saved = await confirmAction(ADMIN, { id: action.id });
  assert.ok(saved.ok, JSON.stringify(saved));
  const after = read();
  assert.equal(after.tagline, "New line");
  assert.deepEqual(after.sections.map(({ title, visible }) => [title, visible]), [
    ["Why us", true],
    [before.sections[1].title, false],
    ["Admissions are open", true],
    ["Our history", true],
  ]);
  // Cards and Urdu words stay.
  assert.deepEqual(after.sections[0].cards, before.sections[0].cards);
  assert.deepEqual(after.sections[0].ur, before.sections[0].ur);
});
