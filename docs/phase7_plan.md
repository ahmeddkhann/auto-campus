# Phase 7 Plan: AI Features

> Created: Dec 16, 2026 · Updated: Dec 16, 2026 (shared functions, MCP tools, five providers, WhatsApp through n8n), Dec 19, 2026 (decisions approved, step 1) · Status: ✅ Built; needs a provider key, n8n and a live test · Covers the 7 features in [`AI_Features.md`](./AI_Features.md)

## Goal

Work the software does by hand can also be done by an AI agent, using the same code. The admin picks the AI provider and model, adds the key, and switches AI on or off in the admin panel. With AI off, everything works by hand exactly as it does today.

The AI never invents a figure, never changes data without a person confirming it, and never shows one family another family's data.

## What has been decided

| Topic | Decision |
| --- | --- |
| Code | Each piece of work is **one function**. The admin and teacher screens call it, and so do the AI tools. No second copy |
| Tools | The AI works through **MCP tools**, which cover the work the software does |
| Providers | **Grok, OpenAI, Claude, DeepSeek and OpenRouter**, with three models each: Basic, Medium and Good |
| API key | The admin adds it in the admin panel, not in a server file |
| Switches | AI features, parent chat and admin chat |
| WhatsApp | The app never connects to WhatsApp. **n8n passes messages** between WhatsApp and our site, and our site runs the AI |
| Webhooks | n8n can also call chosen tools directly. The list of tools will come later |

## Where we are

| Already there | Missing |
| --- | --- |
| About 50 admin and teacher actions with permission checks | The work is written inside the form handlers, so only a form can use it |
| Queries for attendance, fees, salaries, maintenance, fines, scholarships and marks | Tools that let an AI use them |
| `ai_settings` table with a global on/off | Provider, model, key and the other switches. No app code uses AI yet |
| Login protection for the admin and teacher pages | That protection skips `/api`, so every new API address must check its caller itself |
| Email sending (login codes, welcome emails) | A fee reminder email |
| Private document storage for admissions | Storage for teachers' study material |

### Things to know first

1. **Weak topics cannot be found today.** Tests have no topic, and exam marks are per subject only. Once tests have a topic, the AI can work from tests created after that. Until then the teacher types the topic.
2. **Parents have no confirmed contact on file.** A student has one optional email and one phone, and nothing says either belongs to a parent. Website chat, WhatsApp and fee reminders all need this.
3. **"Age fits" and "class capacity" cannot be checked.** Classes have no age range and sections have no size limit.
4. **"Generate fees for class 5" is not possible yet.** Fee generation always covers every active student. It needs a class filter.
5. **Approving an applicant needs a section and roll number.** The app has to suggest both; the admin can change them.
6. **The database is nearly empty** (1 student, 1 teacher, no marks, attendance or fees), so there is nothing to test the AI on yet.

## How it works

```
Admin / teacher screens ──► form handler ─────────────┐
                                                      ▼
Admin chat ───────┐                            SHARED FUNCTIONS ──► database
Website chat ─────┼─► our AI agent ─► MCP tools ─────►▲
WhatsApp ─► n8n ──┘   (provider and        ▲
                       model chosen        │
                       by the admin)  n8n tool webhooks
```

### One function, many callers

- Each function takes plain values and **who is asking** (admin, teacher, parent or automation). It checks permission and input, does the work and returns a result.
- Form handlers become thin: read the form, call the function, show the message.
- A tool is a short entry: name, description, inputs, who may use it, whether it reads or changes data, and the function it calls.
- All tools sit in one list. The MCP server, our own chats and the n8n webhooks all read that list, so a tool is written once.
- Our own chats use the MCP server inside the app. n8n reaches it at `/api/mcp`.
- Each caller sees only its own tools. A parent's chat is never even told that the admin tools exist.

### Providers and models

We use one library, the AI SDK, which has packages for all five providers and works with our versions of Next.js and Zod. The rest of the app asks for "the chosen model" and never needs to know which provider it is.

The models live in one file. Adding or replacing one is a one-line change there. Proposed list, checked Dec 19, 2026, with prices per million tokens read / written:

