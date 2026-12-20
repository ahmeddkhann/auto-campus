import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { beforeEach, test } from "node:test";

import { Mask, unmask } from "@/lib/ai/mask";
import { hashKey } from "@/lib/ai/integration-key";
import { openTools } from "@/lib/ai/mcp";
import { TOOLS, toolsFor, WITHOUT_TOOL } from "@/lib/ai/tools";
import { callTool } from "@/lib/ai/tools/call";
import type { Caller } from "@/lib/ai/tools/types";
import { cancelAction, confirmAction } from "@/lib/services/ai-actions";
import type { Actor } from "@/lib/services/core";
import { POST } from "@/app/api/mcp/route";
import { fakeSupabase, uuid } from "@/tests/fake-supabase";
import { resetCalls } from "./stand-ins.mjs";

const ADMIN: Actor = { role: "admin", userId: uuid(1) };
const ADMIN_2: Actor = { role: "admin", userId: uuid(3) };
const TEACHER: Actor = { role: "teacher", userId: uuid(2) };
const [TEACHER_ID, CLASS, SECTION, SUBJECT, ALI, SARA, BUS, OTHER_TEACHER] =
  [10, 11, 13, 15, 17, 18, 19, 20].map(uuid);
const chat = { source: "admin_chat" as const };

const classes = { id: CLASS, name: "Class 5" };
const sections = { id: SECTION, name: "A", class_id: CLASS, classes };

function school(changes: Record<string, Record<string, unknown>[]> = {}) {
  return fakeSupabase({
    ai_settings: [{ id: uuid(5), enabled: true, provider: "claude" }],
    classes: [classes],
    sections: [sections],
    subjects: [{ id: SUBJECT, name: "Maths", code: "MTH" }],
    students: [
      {
        id: ALI, full_name: "Ali Khan", roll_number: "12", email: "ali@example.com", phone: "0300",
        section_id: SECTION, status: "inactive", gender: "male", vehicle_id: BUS, sections, student_subjects: [],
      },
      { id: SARA, full_name: "Sara Noor", roll_number: "13", email: "sara@example.com", section_id: SECTION, status: "active", sections, student_subjects: [] },
    ],
    vehicles: [{ id: BUS, name: "Bus 1", capacity: 40, monthly_fee: 900, is_active: true }],
    profiles: [{ id: TEACHER.userId, full_name: "Hina Shah", phone: "0311" }],
    teachers: [
      { id: TEACHER_ID, profile_id: TEACHER.userId, employee_id: "T1", qualification: "MSc", salary: 50000, created_at: "2026-01-01", profiles: { full_name: "Hina Shah", phone: "0311" } },
      { id: OTHER_TEACHER, profile_id: uuid(4), employee_id: "T2", salary: 60000, created_at: "2026-01-02", profiles: { full_name: "Omar Ali" } },
    ],
    support_staff: [{ id: uuid(30), full_name: "Guard", salary: 20000 }],
    ...changes,
  });
}

/** Proposes a change and returns the id of the waiting action. */
async function propose(name: string, input: object, actor: Caller = ADMIN) {
  const result = await callTool(actor, name, input, chat);
  assert.ok(result.ok, !result.ok ? result.error : "");
  return (result.data as { action_id: string }).action_id;
}

beforeEach(resetCalls);

// The list ------------------------------------------------------------------------

test("every shared function has a tool or a reason to have none", async () => {
  const withTool = new Set<unknown>();
  for (const tool of TOOLS) {
    if (tool.kind !== "change") continue;
    withTool.add((tool.service as { wraps?: unknown }).wraps ?? tool.service);
  }
  const helpers = ["core", "teacher"];
  const seen: string[] = [];
  for (const file of readdirSync(new URL("../lib/services/", import.meta.url))) {
    const area = file.replace(".ts", "");
    if (helpers.includes(area)) continue;
    const services = await import(new URL(`../lib/services/${file}`, import.meta.url).href);
    for (const [name, service] of Object.entries(services)) {
      if (typeof service !== "function") continue;
      const key = `${area}.${name}`;
      seen.push(key);
      assert.ok(
        withTool.has(service) !== Object.hasOwn(WITHOUT_TOOL, key),
        `${key} needs a tool, or a reason in WITHOUT_TOOL (not both)`
      );
    }
  }
  for (const key of Object.keys(WITHOUT_TOOL)) assert.ok(seen.includes(key), `${key} no longer exists`);
});

