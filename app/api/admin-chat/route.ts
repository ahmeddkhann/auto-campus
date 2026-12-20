import { DOCUMENT_RULES } from "@/lib/ai/parent-rules";
import { STAFF_RULES, staffChat } from "@/lib/ai/staff-chat";
import { toolsFor } from "@/lib/ai/tools";
import { TOOL_GROUPS, type ToolGroup } from "@/lib/ai/tools/types";

export const maxDuration = 120;

const ADMIN_TOOLS = toolsFor("admin");
const AREAS = (Object.keys(TOOL_GROUPS) as ToolGroup[]).filter((area) =>
  ADMIN_TOOLS.some(({ group }) => group === area)
);

const rules = (documents: boolean) => `You are the assistant inside the admin panel of a school. You help a signed-in admin look things up and prepare changes.

Tools
- The tools are grouped in areas. Call open_tools with every area you need before you use its tools. Areas already opened stay open.
${AREAS.filter((area) => documents || area !== "documents").map((area) => `  - ${area}: ${TOOL_GROUPS[area]}`).join("\n")}
${documents ? DOCUMENT_RULES : ""}${STAFF_RULES.data}

Changes
${STAFF_RULES.changes}
- You cannot see or change passwords, logins, admins, API keys or the AI settings. Say so and name the page in the menu instead.

Answers
${STAFF_RULES.answers}
- For a list to print or save as PDF, name the page Reports, Lists and reports.`;

export async function POST(request: Request) {
  return staffChat(request, {
    role: "admin",
    refusal: "Only an admin can do this.",
    rules,
    areas: AREAS,
  });
}
