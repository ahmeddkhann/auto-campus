import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beforeEach, test } from "node:test";

import { POST as toolsPost } from "@/app/api/webhooks/tools/route";
import { POST as whatsAppPost } from "@/app/api/webhooks/whatsapp/route";
import { hashKey } from "@/lib/ai/integration-key";
import { encryptKey } from "@/lib/ai/keys";
import { runWebhookTool, WEBHOOK_TOOLS } from "@/lib/ai/webhook-tools";
import { confirmAction } from "@/lib/services/ai-actions";
import { createN8nKey, removeN8nKey } from "@/lib/services/ai-settings";
import type { Actor } from "@/lib/services/core";
import { fakeAi, type AiReply, type AiRequest } from "@/tests/fake-ai";
import { fakeSupabase, uuid } from "@/tests/fake-supabase";
import { calls, resetCalls } from "./stand-ins.mjs";

process.env.AI_KEYS_SECRET = "test-secret-that-is-long-enough-32";

const ADMIN: Actor = { role: "admin", userId: uuid(1) };
const KEY = "autocampus_test";
const PHONE = "923001234567"; // as WhatsApp gives it
const [ALI, ZOYA, SARA] = [20, 21, 22].map(uuid);
const sections = { id: uuid(11), name: "A", class_id: uuid(10), classes: { id: uuid(10), name: "Class 5" } };
const student = (id: string, full_name: string, guardian_phone: string, extra: object = {}) => ({
  id, full_name, roll_number: full_name[0], status: "active", section_id: sections.id, sections,
  guardian_phone, guardian_phone_confirmed_at: "2026-01-01T00:00:00Z", ...extra,
});

function school(replies: (AiReply | { status: number } | ((request: AiRequest) => AiReply))[] = [{ text: "Hello" }], changes: Record<string, object[]> = {}) {
  const ai = fakeAi((request, n) => {
    const reply = replies[Math.min(n, replies.length - 1)];
    return typeof reply === "function" ? reply(request) : reply;
  });
  const db = fakeSupabase({
    ai_settings: [{ id: uuid(5), enabled: true, whatsapp_enabled: true, provider: "claude", model_level: "medium" }],
    ai_provider_keys: [{ provider: "claude", encrypted_key: encryptKey("claude", "sk-test-1234567890") }],
    integration_keys: [{ name: "n8n", key_hash: hashKey(KEY), last_four: "test" }],
    students: [student(ALI, "Ali", `+${PHONE}`), student(SARA, "Sara", "+923009999999")],
    test_marks: [{ id: uuid(30), student_id: ALI, obtained_marks: 17, tests: { title: "Fractions", total_marks: 20, test_date: "2026-12-01", subjects: { name: "Maths" } } }],
    exam_marks: [], whatsapp_messages: [], site_settings: [{ id: uuid(6), school_name: "Test School" }], classes: [],
    ...(changes as Record<string, Record<string, unknown>[]>),
  }, {
    other: ai.other,
    unique: { whatsapp_messages: ["message_id"], integration_keys: ["name"] },
    rpc: {
      delete_student: ({ p_student }: { p_student: string }, tables) => {
        tables.students = tables.students.filter((row) => row.id !== p_student);
      },
    },
  });
  return { ...ai, db };
}

const request = (body: unknown, key = KEY) =>
  new Request("http://localhost/x", { method: "POST", headers: { authorization: `Bearer ${key}` }, body: JSON.stringify(body) });
async function say(message: string, { id = `id-${message}`, phone = PHONE, type = "text", key = KEY } = {}) {
  const response = await whatsAppPost(request({ message_id: id, phone, type, message }, key));
  return { status: response.status, ...((await response.json()) as { reply?: string | null; error?: string }) };
}
const tools = ({ body }: AiRequest) => (body.tools as { name: string }[]).map(({ name }) => name).sort();

beforeEach(resetCalls);

test("a wrong key or a bad request gets nothing", async () => {
  const { requests, db } = school();
  assert.deepEqual(await say("Hi", { key: "wrong" }), { status: 401, error: "Not allowed." });
  assert.equal((await toolsPost(request({ tool: "x" }, "wrong"))).status, 401);
  assert.equal((await whatsAppPost(new Request("http://localhost/x", { method: "POST", body: "{}" }))).status, 401);
  for (const body of [{}, { message_id: "1", phone: "abc", message: "Hi" }, { message_id: "1", message: "Hi" }]) {
    assert.equal((await whatsAppPost(request(body))).status, 400);
  }
  assert.equal((await say("x".repeat(70_000))).status, 413);
  assert.equal(requests.length + db.tables.whatsapp_messages.length, 0);
});

