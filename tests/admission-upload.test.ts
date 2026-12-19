import assert from "node:assert/strict";
import { test } from "node:test";

import { cleanUpAdmissionFiles } from "@/lib/storage/admission-files";
import { startAdmissionUpload, submitAdmission } from "@/lib/services/admissions";
import { fakeSupabase, uuid } from "@/tests/fake-supabase";

const VISITOR = "a".repeat(64);
const FOLDER = `admissions/waiting/${VISITOR}`;
const FORM = { student_name: "Hina", email: "Parent@Example.com", class_id: uuid(1) };
const PDF = { name: "birth.pdf", type: "application/pdf", size: 9 * 1024 * 1024 };

const waiting = (n: number, extension = "pdf") => `${FOLDER}/${uuid(n)}.${extension}`;
const errorOf = (result: { ok: boolean; error?: string }) => (result.ok ? "" : result.error ?? "");

test("a parent gets one address for each file, also for a 9 MB one", async () => {
  fakeSupabase();
  const result = await startAdmissionUpload(FORM, [PDF, { ...PDF, type: "image/png" }], VISITOR);
  assert.ok(result.ok);
  assert.equal(result.data.length, 2);
  assert.match(result.data[0].path, new RegExp(`^${FOLDER}/[0-9a-f-]{36}\\.pdf$`));
  assert.match(result.data[1].path, /\.png$/);
  assert.notEqual(result.data[0].path, result.data[1].path);
});

test("a wrong form or file gets no address", async () => {
  const db = fakeSupabase();
  const start = async (form: object, files: unknown) =>
    errorOf(await startAdmissionUpload({ ...FORM, ...form }, files, VISITOR));
  assert.match(await start({ email: "x" }, [PDF]), /full email address/);
  assert.match(await start({}, [{ ...PDF, size: 10 * 1024 * 1024 + 1 }]), /larger than 10 MB/);
  assert.match(await start({}, [{ ...PDF, type: "text/html" }]), /must be a JPG/);
  assert.match(await start({}, [{ ...PDF, type: "constructor" }]), /must be a JPG/);
  assert.match(await start({}, [PDF, PDF, PDF, PDF]), /at most 3/);
  assert.match(await start({}, "nonsense"), /Could not upload/);
  assert.equal(db.requests.length, 0);
});

test("somebody who sends many files without applying has to wait", async () => {
  const paths = Array.from({ length: 30 }, (_, n) => `documents/${waiting(n)}`);
  const files = Object.fromEntries(paths.map((path) => [path, "%PDF"]));
  fakeSupabase({}, { files });
  assert.match(errorOf(await startAdmissionUpload(FORM, [PDF], VISITOR)), /too many files/);
  assert.ok((await startAdmissionUpload(FORM, [PDF], "b".repeat(64))).ok);

  const before = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
  fakeSupabase({}, { files, fileDates: Object.fromEntries(paths.map((path) => [path, before])) });
  assert.ok((await startAdmissionUpload(FORM, [PDF], VISITOR)).ok);
});

test("sent files move to the application and are saved with it", async () => {
  const db = fakeSupabase({}, { files: { [`documents/${waiting(1)}`]: "%PDF-1.7 text" } });
  const sent = [{ path: waiting(1), name: "پیدائش.pdf" }];
  assert.ok((await submitAdmission(FORM, sent)).ok);
  const [row] = db.tables.admissions;
  assert.equal(row.email, "parent@example.com");
  const path = `admissions/${row.id}/1.pdf`;
  assert.deepEqual(row.documents, [{ path, name: "پیدائش.pdf", type: "application/pdf", size: 13 }]);
  assert.deepEqual(Object.keys(db.files), [`documents/${path}`]);

  // The same file cannot be used for another application.
  assert.match(errorOf(await submitAdmission(FORM, sent)), /Could not upload/);
  assert.equal(db.tables.admissions.length, 1);
});

test("an application without documents still works", async () => {
  const db = fakeSupabase();
  assert.ok((await submitAdmission(FORM, [])).ok);
  assert.equal(db.tables.admissions.length, 1);
  assert.deepEqual(db.requests.map(({ path }) => path.split("?")[0]), ["/rest/v1/admissions"]);
});

test("a refused application leaves no files and no row behind", async () => {
  const good = { [`documents/${waiting(1)}`]: "%PDF-1.7" };
  const sent = [1, 2].map((n) => ({ path: waiting(n), name: `${n}.pdf` }));

  const renamed = fakeSupabase({}, { files: { ...good, [`documents/${waiting(2)}`]: "<html>" } });
  assert.match(errorOf(await submitAdmission(FORM, sent)), /"2\.pdf" could not be opened/);
  assert.deepEqual([renamed.files, renamed.tables.admissions ?? []], [{}, []]);

  const missing = fakeSupabase({}, { files: good });
  assert.match(errorOf(await submitAdmission(FORM, sent)), /Could not upload/);
  assert.deepEqual([missing.files, missing.tables.admissions ?? []], [{}, []]);

  const notSaved = fakeSupabase({}, {
    files: good,
    failWhen: ({ path }) => (path.startsWith("/rest/v1/admissions") ? { message: "no" } : undefined),
  });
  assert.equal((await submitAdmission(FORM, sent.slice(0, 1))).ok, false);
  assert.deepEqual(notSaved.files, {});
});

test("only a file that waits here can be attached", async () => {
  const other = `admissions/${uuid(5)}/1.pdf`;
  const db = fakeSupabase({}, { files: { [`documents/${other}`]: "%PDF" } });
  for (const path of [other, `${FOLDER}/../../${uuid(5)}/1.pdf`, `${waiting(1)}/x`, waiting(1, "svg")]) {
    assert.match(errorOf(await submitAdmission(FORM, [{ path, name: "a.pdf" }])), /Could not upload/);
  }
  assert.equal(db.requests.length, 0);
});

test("the daily check deletes only old files that were never sent in", async () => {
  const keep = [`documents/${waiting(2)}`, `documents/admissions/${uuid(9)}/1.pdf`];
  const old = `documents/${waiting(1)}`;
  const longAgo = new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString();
  const db = fakeSupabase({}, {
    files: Object.fromEntries([old, ...keep].map((path) => [path, "%PDF"])),
    fileDates: { [old]: longAgo, [keep[1]]: longAgo },
  });
  await cleanUpAdmissionFiles();
  assert.deepEqual(Object.keys(db.files), keep);
});
