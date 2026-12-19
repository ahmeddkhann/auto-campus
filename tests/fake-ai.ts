/**
 * Stand-ins for the five AI providers. They answer in each provider's own
 * format, so tests run the real libraries without a key or any cost.
 */
export type AiRequest = { host: string; key: string; body: Record<string, unknown> };
export type AiReply = { text?: string; tool?: { name: string; input: unknown } };

const USAGE = { input: 1000, output: 100 };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

export function fakeAi(
  reply: (request: AiRequest, n: number) => AiReply | { status: number }
) {
  const requests: AiRequest[] = [];

  async function other(url: URL, request: Request) {
    const entry: AiRequest = {
      host: url.hostname,
      key:
        request.headers.get("x-api-key") ??
        request.headers.get("authorization")?.replace("Bearer ", "") ??
        "",
      body: await request.json(),
    };
    const answer = reply(entry, requests.length);
    requests.push(entry);
    if ("status" in answer) {
      return json({ error: { message: `Bad key ${entry.key}`, type: "error" } }, answer.status);
    }
    const id = `call_${requests.length}`;
    const { text = "", tool } = answer;
    const model = entry.body.model;

    if (url.pathname.endsWith("/messages")) {
      return json({
        id: "msg_1", type: "message", role: "assistant", model,
        content: tool
          ? [{ type: "tool_use", id, name: tool.name, input: tool.input }]
          : [{ type: "text", text }],
        stop_reason: tool ? "tool_use" : "end_turn",
        stop_sequence: null,
        usage: { input_tokens: USAGE.input, output_tokens: USAGE.output },
      });
    }
    if (url.pathname.endsWith("/responses")) {
      return json({
        id: "resp_1", object: "response", created_at: 1, model, status: "completed",
        output: tool
          ? [{ type: "function_call", id: "fc_1", call_id: id, name: tool.name, arguments: JSON.stringify(tool.input), status: "completed" }]
          : [{ type: "message", id: "m_1", role: "assistant", status: "completed", content: [{ type: "output_text", text, annotations: [] }] }],
        usage: {
          input_tokens: USAGE.input, output_tokens: USAGE.output, total_tokens: 1100,
          input_tokens_details: { cached_tokens: 0 }, output_tokens_details: { reasoning_tokens: 0 },
        },
      });
    }
    return json({
      id: "c_1", object: "chat.completion", created: 1, model,
      choices: [{
        index: 0, finish_reason: tool ? "tool_calls" : "stop",
        message: {
          role: "assistant", content: tool ? null : text,
          ...(tool && {
            tool_calls: [{ id, type: "function", function: { name: tool.name, arguments: JSON.stringify(tool.input) } }],
          }),
        },
      }],
      usage: { prompt_tokens: USAGE.input, completion_tokens: USAGE.output, total_tokens: 1100 },
    });
  }

  return { requests, other };
}