test("a confirmed number gets its own child's results, with the real name", async () => {
  const { requests, db } = school([
    { tool: { name: "list_my_children", input: {} } },
    { tool: { name: "get_child_results", input: { student_id: SARA } } },
    { tool: { name: "get_child_results", input: {} } },
    { text: "Child 1 got 17 of 20." },
    { text: "Yes." },
  ]);
  assert.deepEqual(await say("How did my son do?"), { status: 200, reply: "Ali got 17 of 20." });
  assert.doesNotMatch(JSON.stringify(requests), /Ali|923001234567/);

  // The next message knows the one before, still without the name.
  assert.equal((await say("Is that good?")).reply, "Yes.");
  const last = JSON.stringify(requests.at(-1)!.body.messages);
  assert.match(last, /How did my son do\?.*Child 1 got 17 of 20/);
  assert.doesNotMatch(last, /Ali/);
  // Another number does not see that conversation.
  await say("Hello", { phone: "923009999999" });
  assert.doesNotMatch(JSON.stringify(requests.at(-1)!.body.messages), /my son/);
  assert.equal(db.tables.whatsapp_messages.length, 3);
});

test("an unknown or unconfirmed number gets general answers only", async () => {
  for (const students of [[], [student(ALI, "Ali", `+${PHONE}`, { guardian_phone_confirmed_at: null })], [student(ALI, "Ali", `+${PHONE}`, { status: "inactive" })]]) {
    const { requests } = school([{ tool: { name: "get_child_results", input: { student_id: ALI } } }, { text: "Please contact the office." }], { students });
    assert.equal((await say("Show me Ali's marks")).reply, "Please contact the office.");
    assert.deepEqual(tools(requests[0]), ["get_school_info"]);
    assert.doesNotMatch(JSON.stringify(requests), /Fractions/);
  }
});

test("several children: the AI is told, and sees only these", async () => {
  const { requests } = school([{ tool: { name: "get_child_results", input: {} } }, { text: "Which child do you mean?" }], {
    students: [student(ALI, "Ali", `+${PHONE}`), student(ZOYA, "Zoya", `+${PHONE}`), student(SARA, "Sara", "+923009999999")],
  });
  await say("Marks?");
  assert.match(JSON.stringify(requests[0].body.system), /2 students/);
  assert.match(JSON.stringify(requests[1].body.messages), /which child they mean/);
});

test("a repeated message is answered once", async () => {
  const { requests, db } = school([{ text: "One answer" }]);
  const both = await Promise.all([say("Hi", { id: "a" }), say("Hi", { id: "a" })]);
  assert.deepEqual(both.map(({ status }) => status).sort(), [200, 409]);
  assert.equal((await say("Hi", { id: "a" })).reply, "One answer");
  assert.equal(requests.length, 1);
  // The answer never goes to another number.
  assert.equal((await say("Hi", { id: "a", phone: "923009999999" })).reply, null);

  // A try that was cut off is taken over, once.
  db.tables.whatsapp_messages.push({ message_id: "b", phone: `+${PHONE}`, message: "Hi", answer: null, created_at: new Date(Date.now() - 600_000).toISOString() });
  const again = await Promise.all([say("Hi", { id: "b" }), say("Hi", { id: "b" })]);
  assert.deepEqual(again.map(({ status }) => status).sort(), [200, 409]);
  assert.equal(requests.length, 2);
});

test("messages are deleted after a day", async () => {
  const old = { message_id: "old", phone: `+${PHONE}`, message: "secret", answer: "x", created_at: new Date(Date.now() - 25 * 3_600_000).toISOString() };
  const { requests, db } = school([{ text: "Hi" }], { whatsapp_messages: [old] });
  await say("Hello");
  assert.deepEqual(db.tables.whatsapp_messages.map((row) => row.message_id), ["id-Hello"]);
  assert.doesNotMatch(JSON.stringify(requests), /secret/);
});

test("switched off, other kinds of message, and AI problems", async () => {
  const off = school([{ text: "Hi" }], { ai_settings: [{ id: uuid(5), enabled: true, whatsapp_enabled: false, provider: "claude" }] });
  assert.deepEqual(await say("Hi"), { status: 200, reply: null });
  assert.equal(off.requests.length, 0);

  const { requests } = school([{ status: 401 }]);
  assert.match((await say("", { type: "audio" })).reply!, /only read text/);
  assert.equal((await say("", { type: "reaction" })).reply, null);
  assert.equal(requests.length, 0);
  const sorry = (await say("Hi")).reply!;
  assert.match(sorry, /contact the school office/);
  assert.doesNotMatch(sorry, /key|Claude/);
});

test("the tool webhook starts with no tools", async () => {
  school();
  assert.deepEqual(WEBHOOK_TOOLS, []);
  for (const tool of ["find_students", "delete_student", "no_such_tool"]) {
    const response = await toolsPost(request({ tool, input: {} }));
    assert.equal(response.status, 403);
    assert.deepEqual(await response.json(), { error: "This tool is not allowed." });
  }
});

