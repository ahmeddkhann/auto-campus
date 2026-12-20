# Phase 9 Plan: AI Chat for Teachers

> Created: Dec 20, 2026 · Status: ✅ Approved and built Dec 20, 2026. Still to do: run the SQL file, and try it with a real AI provider

## Goal

A signed-in teacher gets an **"Ask AI"** button in the teacher panel. They write or ask in their own language, the AI looks things up in their own classes and prepares changes, and nothing is saved until the teacher presses **Confirm**.

Examples:

- "Which of my students are weak in Maths in 5-A?"
- "Create a 20 mark test on fractions for 5-A next Monday."
- "Everyone in 5-A is present today except Ali and Sara."
- "Fractions test: Ali 17, Sara 12, Bilal 9."
- "When was my last salary paid?"

## Decisions

| # | Question | Decision |
| - | -------- | -------- |
| 1 | Its own on/off switch? | **No**, not in the admin panel either. The chat is there whenever the admin has AI switched on and has chosen a provider |
| 2 | Only answers, or changes too? | **Both.** Every change needs the teacher's own Confirm |
| 3 | Which documents may it answer from? | **The teacher's own documents and the Public school documents.** Never "Admin only" ones, and never another teacher's |
| 4 | Can a new paper be written inside the chat? | **Yes**, from a topic, for weak students, or from one of the teacher's own documents |
| 5 | How many requests a day? | **The staff limit that already exists**, and the school's total limit |

## What a teacher can do with it

18 tools already exist, each built on the same function the screens use. Five are added.

| Area | Look up | Change, after Confirm |
| --- | --- | --- |
| Classes and students | Own sections, subjects and students | – |
| Tests and exams | Own tests, exams and saved marks; weak students and topics | Create a test or exam, change a test, save marks |
| Papers | Own papers with questions | **New:** write a paper; change, delete, save as a test |
| Attendance | **New:** own attendance; **new:** attendance of the section they head | Mark students, only as the section's head teacher |
| Own details | Salary payments | Name and phone |
| Documents | **New:** the list of own documents; **new for teachers:** answers from own and Public documents, when the admin has documents switched on | – |

### My documents

Until now a teacher's file was only used once, for one paper, and could not be searched. So the teacher panel gets a page **My documents**, built from the same parts as the admin's Documents page:

- Upload PDFs, see when they are ready, try again, remove.
- Only that teacher's chat uses them. No parent, no other teacher and no admin chat does.
- One teacher can keep 20 MB, all teachers together 100 MB. This counts towards the 200 MB for all documents, so the school always keeps at least half. The admin sees how much teachers use, not the documents.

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
3. **The document search does not accept teachers yet.** It will, for Public documents and the teacher's own.
4. **Saving marks does not check the student's section.** A teacher's own test could get marks for a student of another class, if somebody has that student's internal id. I will fix this in the shared function, so the screens are covered too.

## Database change

One file, `supabase_migration/phase9_teacher_chat.sql`, for you to run. It deletes nothing, and running it twice does no harm.

| Change | Used for |
| --- | --- |
| `ai_actions`: one more allowed source | Telling teachers' requests apart from the admin chat |
| `school_documents`: one more kind, "teacher" | Teachers' own documents |
| Three document functions | The limits for teachers, and searching one's own documents |

Run it **before** the new version goes live. Without it the chat can look things up, but it cannot prepare changes, and My documents cannot take files.

## Steps

Each step gets its own commit.

1. **Database and safe Confirm.** The SQL file, and Confirm and Cancel for teachers, for their own requests only.
2. **Tools.** Every section, student, test, paper and document is checked before a preview is made. The new lookups and the tool that writes a paper.
3. **My documents.** The page, and the search in own documents.
4. **The chat.** The code both chats need moves to one place. The teacher's address, instructions and button.
5. **Final checks and docs.** Browser (laptop, phone, English, Urdu), all tests, lint and the production build.

## What you need to do

1. Run the SQL file.
2. Try the chat with a test teacher. This needs a saved AI provider key.

## Checked

- 194 automated tests. For every teacher tool that changes something, somebody else's section, student, test, exam, paper or document is refused before a preview, without showing a name.
- The SQL file on a real Postgres outside the project: run twice, limits, and who finds which document.
- In Chrome with made-up data and a stand-in AI: upload and reading of a PDF, an answer from it, attendance and a paper with Confirm, a phone, and a question in Urdu.

**Not proven yet:** how well a real AI model picks the right tool and understands Urdu. No AI provider has been tried with this app yet, so I suggest trying the admin chat first.

## Not in this phase

| Left out | Why |
| --- | --- |
| Attaching a file inside the chat window | Upload it once under My documents, then name it in the chat |
| Sending messages to parents | Teachers have no such screen either |
| Deleting tests or exams | There is no such function in the app yet |
| Voice, and keeping old chats after the page closes | The admin chat does not have them either |
