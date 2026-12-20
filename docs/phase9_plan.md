# Phase 9 Plan: AI Chat for Teachers

> Created: Dec 20, 2026 · Status: ⏳ Waiting for approval. Nothing is built yet

## Goal

A signed-in teacher gets an **"Ask AI"** button in the teacher panel. They write or ask in their own language, the AI looks things up in their own classes and prepares changes, and nothing is saved until the teacher presses **Confirm**.

Examples:

- "Which of my students are weak in Maths in 5-A?"
- "Create a 20 mark test on fractions for 5-A next Monday."
- "Everyone in 5-A is present today except Ali and Sara."
- "Fractions test: Ali 17, Sara 12, Bilal 9."
- "When was my last salary paid?"

## Decisions needed from you

| # | Question | My recommendation |
| - | -------- | ----------------- |
| 1 | Should it have its own on/off switch? | **Yes**, "Teacher chat" in Admin → AI. It starts off |
| 2 | May the AI prepare changes, or only answer questions? | **Both.** Every change needs the teacher's own Confirm, as in the admin chat |
| 3 | Which school documents may it answer from? | **Public ones only.** "Admin only" documents stay closed to teachers. A third kind, "Staff", can be added later for things like the leave policy |
| 4 | Can a whole new question paper be written inside the chat? | **No.** The chat points to Papers → New paper, which handles files, question types and marks. It can read, change, delete and save existing papers as tests |
| 5 | How many requests a day? | **The staff limit you already have** (200 per person unless you changed it), and the school's total limit |

## What a teacher can do with it

The 18 tools already exist, each built on the same function the screens use. Two small ones are new.

| Area | Look up | Change, after Confirm |
| --- | --- | --- |
| Classes and students | Own sections, subjects and students | – |
| Tests and exams | Own tests, exams and saved marks; weak students and topics | Create a test or exam, change a test, save marks |
| Papers | Own papers with questions | Change, delete, save as a test |
| Attendance | **New:** own attendance; **new:** attendance of the section they head | Mark students, only as the section's head teacher |
| Own details | Salary payments | Name and phone |
| School documents | Public ones, when documents are switched on | – |

### What it can never do

- See or change another teacher's tests, papers, marks or salary, or students outside their own sections.
- Use any admin tool: fees, admissions, staff, website, settings.
- Change passwords, logins or who can sign in.
- Confirm a change that an admin, another teacher or n8n asked for.

The server decides this from who is signed in. Nothing written in the chat can change it. A teacher who is switched off loses the chat at once.

## How it works

```
Ask AI (teacher panel) ─► /api/teacher-chat ─► teacher's tools ─► look up: answer
                                                              └─► change: preview ─► teacher presses Confirm ─► done
```

- **Same parts as the admin chat:** the window, streaming answers, preview cards, daily limits, usage and costs. The code both chats need moves to one shared place, so there is no second copy.
- **Privacy:** names, emails and phone numbers from the database go to the AI company as labels such as "Student 3". What a teacher types, and the questions in a paper, are sent as they are.
- **Confirm:** a preview can be confirmed for 15 minutes, once, and only by the teacher who asked.
- **You can check it:** teachers' requests appear under Admin → AI → AI requests with the teacher's name, and the cost under Usage.

## What I found in the code

1. **Confirm works for admins only today.** It will also accept a teacher, but only for that teacher's own request and only for a teacher tool.
2. **Previews for teachers need a check that is missing.** Some tools check whose section or student it is only when the change runs. Until then the preview could show names from another class to someone who has that class's internal id. No teacher can reach this today, because there is no teacher chat. I will fix it before the chat opens.
3. **The document search does not accept teachers yet.** It will, for Public documents only.

## Database change

One small file, `supabase_migration/phase9_teacher_chat.sql`, for you to review and run:

| Change | Used for |
| --- | --- |
| `ai_settings`: one new switch, off | "Teacher chat" |
| `ai_actions`: one more allowed source | Telling teachers' requests apart from the admin chat |

Until you run it, the teacher chat stays off and everything else keeps working.

## Steps

Each step gets its own commit.

### Step 1: Database, switch and safe Confirm

- Write the SQL file, add the switch to Admin → AI, and open Confirm and Cancel to teachers for their own requests.
- **Done when:** tests show a teacher cannot confirm or cancel anybody else's request, and an admin's Confirm works as before.

### Step 2: Tools

- Check the section, student, test and paper **before** a preview is made. Add the two attendance lookups and the document search for teachers.
- **Done when:** for every teacher tool, a test with another teacher's data is refused and shows no names.

### Step 3: The chat

- Move the shared chat code to one place, add the teacher's address and instructions, and put the button in the teacher panel in its green colour.
- **Done when:** the five examples above work in tests with a stand-in AI, the chat is refused to admins, parents and people who are switched off, and the admin chat's tests still pass.

### Step 4: Final checks and docs

- Try it in a browser with made-up data, on laptop and phone, in English and Urdu. Run all tests, lint and the production build. Update the docs.
- **Done when:** everything passes and the docs are up to date.

## What you need to do

1. Approve this plan, with your answers to the five questions.
2. Run the SQL file when step 1 is ready.
3. Switch on "Teacher chat" and try it with a test teacher. This needs a saved AI provider key.

**Not proven until then:** how well a real AI model picks the right tool and understands Urdu. No AI provider has been tried with this app yet, so I suggest trying the admin chat first.

## Not in this phase

| Left out | Why |
| --- | --- |
| Writing a new paper from a file inside the chat | Papers → New paper already does it |
| Sending messages to parents | Teachers have no such screen either |
| Deleting tests or exams | There is no such function in the app yet |
| Voice, and keeping old chats after the page closes | The admin chat does not have them either |