test("each role sees only its own tools", async () => {
  assert.equal(new Set(TOOLS.map((tool) => tool.name)).size, TOOLS.length);
  const names = (role: Caller["role"]) => toolsFor(role).map((tool) => tool.name).sort();
  assert.deepEqual(names("visitor"), ["get_school_info", "search_school_documents"]);
  assert.deepEqual(names("automation"), ["get_school_info", "search_school_documents"]);
  assert.deepEqual(names("parent"), ["get_child_attendance", "get_child_results", "get_school_info", "list_my_children", "search_school_documents"]);
  for (const role of ["parent", "visitor", "automation"] as const) {
    assert.ok(toolsFor(role).every((tool) => tool.kind === "read"));
  }
  const shared = names("teacher").filter((name) => names("admin").includes(name));
  assert.deepEqual(shared, ["search_school_documents", "update_my_profile"]);

  // Using a tool of another role looks the same as a tool that does not exist.
  const db = school();
  for (const [role, caller] of Object.entries({
    visitor: { role: "visitor" }, automation: { role: "automation" },
    parent: { role: "parent", studentIds: [ALI] }, teacher: TEACHER,
  } as Record<string, Caller>)) {
    for (const tool of TOOLS.filter((item) => !item.roles.includes(caller.role))) {
      const result = await callTool(caller, tool.name, {}, chat);
      assert.deepEqual(result, { ok: false, error: `There is no tool called ${tool.name}.` }, role);
    }
  }
  assert.equal(db.requests.length, 0);
});

test("no tool accepts a password or an unknown field", async () => {
  for (const tool of TOOLS) {
    assert.ok(!JSON.stringify(Object.keys(tool.input.shape)).includes("password"), tool.name);
    const result = await callTool(
      { role: tool.roles[0], userId: uuid(1), studentIds: [] } as unknown as Caller,
      tool.name, { password: "secret1" }, chat
    );
    assert.equal(result.ok, false, tool.name);
  }
});

// Changes ---------------------------------------------------------------------------

test("a change waits for Confirm, then runs once", async () => {
  const db = school();
  const before = structuredClone({ ...db.tables });
  const id = await propose("impose_fine", { student_id: ALI, amount: 500, reason: "Late" });
  assert.deepEqual(db.tables.students, before.students);
  assert.ok(!("student_fines" in db.tables));
  const [action] = db.tables.ai_actions;
  assert.deepEqual((action.preview as { details: unknown }).details, [
    { label: "Student", value: "Ali Khan (roll 12), Class 5 A" },
    { label: "Amount", value: "500" },
    { label: "Reason", value: "Late" },
  ]);

  const clicks = await Promise.all([1, 2, 3].map(() => confirmAction(ADMIN, { id })));
  assert.equal(clicks.filter((result) => result.ok).length, 1);
  assert.equal(db.tables.student_fines.length, 1);
  assert.equal(db.tables.student_fines[0].imposed_by, ADMIN.userId);
  assert.equal(db.tables.ai_actions[0].status, "done");
  assert.equal((await cancelAction(ADMIN, { id })).ok, false);
});

test("an old, cancelled or someone else's preview changes nothing", async () => {
  const db = school();
  const input = { student_id: ALI, amount: 500, reason: "Late" };

  const old = await propose("impose_fine", input);
  db.tables.ai_actions[0].expires_at = new Date(Date.now() - 1000).toISOString();
  const late = await confirmAction(ADMIN, { id: old });
  assert.match(!late.ok ? late.error : "", /too long/);

  const cancelled = await propose("impose_fine", input);
  assert.ok((await cancelAction(ADMIN, { id: cancelled })).ok);
  assert.equal((await confirmAction(ADMIN, { id: cancelled })).ok, false);

  const foreign = await propose("impose_fine", input);
  assert.equal((await confirmAction(ADMIN_2, { id: foreign })).ok, false);
  for (const other of [ADMIN_2, TEACHER]) assert.equal((await cancelAction(other, { id: foreign })).ok, false);
  assert.equal((await confirmAction(TEACHER, { id: foreign })).ok, false);
  assert.equal(db.tables.ai_actions.at(-1)!.status, "proposed");

  db.tables.ai_settings[0].enabled = false;
  assert.equal((await confirmAction(ADMIN, { id: foreign })).ok, false);
  assert.equal(db.tables.student_fines, undefined);
});