| Provider | Basic | Medium | Good |
| --- | --- | --- | --- |
| Claude | `claude-haiku-5-5` · $0.10 / $0.50 | `claude-sonnet-5-5` · $2 / $10 | `claude-opus-5-5` · $4 / $20 |
| OpenAI | `gpt-6-luna` · $0.10 / $0.50 | `gpt-6.1-terra` · $1 / $5 | `gpt-6.2-sol` · $2 / $10 |
| Grok | `grok-4.3` · $1.25 / $2.50 | `grok-4.5` · $2 / $6 | `grok-4.7` · $2 / $6 |
| DeepSeek | `deepseek-flash` · $0.15 / $0.60 | `deepseek-flash` with deeper thinking · same price, more tokens | `deepseek-v4-pro` · $0.66 / $1.98 |
| OpenRouter | `qwen/qwen3.8-flash` · $0.15 / $0.47 | `google/gemini-4-hydrogen` · $1.50 / $7.50 | `google/gemini-4-carbon` · $4 / $20 |
| Groq (added Dec 21, 2026) | `openai/gpt-oss-20b` · $0.17 / $0.36 | `openai/gpt-oss-120b` · $0.33 / $0.71 | `openai/gpt-oss-120b` with deeper thinking · same price, more tokens |

- **DeepSeek offers only two models**, so its Medium is the Basic model set to think longer. DeepSeek charges double at busy hours.
- **OpenAI has a stronger model**, `gpt-6.3-astra`, at $8 / $40. It can replace `gpt-6.2-sol` if needed.
- **OpenRouter** sells models from many companies. The list uses Qwen and Google because the other four are already covered.
- **Not every model can read PDFs.** Claude can. DeepSeek does not list it, and Grok's model page does not say. Each model is marked with what it can do, and the paper generator explains when the chosen model cannot read the file.
- All 15 options are tested with real tool calls before they appear in the panel.

### Admin → AI settings

| Setting | What it does |
| --- | --- |
| **AI features** | The main switch. Off means no AI anywhere, and all work is done by hand |
| **Parent chat** | Shows the chat button on the public website |
| **Admin chat** | Shows the assistant in the admin panel |
| **WhatsApp** | Accepts messages from n8n (decision 1) |
| **Provider and model** | Pick a provider, paste its key, pick Basic, Medium or Good |
| **Usage** | Estimated cost this month and daily limits |

- A key can be saved for each provider; one provider is active at a time.
- The key is tested before it is saved, stored encrypted, and never shown again except its last 4 characters. One secret on the server, `AI_KEYS_SECRET`, unlocks the stored keys.
- If the provider fails, the app shows an error. It does not switch to another provider by itself, because that would send student data to a company the admin did not choose.

### WhatsApp through n8n

1. A parent sends a WhatsApp message and n8n receives it.
2. n8n sends our site the message, its ID and the sender's number, taken straight from WhatsApp.
3. Our site checks n8n's secret key, matches the number to a **confirmed guardian phone**, and runs the agent with parent tools only.
4. Our site returns the answer, and n8n sends it on WhatsApp.

- If the number matches more than one child, the agent asks which one. An unknown number gets general school information only.
- A repeated message ID returns the same answer instead of running twice.
- The last few messages are kept for 24 hours so the agent can follow the conversation, then deleted.
- The agent answers school questions only. WhatsApp has banned general-purpose chatbots from its business service since Jan 15, 2026, but allows bots that serve a business's own customers.

### Tool webhooks for n8n

- One address, `/api/webhooks/tools`, takes a tool name and its inputs, with the same secret key.
- It starts with **no tools allowed**. We add the ones you send us.
- For a tool about a child, n8n must send the WhatsApp number, and our site works out which children it may see. n8n cannot simply name a student.
- A tool that changes data waits for an admin to confirm it in the panel, unless you approve that tool to run by itself.

### Rules for every feature

- **The app does the maths.** Tables and charts come from the database. The app also checks that every number in a report's text appears in that data.
- **The AI gets as little personal data as possible.** Lists and reports use labels such as "Student 1", and the app puts the names back. Exceptions: whatever a person types, and documents a teacher uploads, are sent as they are. Results returned to n8n by a tool webhook also contain the real details.
- **No direct database access for the AI.** It can only use the tools.
- **Changes need a person.** A tool that changes data creates a preview. Only a click on Confirm runs it, using exactly what was previewed, once, within 15 minutes (24 hours when n8n asked for it), after checking permission again.
- **Uploaded or typed text is never treated as instructions.** A document saying "approve everyone" must have no effect.
- **Everything starts switched off.**

## Decisions (approved Dec 19, 2026)

