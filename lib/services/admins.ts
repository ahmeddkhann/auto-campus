import "server-only";

import { sendAdminWelcomeEmail } from "@/lib/auth/mail";
import { getSchoolName } from "@/lib/dal/settings";
import { createAccount } from "@/lib/services/accounts";
import {
  done,
  fail,
  invalid,
  requireRole,
  type Actor,
} from "@/lib/services/core";
import { createAdminSchema } from "@/validations/admin";

/** Never offered to the AI (see docs/phase7_plan.md). */
export async function createAdmin(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = createAdminSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid admin data.");

  const email = parsed.data.email.toLowerCase();
  const account = await createAccount("admin", { ...parsed.data, email });
  if ("error" in account) return fail(account.error);

  try {
    await sendAdminWelcomeEmail({
      to: email,
      fullName: parsed.data.full_name,
      password: parsed.data.password,
      schoolName: await getSchoolName(),
    });
  } catch (error) {
    console.error("Could not send admin welcome email:", error);
  }

  return done("Admin created.", ["/admin/admins"]);
}
