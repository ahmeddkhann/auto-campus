import { answerChat, readChat, refuseChat } from "@/lib/ai/chat";
import { namesIn } from "@/lib/ai/chat-message";
import { Mask } from "@/lib/ai/mask";
import { openTools } from "@/lib/ai/mcp";
import { openAi } from "@/lib/ai/open";
import { parentRules } from "@/lib/ai/parent-rules";
import type { Caller } from "@/lib/ai/tools/types";
import { getParentStudent, getVisitorHash } from "@/lib/auth/parent";

export const maxDuration = 120;

/** Open to everyone. Only the session cookie decides which student is visible. */
export async function POST(request: Request) {
  try {
    const chat = await readChat(request, { isPublic: true });
    const ai = await openAi("parent_chat", { visitorHash: await getVisitorHash() });
    const studentId = await getParentStudent();
    const caller: Caller = studentId
      ? { role: "parent", studentIds: [studentId] }
      : { role: "visitor" };
    const mask = new Mask(namesIn(chat));
    const { tools, close } = await openTools(caller, { mask, documents: ai.documents });

    return await answerChat({
      chat,
      ai,
      mask,
      tools,
      instructions: parentRules({
        documents: ai.documents,
        children: studentId ? 1 : 0,
        howToVerify:
          'press "Ask about my child" at the top of this chat. The school sends a code to the guardian\'s email.',
      }),
      signal: request.signal,
      close,
    });
  } catch (error) {
    return refuseChat(error);
  }
}
