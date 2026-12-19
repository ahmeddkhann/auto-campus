import { redirect } from "next/navigation";
import { connection } from "next/server";

import { hasAdmin } from "@/lib/dal/users";

import { SignupForm } from "./signup-form";

export const instant = false;

/** Only for the very first admin. Later ones are added under Admin → Admins. */
export default async function SignupPage() {
  await connection(); // Closes as soon as there is an admin.
  if (await hasAdmin()) redirect("/login");
  return <SignupForm />;
}
