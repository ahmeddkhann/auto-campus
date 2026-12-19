import assert from "node:assert/strict";
import { test } from "node:test";

import { z } from "zod";

import { plainError, plainIssue } from "@/lib/utils/plain-messages";
import { feePaymentSchema } from "@/validations/fee";
import { processSalariesSchema } from "@/validations/salary";
import { createStudentSchema } from "@/validations/student";

const first = (schema: z.ZodType, value: unknown) =>
  plainIssue(schema.safeParse(value).error!.issues[0]);

const student = {
  full_name: "Ali Khan", email: "ali@example.com", roll_number: "1",
  section_id: "00000000-0000-4000-8000-000000000001",
};

test("form checks speak plain language", () => {
  assert.equal(first(createStudentSchema, { ...student, full_name: "A" }), "Name needs at least 2 characters.");
  assert.equal(first(createStudentSchema, { ...student, email: "ali" }), "Please enter a full email address, like name@example.com.");
  assert.equal(first(createStudentSchema, { ...student, section_id: "" }), "Please choose the section.");
  assert.equal(first(createStudentSchema, { ...student, roll_number: "" }), "Please fill in the roll number.");
  assert.equal(first(createStudentSchema, { ...student, full_name: null }), "Please check the name. It is empty or not filled in correctly.");
  assert.equal(
    first(feePaymentSchema, { student_fee_id: student.section_id, amount_paid: 0, payment_date: "2026-12-01" }),
    "Amount paid must be more than 0."
  );
  assert.match(first(z.object({ id: z.uuid() }), {}), /refresh the page/);
  assert.match(
    first(processSalariesSchema, { month: 1, year: 2026, entries: [{ employee_type: "teacher", employee_id: student.section_id, base_salary: -1 }] }),
    /^Row 1: Base salary must be 0 or more\.$/
  );
  // Our own messages stay as they are.
  assert.equal(first(z.object({ a: z.string({ error: "Pick a day" }) }), {}), "Pick a day");
});

test("database errors are never shown as they are", (t) => {
  t.mock.method(console, "error", () => {});
  const raw = 'insert or update on table "x" violates constraint "x_fkey"';
  for (const code of ["23505", "23503", "23514", "22P02", "42703", undefined]) {
    const shown = plainError({ message: raw, code });
    assert.doesNotMatch(shown, /constraint|table|_/);
  }
  assert.match(plainError({ message: "TypeError: fetch failed" }), /no connection/);
});