test("a teacher decides only about their own requests, and n8n's are for admins", async () => {
  const db = school();
  const phone = await propose("update_my_profile", { phone: "0333" }, TEACHER);
  assert.equal((await confirmAction(ADMIN, { id: phone })).ok, false);
  assert.ok((await confirmAction(TEACHER, { id: phone })).ok);
  assert.equal(db.tables.profiles[0].phone, "0333");

  const result = await callTool(ADMIN, "impose_fine", { student_id: ALI, amount: 5, reason: "Late" }, { source: "webhook" });
  assert.ok(result.ok);
  const { action_id: id } = result.data as { action_id: string };
  assert.equal((await confirmAction(TEACHER, { id })).ok, false);
  assert.equal((await cancelAction(TEACHER, { id })).ok, false);
  // Their own request, but for a tool that teachers do not have.
  db.tables.ai_actions.at(-1)!.requested_by = TEACHER.userId;
  assert.equal((await confirmAction(TEACHER, { id })).ok, false);
  assert.equal(db.tables.student_fines, undefined);
});

test("what runs is what was previewed, and a failure is logged", async () => {
  const db = school();
  const id = await propose("impose_fine", { student_id: ALI, amount: 500, reason: "Late" });
  const confirm = confirmAction as (actor: Actor, input: object) => ReturnType<typeof confirmAction>;
  await confirm(ADMIN, { id, amount: 1, input: { amount: 1 } });
  assert.equal(db.tables.student_fines[0].amount, 500);

  const gone = await propose("update_subject", { id: SUBJECT, name: "Physics" });
  db.tables.subjects.length = 0;
  assert.equal((await confirmAction(ADMIN, { id: gone })).ok, false);
  assert.equal(db.tables.ai_actions[1].status, "failed");
  assert.equal(db.tables.ai_actions[1].error, "This record no longer exists.");
});

test("changing one field leaves every other field as it was", async () => {
  const db = school();
  const { phone, ...rest } = db.tables.students[0];
  assert.equal(phone, "0300");
  const id = await propose("update_student", { id: ALI, phone: "0333" });
  assert.deepEqual((db.tables.ai_actions[0].preview as { details: unknown }).details, [
    { label: "Phone", value: "0333", before: "0300" },
  ]);
  assert.ok((await confirmAction(ADMIN, { id })).ok);
  const saved = db.tables.students[0];
  assert.equal(saved.phone, "0333");
  for (const [field, value] of Object.entries(rest)) assert.deepEqual(saved[field], value, field);

  for (const [tool, table, input] of [
    ["update_vehicle", "vehicles", { id: BUS, monthly_fee: 1000 }],
    ["update_teacher", "teachers", { id: TEACHER_ID, salary: 55000 }],
    ["update_support_staff", "support_staff", { id: uuid(30), phone: "0322" }],
  ] as const) {
    const before = structuredClone(db.tables[table][0]);
    const result = await confirmAction(ADMIN, { id: await propose(tool, input) });
    assert.ok(result.ok, !result.ok ? `${tool}: ${result.error}` : "");
    for (const [field, value] of Object.entries(db.tables[table][0])) {
      if (field === "updated_at") continue;
      const expected = ({ ...before, ...input } as Record<string, unknown>)[field];
      if (expected !== undefined) assert.deepEqual(value, expected, `${tool}.${field}`);
    }
  }
  assert.equal(db.tables.profiles[0].full_name, "Hina Shah");
  assert.equal((await callTool(ADMIN, "update_student", { id: ALI }, chat)).ok, false);
});