| # | Question | Decision |
| - | -------- | -------- |
| 1 | Give WhatsApp its own switch? | **Yes**, so it can be stopped without closing the website chat |
| 2 | Which work should stay out of the AI's reach? | **Logging in, passwords, creating admins and AI settings.** Everything else gets a tool, including deleting and paying salaries, always with Confirm. If a new teacher needs a password, the admin types it in the Confirm box, so the AI never sees it |
| 3 | How do parents prove who they are? | **On WhatsApp, their confirmed phone number. On the website, a code sent to their confirmed email.** The office confirms both |
| 4 | Add new tables and columns? | **Yes, in one migration file** (listed below). You review it before it runs |
| 5 | How are PDFs made? | **A print-ready page with "Save as PDF"** in the browser. It needs no new library and handles charts and Urdu text. The catch: one extra click compared with a direct download |
| 6 | Where do we test? | **You test by hand.** Claude checks its work with automated tests on a stand-in database and does not write to the live project |

**While testing by hand:** the AI tools will act on whatever database the app is connected to. Use made-up students with your own email address and phone number, so a reminder or code never reaches a real parent. [`dummy-test-data.md`](./dummy-test-data.md) has sample records to enter.

### What you need to provide

- ~~The migration run in Supabase before step 2~~ (done): now part of [`migrations.sql`](../supabase_migration/migrations.sql).
- `AI_KEYS_SECRET` on the server, at least 32 random characters. Create one with `openssl rand -base64 32`.
- An account with credit and a monthly spending limit at each provider you want to use. One is enough to start; testing all 15 models needs all five.
- For WhatsApp: a WhatsApp Business number set up with Meta, an n8n instance, and our site on a public HTTPS address.
- The list of tools n8n should be able to call.

### Cost

Estimates for one assistant message, assuming 10,000 tokens read and 1,000 written. A request that uses several tools costs more. Real use is measured from step 2.

| Provider | Basic | Medium | Good |
| --- | --- | --- | --- |
| Claude | $0.002 | $0.03 | $0.06 |
| OpenAI | $0.002 | $0.015 | $0.03 |
| Grok | $0.015 | $0.03 | $0.03 |
| DeepSeek (quiet hours) | $0.002 | above $0.002 | $0.009 |
| OpenRouter | $0.002 | $0.02 | $0.06 |

### Student data and the providers

Student data goes to whichever provider the admin picks, and each has its own rules on storing data and using it for training. Before real data is used, the school should read the chosen provider's terms, confirm it may send student data to an outside company, and tell parents. Check DeepSeek (a company in China) and OpenRouter (which passes requests on to other companies) with extra care. The settings page will show a short reminder when a provider is picked.

## Database changes

| Change | Used for |
| --- | --- |
| `ai_settings`: provider, model level, admin chat and WhatsApp switches, daily limits | All |
| New `ai_provider_keys`: one encrypted key per provider | All |
| New `ai_usage`: who, which feature, provider, model, size and cost (no message text) | All |
| New `ai_actions`: the proposed action, its exact details, status, who confirmed it and the result | Every tool that changes data |
| New `integration_keys`: n8n's secret key, stored hashed | WhatsApp, webhooks |
| New `whatsapp_messages`: message ID, text and answer, deleted after 24 hours | WhatsApp |
| New `parent_verifications`: hashed code, attempts, lockout and chat session | Website chat |
| New `generated_papers`: questions, answers, marks and source, owned by one teacher | Tests and papers |
| `students`: guardian email and phone, and when each was confirmed | Website chat, WhatsApp, reminders |
| `tests.topic` | Weak-topic tests |
| `classes` minimum and maximum age; `sections.capacity` | Admission review |
| Private storage bucket for study material | Paper generator |

These only add to the database, so existing screens keep working. `ai_settings.chatbot_enabled` becomes the parent chat switch. New tables are readable by the server only.

## Steps

Each step works on its own and gets its own commit or commits.

### Step 1: Shared functions ✅

- Write the migration, for you to review and run.
- Move the work out of the form handlers into shared functions, one area at a time (students, fees, attendance and so on), with a commit per area.
- No AI and no visible change in this step.
- **Done when:** every screen behaves as before, tests cover each area, and no form handler reads or writes the database itself. Login stays as it is.
- **Result:** the shared functions are in `lib/services/`. Old and new handlers were compared in 1,391 runs, including failed requests and wrong roles. The only difference is deliberate: deleting a teacher now stops if their record cannot be deleted, instead of also trying to delete their profile and login.

### Step 2: AI settings and providers ✅

