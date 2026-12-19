import "server-only";

import { done, fail, invalid, type Actor } from "@/lib/services/core";
import { prepareAvatarChange, type AvatarChange } from "@/lib/storage/avatars";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { profileUpdateSchema } from "@/validations/profile";
import { plainError } from "@/lib/utils/plain-messages";

/** Changes the asking person's own name, phone, photo and password. */
export async function updateOwnProfile(
  actor: Actor,
  input: unknown,
  photo: AvatarChange = { file: null, remove: false }
) {
  const parsed = profileUpdateSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid profile data.");

  const admin = createSupabaseAdmin();
  const { data: current } = await admin
    .from("profiles")
    .select("avatar_url")
    .eq("id", actor.userId)
    .maybeSingle();

  const avatar = await prepareAvatarChange(
    photo,
    actor.userId,
    current?.avatar_url
  );
  if ("error" in avatar) return fail(avatar.error);

  const { error } = await admin
    .from("profiles")
    .update({
      full_name: parsed.data.full_name,
      phone: parsed.data.phone || null,
      ...(avatar.value !== undefined && { avatar_url: avatar.value }),
      updated_at: new Date().toISOString(),
    })
    .eq("id", actor.userId);
  if (error) {
    await avatar.rollback();
    return fail(plainError(error));
  }
  await avatar.commit();

  if (parsed.data.password) {
    const { error: passwordError } = await admin.auth.admin.updateUserById(
      actor.userId,
      { password: parsed.data.password }
    );
    if (passwordError) return fail(plainError(passwordError));
  }

  return done("Profile updated.", [
    `/${actor.role}/profile`,
    { layout: `/${actor.role}` },
  ]);
}