test("an id that does not exist is refused before a preview is made", async () => {
  const db = school();
  for (const [name, input] of [
    ["impose_fine", { student_id: uuid(999), amount: 5, reason: "Late" }],
    ["delete_student", { id: uuid(999) }],
    ["update_student", { id: ALI, section_id: uuid(999) }],
    ["set_section_subjects", { section_id: SECTION, subject_ids: [SUBJECT, uuid(999)] }],
    ["mark_teacher_attendance", { date: "2026-12-19", entries: [{ teacher_id: uuid(999), status: "absent" }] }],
  ] as const) {
    const result = await callTool(ADMIN, name, input, chat);
    assert.match(!result.ok ? result.error : "", /There is no /, name);
  }
  assert.equal(db.tables.ai_actions, undefined);
});

test("the admin types a new teacher's password; it is never stored", async () => {
  const db = school();
  const id = await propose("create_teacher", { full_name: "Zain Raza", email: "zain@example.com", employee_id: "T9" });
  assert.match(JSON.stringify(await confirmAction(ADMIN, { id })), /at least 6 characters/);
  assert.equal(db.tables.ai_actions[0].status, "proposed");
  assert.ok((await confirmAction(ADMIN, { id, secret: "pass-word-9" })).ok);
  assert.equal(db.tables.teachers.at(-1)?.employee_id, "T9");
  assert.ok(!JSON.stringify(db.tables).includes("pass-word-9"));
});

test("all teachers are marked at once, with exceptions", async () => {
  const db = school();
  const id = await propose("mark_teacher_attendance", {
    date: "2026-12-19", everyone: "present", entries: [{ teacher_id: OTHER_TEACHER, status: "leave" }],
  });
  assert.equal((db.tables.ai_actions[0].preview as { items: string[] }).items.length, 2);
  assert.ok((await confirmAction(ADMIN, { id })).ok);
  assert.deepEqual(
    Object.fromEntries(db.tables.teacher_attendance.map((row) => [row.teacher_id, row.status])),
    { [TEACHER_ID]: "present", [OTHER_TEACHER]: "leave" }
  );
});

test("salaries are paid at the saved amount, once", async () => {
  const db = school({ salary_payments: [{ id: uuid(40), employee_type: "teacher", employee_id: OTHER_TEACHER, month: 12, year: 2026, total_amount: 60000 }] });
  const id = await propose("pay_salaries", {
    month: 12, year: 2026, everyone: true, employees: [{ employee_type: "teacher", employee_id: TEACHER_ID, bonus: 1000 }],
  });
  const preview = db.tables.ai_actions[0].preview as { details: { label: string; value: string }[]; warning: string };
  assert.equal(preview.details[2].value, "71,000");
  assert.match(preview.warning, /1 already paid/);
  assert.ok((await confirmAction(ADMIN, { id })).ok);
  assert.deepEqual(db.tables.salary_payments.slice(1).map((row) => row.total_amount).sort(), [20000, 51000]);
  assert.equal((await callTool(ADMIN, "pay_salaries", { month: 12, year: 2026, everyone: true }, chat)).ok, false);
});

// Personal details --------------------------------------------------------------------

test("the AI gets labels instead of personal details, and may use them back", async () => {
  const db = school();
  const mask = new Mask();
  const found = await callTool(ADMIN, "find_students", {}, { mask });
  const text = JSON.stringify(found);
  assert.match(text, /Student 1.*Student 2/);
  for (const secret of ["Ali Khan", "Sara Noor", "ali@example.com"]) assert.ok(!text.includes(secret), secret);
  const label = Object.keys(mask.names).find((key) => mask.names[key] === "Ali Khan")!;
  assert.equal(unmask(`${label} and Student 99`, mask.names), "Ali Khan and Student 99");

  const result = await callTool(ADMIN, "impose_fine", { student_id: ALI, amount: 5, reason: `${label} was late` }, { mask, ...chat });
  assert.ok(result.ok);
  assert.ok(!JSON.stringify(result).includes("Ali"));
  assert.equal((db.tables.ai_actions[0].input as { reason: string }).reason, "Ali Khan was late");

  // A later message keeps the same labels.
  const next = new Mask(structuredClone(mask.names));
  const again = JSON.stringify(await callTool(ADMIN, "find_students", { search: "Ali" }, { mask: next }));
  assert.ok(again.includes(label));
});