- Build Admin → AI settings with the switches, provider, key, model, limits and usage.
- Connect all five providers and test each model with a tool call.
- **Done when:** the admin can change provider and model without a code change, a wrong key is refused, and switching AI off blocks every AI request.
- **Result:** the page is Admin → AI. The code is in `lib/ai/` and `lib/services/ai-settings.ts`. Tests run the real provider libraries against stand-in replies. Real keys have not been tried yet: use **Test all three models** on the page for each provider. That test and saving a key send one fixed sentence and no school data, so they also work while AI is off.

### Step 3: Tools and MCP server ✅

- Build the tool list on top of the shared functions, and the MCP server that offers it.
- Build the preview, Confirm and log steps used by every tool that changes data.
- **Done when:** a test fails if an action has neither a tool nor a place on the approved exceptions list, and each role sees only its own tools.
- **Result:** the tools are in `lib/ai/tools/`, and the MCP server in `lib/ai/mcp.ts` offers them inside the app and at `/api/mcp`. Admins have over 60 tools. Names, phone numbers, emails and addresses reach the AI as labels such as "Student 1" (`lib/ai/mask.ts`). Admin → AI → Action log shows everything the AI asked to change. n8n's key is made in step 9, so `/api/mcp` refuses everyone until then.

### Step 4: Reports (features 7 and 5) ✅

- Build the shared print layout with the school's name and logo.
- **Financial report** for a month, term (chosen dates) or year: fees and fines collected, salaries, maintenance, outstanding fees, scholarships, and profit or loss, with tables, charts and a short AI summary.
- **Lists and reports:** the admin types a request, the AI picks the tools and filters, and the app shows the filters it used.
- **Done when:** every total matches a hand check, both list examples in `AI_Features.md` return the right people, and a request we don't support says so instead of guessing.
- **Result:** Admin → Reports has the financial report and "Lists and reports". The financial report works with AI off; its summary is written only when someone presses the button. The app works out every figure, and text with a figure that is not in the data is refused (`lib/reports/commentary.ts`). For lists, the AI only picks one of the eight lists in `lib/reports/lists.ts` and its filters. Terms are not stored, so their dates are typed in. "Save as PDF or print" uses the shared layout in `components/reports/print-sheet.tsx`.

### Step 5: Tests and papers (features 1 and 2) ✅

- Add a topic to the test form.
- **Test generator:** for a whole class, or for weak students on the topics they struggle with.
- **Paper generator:** from an uploaded PDF, JPG, PNG or plain text file, in private storage, with a chosen mix of multiple choice, short and long questions.
- The teacher edits the questions, prints the paper and a separate answer key, and can save it as a normal test.
- **Done when:** marks add up to the chosen total, a teacher cannot reach another teacher's sections or papers, and a document containing hidden instructions does not change the result.
- **Result:** Teacher → Papers. The teacher sets how many questions of each type and the marks for each; the app gives the marks, so the total is always right (`lib/papers/`). "Weak students" are those below 50% in the teacher's own tests and exams, and the AI gets only the topics. The page offers only the file types the chosen model can read. Once a paper is saved as a test, its total cannot change. Admins have no screen for papers or study material.

### Step 6: Admission review (feature 6) ✅

- Add age ranges to classes and capacity to sections.
- The admin writes the rules. The AI suggests approve, reject or needs a human look, with a reason for each applicant.
- The AI receives age, class applied for, previous school and which documents are attached. It does not receive name, gender or the documents themselves, because a birth certificate can show religion. Rules based on such traits are refused.
- The app suggests a section and roll number. The admin changes what they like, then confirms.
- **Done when:** nothing changes before Confirm, and approving creates the same student record as today's approve button.
- **Result:** Admissions → Review with AI. Ages and places are set under Classes. The app itself checks the ages of the class and the free places, whatever the AI says, and sends only the kind of each document because a file name can hold the child's name. Confirm uses the same tools and functions as the buttons, and every decision is in the action log. Two approvals at the same moment can no longer make two students.

### Step 7: Admin chat (feature 4) ✅

- A chat panel in the admin area that can use all the admin tools.
- Add the class filter to fee generation, the guardian contact fields and the fee reminder email.
- Reminders go out in batches with a limit per run. The result is saved per parent, so a retry never emails anyone twice. Students without a confirmed guardian email are listed as skipped.
- **Done when:** all four examples in `AI_Features.md` work, and a double click or an expired preview changes nothing.
- **Result:** "Ask AI" in the corner of every admin page, only while the admin chat is switched on. The AI sees labels instead of names, and loads its tools one area at a time. Fee generation has a class filter. The guardian's email and phone are on the student's page, and a changed one has to be confirmed again. Finance → Fee reminders sends the same reminders by hand: one email per parent, at most 50 parents per run, and at most once a week for the same fee. This needs one more SQL file: `supabase_migration/migrations.sql`.