test("a change asked for by n8n emails the admin, and is kept when the email fails", async (t) => {
  const { db } = school();
  db.tables.students[0].full_name = "Ali <b>";
  const before = process.env.ADMIN_NOTIFY_EMAIL;
  process.env.ADMIN_NOTIFY_EMAIL = "office@school.test";
  t.after(() => {
    if (before === undefined) delete process.env.ADMIN_NOTIFY_EMAIL;
    else process.env.ADMIN_NOTIFY_EMAIL = before;
  });
  const ask = () => runWebhookTool({ tool: "delete_student", input: { id: ALI } }, ["delete_student"]);

  assert.ok((await ask()).ok);
  assert.equal(calls.mails.length, 1);
  const [mail] = calls.mails as { to: string; html: string }[];
  assert.equal(mail.to, "office@school.test");
  assert.match(mail.html, /Ali &lt;b&gt;/);
  assert.match(mail.html, /24 hours/);
  assert.match(mail.html, /\/admin\/ai\/actions/);

  t.mock.method(console, "error", () => {});
  (calls as { refuseMail?: unknown }).refuseMail = () => new Error("down");
  assert.ok((await ask()).ok);
  assert.equal(db.tables.ai_actions.length, 2);
});

test("an approved tool: children by number, changes wait for any admin", async () => {
  const { db } = school();
  const allowed = ["get_child_results", "delete_student", "update_my_profile", "create_test"];
  const run = (tool: string, input: unknown = {}, phone?: string) => runWebhookTool({ tool, input, phone }, allowed);

  const own = await run("get_child_results", {}, `+${PHONE}`);
  assert.ok(own.ok && JSON.stringify(own.data).includes('"marks":17'));
  const other = await run("get_child_results", { student_id: SARA }, `+${PHONE}`);
  assert.doesNotMatch(JSON.stringify(other), /marks/);
  for (const phone of [undefined, "+923111111111"]) assert.equal((await run("get_child_results", { student_id: ALI }, phone)).ok, false);
  for (const name of ["update_my_profile", "create_test", "find_students"]) assert.equal((await run(name)).allowed, false);

  assert.ok((await run("delete_student", { id: ALI })).ok);
  assert.equal(db.tables.students.length, 2);
  const [action] = db.tables.ai_actions;
  assert.equal(action.requested_by, null);
  assert.equal(action.source, "webhook");
  const hoursLeft = (Date.parse(String(action.expires_at)) - Date.now()) / 3_600_000;
  assert.ok(hoursLeft > 23.9 && hoursLeft <= 24);
  assert.ok((await confirmAction(ADMIN, { id: action.id })).ok);
  assert.equal(db.tables.students.length, 1);
});

test("a new key replaces the old one, and only its hash is kept", async () => {
  const { db } = school();
  const made = await createN8nKey(ADMIN);
  assert.ok(made.ok);
  assert.doesNotMatch(JSON.stringify(db.tables.integration_keys), new RegExp(made.data.key));
  assert.equal((await say("Hi")).status, 401);
  assert.equal((await say("Hi", { key: made.data.key })).status, 200);
  assert.ok((await removeN8nKey(ADMIN)).ok);
  assert.equal((await say("Hi", { key: made.data.key })).status, 401);
  await assert.rejects(createN8nKey({ role: "teacher", userId: uuid(2) }), /Only an admin can do this./);
});

test("the n8n workflow sends what the app expects", async () => {
  const { nodes, connections } = JSON.parse(readFileSync(new URL("../docs/n8n/whatsapp-workflow.json", import.meta.url), "utf8")) as {
    nodes: { name: string; type: string; parameters: Record<string, unknown> }[];
    connections: Record<string, { main: { node: string }[][] }>;
  };
  const names = nodes.map(({ name }) => name);
  for (const [from, { main }] of Object.entries(connections)) {
    assert.ok(names.includes(from));
    for (const { node } of main.flat()) assert.ok(names.includes(node), node);
  }
  const ask = nodes.find(({ type }) => type.endsWith("httpRequest"))!;
  const expression = String(ask.parameters.jsonBody).replace(/^=\{\{|\}\}$/g, "");
  const fill = new Function("$json", `return ${expression}`) as (json: object) => string;
  school([{ text: "Hello" }]);
  // One message as Meta documents it.
  const body = fill({ message: { from: PHONE, id: "wamid.1", timestamp: "1", type: "text", text: { body: 'Say "hi"\nplease' } } });
  const response = await whatsAppPost(request(JSON.parse(body)));
  assert.deepEqual(await response.json(), { reply: "Hello" });
  const voice = fill({ message: { from: PHONE, id: "wamid.2", timestamp: "1", type: "audio", audio: {} } });
  assert.match(((await (await whatsAppPost(request(JSON.parse(voice)))).json()) as { reply: string }).reply, /only read text/);
});