// Parents -----------------------------------------------------------------------------

test("a parent reaches only their own children", async () => {
  const marks = (id: number, student: string) => ({
    id: uuid(id), student_id: student, obtained_marks: 40, created_at: "2026-12-01",
    tests: { title: `Test of ${student}`, total_marks: 50, test_date: "2026-12-01", subjects: { name: "Maths" } },
  });
  school({
    test_marks: [marks(50, ALI), marks(51, SARA)],
    student_attendance: [
      { id: uuid(52), student_id: ALI, date: "2026-12-01", status: "present" },
      { id: uuid(53), student_id: ALI, date: "2026-12-02", status: "absent" },
      { id: uuid(54), student_id: SARA, date: "2026-12-02", status: "leave" },
    ],
  });
  const parent: Caller = { role: "parent", studentIds: [ALI] };
  const results = await callTool(parent, "get_child_results", {});
  assert.match(JSON.stringify(results), new RegExp(`Test of ${ALI}`));
  assert.ok(!JSON.stringify(results).includes(SARA));
  const days = await callTool(parent, "get_child_attendance", {});
  assert.deepEqual(days.ok && (days.data as { present_percent: number }).present_percent, 50);
  for (const tool of ["get_child_results", "get_child_attendance"]) {
    assert.equal((await callTool(parent, tool, { student_id: SARA })).ok, false);
    assert.equal((await callTool({ role: "parent", studentIds: [] }, tool, {})).ok, false);
    assert.equal((await callTool({ role: "parent", studentIds: [ALI, SARA] }, tool, {})).ok, false);
  }
});

// MCP ---------------------------------------------------------------------------------

test("our chats reach the tools through the MCP server inside the app", async () => {
  school();
  const { tools, close } = await openTools(ADMIN, { ...chat, documents: true });
  assert.deepEqual(Object.keys(tools).sort(), toolsFor("admin").map((tool) => tool.name).sort());
  const { jsonSchema } = tools.update_student.inputSchema as unknown as {
    jsonSchema: { properties: Record<string, object>; required: string[] };
  };
  assert.deepEqual(jsonSchema.required, ["id"]);
  assert.deepEqual(jsonSchema.properties.phone, { type: "string", maxLength: 50 });
  assert.ok(!JSON.stringify(tools.update_student.inputSchema).includes("default"));
  const options = { toolCallId: "1", messages: [], context: undefined };
  const answer = await tools.find_students.execute({ search: "Ali" }, options as never);
  assert.match(JSON.stringify(answer), /Ali Khan/);
  await close();
});

test("n8n reaches /api/mcp only with the right key, and only its own tools", async () => {
  const key = "key-for-tests-0123456789";
  const request = (method: string, params: object, authorization?: string) =>
    POST(new Request("http://localhost/api/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json", accept: "application/json, text/event-stream",
        ...(authorization && { authorization }),
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    }));
  const db = school({ integration_keys: [{ name: "n8n", key_hash: hashKey(key) }] });

  for (const wrong of [undefined, "Bearer wrong", `Basic ${key}`, "Bearer "]) {
    assert.equal((await request("tools/list", {}, wrong)).status, 401);
  }
  const listed = await (await request("tools/list", {}, `Bearer ${key}`)).json();
  assert.deepEqual(listed.result.tools.map((tool: { name: string }) => tool.name), ["get_school_info"]);
  const info = await (await request("tools/call", { name: "get_school_info", arguments: {} }, `Bearer ${key}`)).json();
  assert.match(JSON.stringify(info), /Autocampus/);
  const students = await (await request("tools/call", { name: "find_students", arguments: {} }, `Bearer ${key}`)).json();
  assert.equal(students.result.isError, true);
  assert.ok(!JSON.stringify(students).includes("Ali"));

  db.tables.ai_settings[0].enabled = false;
  assert.equal((await request("tools/list", {}, `Bearer ${key}`)).status, 403);
});