### Step 8: Parent chat on the website (feature 3) ✅

- General questions (admissions, contact details) are answered without verification, from the website settings.
- For a child's results or attendance, the parent enters the roll number and the emailed code. The reply is the same whether or not the roll number exists.
- The code lasts 10 minutes and allows 5 tries, then locks for an hour. Codes sent per roll number and per visitor are limited too. These codes are separate from staff login codes.
- The server fixes which student the chat can see. The AI cannot change it.
- **Done when:** attempts to see another student, guess codes or change data all fail.
- **Result:** "Ask us" in the corner of every public page, in the school's colours, only while the parent chat is switched on. The roll number is looked up after the reply was sent, so neither the words nor the time show whether a student exists. At most 3 codes per student and 10 per visitor an hour. A guardian stays signed in for an hour, for that one student, and a changed guardian email ends it at once. AI settings lists roll numbers that several students share.

### Step 9: WhatsApp and n8n webhooks ✅

- Create and replace n8n's secret key in AI settings.
- Build the WhatsApp message address and the tool webhook, then add the tools you send us.
- Provide a ready n8n workflow to import, with setup notes.
- **Done when:** a real WhatsApp message gets the right answer, and a wrong key, unknown number, repeated message or tool that is not allowed gives nothing away.
- **Result:** The key is made under AI settings, shown once, and only its hash is kept. [`n8n/whatsapp-workflow.json`](./n8n/whatsapp-workflow.json) can be imported into n8n; the steps are in [`n8n/setup.md`](./n8n/setup.md). The tool webhook works but allows no tool yet. Tested with made-up messages in Meta's format, **not yet with a real WhatsApp number or a running n8n**.
- **Changes asked for by n8n** wait 24 hours for an admin, who gets an email at `ADMIN_NOTIFY_EMAIL` (decided 2026-12-20).

### Step 10: Check and document ✅

- Automated tests for totals, the number check, permissions, Confirm, lockout and webhooks.
- Screens checked at 390px, 768px and 1440px, in light and dark mode.
- Run the migration on the live project with your approval, then switch features on one at a time.
- Update `progress.md`, `plan.md` and `technical_report.md`.
- **Result:** All automated tests, the type check, lint and the production build pass. The Phase 7 pages were viewed with made-up data at the three widths in both modes. **Still open:** the main migration is on the live project, but `supabase_migration/migrations.sql` has to be run, and no real AI provider has been tried yet.

## Left out on purpose

| Item | Why |
| --- | --- |
| Connecting the app to WhatsApp directly | n8n does this |
| Running the AI inside n8n | It would need its own key and ignore the admin's provider and switches |
| A chat for teachers | Not requested. The teacher tools will exist, so it can be added later |
| Sending WhatsApp messages first, such as fee reminders | Needs message templates approved by Meta. Reminders go by email for now |
| Reading admission documents with AI | Shows religion and other private details |
| Word files for the paper generator | Save as PDF first; avoids another library |

## Risks

| Risk | How we handle it |
| --- | --- |
| Moving about 50 actions breaks something that works today | One area per commit, tests for each, and no change in behaviour in step 1 |
| Cheaper models pick the wrong tool or misread a request | Every change needs Confirm. All 15 options are tested, and one that fails is replaced or left out |
| Giving the AI every tool at once makes it slower and less accurate | Tools are grouped by area, and the agent loads the group it needs |
| Providers retire or rename models | One file to update, and a clear message to the admin if a model stops working |
| Someone steals n8n's secret key | It reaches parent tools and approved webhooks only, and the admin can replace it at once |
| A guardian's phone number changes hands | The office confirms numbers and can remove one; answers stop straight away |
| Losing `AI_KEYS_SECRET` | Saved keys can no longer be read. The admin enters them again |
| Someone runs up the bill through the public chat or WhatsApp | Limits per person and per day, plus the spending limit at the provider |
| Two students share a roll number | The database does not prevent it today. Website verification refuses a duplicate and shows it to the admin |
| AI answers are slow (seconds, not instant) | Show text as it arrives on the website; tables appear straight away. WhatsApp sends one complete answer |
