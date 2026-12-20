import "server-only";

import { sendTeacherWelcomeEmail } from "@/lib/auth/mail";
import { getSchoolName } from "@/lib/dal/settings";
import { createAccount } from "@/lib/services/accounts";
import {
  done,
  fail,
  invalid,
  requireRole,
  rowId,
  type Actor,
} from "@/lib/services/core";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import {
  createTeacherSchema,
  updateTeacherSchema,
} from "@/validations/teacher";
import { plainError } from "@/lib/utils/plain-messages";

export async function createTeacher(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = createTeacherSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid teacher data.");

  const email = parsed.data.email.toLowerCase();
  const account = await createAccount("teacher", { ...parsed.data, email });
  if ("error" in account) return fail(account.error);

  const admin = createSupabaseAdmin();
  const { error } = await admin.from("teachers").insert({
    profile_id: account.id,
    employee_id: parsed.data.employee_id,
    qualification: parsed.data.qualification || null,
    salary: parsed.data.salary,
  });
  if (error) {
    await admin.auth.admin.deleteUser(account.id);
    return fail(plainError(error));
  }

  try {
    await sendTeacherWelcomeEmail({
      to: email,
      fullName: parsed.data.full_name,
      password: parsed.data.password,
      schoolName: await getSchoolName(),
    });
  } catch (mailError) {
    console.error("Could not send teacher welcome email:", mailError);
  }

  return done("Teacher created.", ["/admin/teachers"]);
}

export async function updateTeacher(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = updateTeacherSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid teacher data.");

  const admin = createSupabaseAdmin();
  const { data: teacher, error: fetchError } = await admin
    .from("teachers")
    .select("id, profile_id")
    .eq("id", parsed.data.id)
    .maybeSingle();
  if (fetchError || !teacher) return fail("Teacher not found.");

  const { error: teacherError } = await admin
    .from("teachers")
    .update({
      employee_id: parsed.data.employee_id,
      qualification: parsed.data.qualification || null,
      salary: parsed.data.salary,
      updated_at: new Date().toISOString(),
    })
    .eq("id", teacher.id);
  if (teacherError) return fail(plainError(teacherError));

  const { error: profileError } = await admin
    .from("profiles")
    .update({
      full_name: parsed.data.full_name,
      phone: parsed.data.phone || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", teacher.profile_id);
  if (profileError) return fail(plainError(profileError));

  if (parsed.data.password) {
    const { error: passwordError } = await admin.auth.admin.updateUserById(
      teacher.profile_id,
      { password: parsed.data.password }
    );
    if (passwordError) return fail(plainError(passwordError));
  }

  return done("Teacher updated.", [
    "/admin/teachers",
    `/admin/teachers/${teacher.id}`,
  ]);
}

export async function deleteTeacher(actor: Actor, input: { id: unknown }) {
  requireRole(actor, "admin");
  const id = rowId(input);
  if (!id) return fail("Teacher not found.");

  const admin = createSupabaseAdmin();
  // One step in the database: when it is refused, no assignment is lost.
  const { data: login, error } = await admin.rpc("delete_teacher", {
    p_teacher: id,
  });
  if (error) return fail(plainError(error));
  if (!login) return fail("Teacher not found.");

  const pages = ["/admin/teachers"];
  const { error: loginError } = await admin.auth.admin.deleteUser(login);
  if (loginError) {
    console.error("Could not delete the login:", loginError.message);
    return fail(
      "The teacher was deleted and can no longer sign in, but their email address could not be freed for a new account.",
      pages
    );
  }

  return done("Teacher deleted.", pages);
}
