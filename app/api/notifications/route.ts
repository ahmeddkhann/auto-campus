import { getTeacherIdForAuth, verifySession } from "@/lib/dal/auth";
import {
  listAdminNotifications,
  listTeacherNotifications,
} from "@/lib/dal/notifications";

/** The login check does not cover /api, so the person is checked here. */
export async function GET() {
  // Outside the try: this also tells Next.js not to run it during the build.
  const { user, profile } = await verifySession();
  try {
    if (profile && user.role === "admin") {
      return Response.json(await listAdminNotifications());
    }
    const teacherId =
      profile && user.role === "teacher" ? await getTeacherIdForAuth() : null;
    if (!teacherId) {
      return Response.json({ error: "Not allowed." }, { status: 403 });
    }
    return Response.json(await listTeacherNotifications(teacherId, profile!.id));
  } catch (error) {
    console.error("Reading the notifications failed:", error);
    return Response.json({ error: "Something went wrong." }, { status: 500 });
  }
}
