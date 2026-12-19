# WhatsApp answers through n8n

n8n receives a parent's WhatsApp message, passes it to Autocampus, and sends the answer back. The AI, the student records and all the rules stay in Autocampus.

## Before you start

- Autocampus is online at an `https://` address. n8n cannot reach `localhost`.
- An n8n that Meta can reach, also over `https://`.
- A Meta developer app with WhatsApp and a WhatsApp Business number.
- In Autocampus, under **AI settings**: a provider key is saved, and **AI features** and **WhatsApp** are switched on.

## Set it up

1. In Autocampus, open **AI settings → WhatsApp through n8n** and press **Create key**. Copy the key; it is shown once.
2. In n8n, create a workflow and choose **Import from file**. Pick [`whatsapp-workflow.json`](./whatsapp-workflow.json).
3. Open **Ask Autocampus**:
   - Replace `YOUR-SCHOOL-SITE` in the address with your own.
   - Under *Header Auth*, create a credential with the name `Authorization` and the value `Bearer `, a space, and the key from step 1.
4. Open **WhatsApp Trigger** and create its credential with the App ID and App Secret of your Meta app.
5. Open **Send the reply** and create its credential with the access token and Business Account ID. Use a permanent token: the one Meta shows first stops working after a day.
6. Activate the workflow.

## Which parents get their child's results

Open the student in Autocampus, and enter the guardian's WhatsApp number under **Guardian contact**. Start with `+` and the country code, such as `+92 300 1234567`, and tick the box after checking that the number really is the guardian's. Every other number gets general school information only.

## Try it

| Do this | You should see |
| --- | --- |
| Send "How can I contact the school?" from any phone | The contact details from the website |
| Ask for results from a number that is not confirmed | A request to contact the office |
| Ask for results from a confirmed number | That child's results |
| Send a voice message | A reply that only text can be read |

Use a made-up student with your own number, so no real parent gets a test message.

## When something does not work

| In n8n | What it means |
| --- | --- |
| `401 Not allowed` | The key is wrong or was replaced. Create a new one and update the credential. |
| `409` | The same message is still being answered. n8n tries again by itself. |
| `reply` is empty | WhatsApp or AI is switched off in AI settings, or the message was a reaction. |
| The parent gets "I cannot answer right now" | The AI failed or a daily limit was reached. Use **Test all three models** in AI settings. |

Messages and answers are kept for 24 hours so the AI can follow the conversation. They are deleted when the next WhatsApp message after that arrives. The workflow is set not to keep its own copies in n8n.

## Other tools

`POST /api/webhooks/tools`, with the same key, lets other n8n workflows use a tool:

```json
{ "tool": "get_child_attendance", "input": { "from": "2026-12-01" }, "phone": "923001234567" }
```

- **No tool is allowed yet.** Each one has to be added by name in `lib/ai/webhook-tools.ts`.
- A tool about a child needs `phone`. It must be a confirmed guardian's number, and only that guardian's children can be read.
- A tool that changes something saves nothing by itself. It waits up to 24 hours for an admin in the AI action log, and an email goes to `ADMIN_NOTIFY_EMAIL`. Without that setting no email is sent.
