# Auto Campus — Agentic AI Features

> Created: Dec 3, 2026 · Status: 🔲 Planned (replaces the earlier Phase 7 "chatbot + content recommendations" scope)

This file lists the AI features planned for Auto Campus. Each feature says who uses it, what it does, which existing data it reads, and the safety rules it must follow.

---

## Summary

| #  | Feature                                   | Used by        | Output              |
| -- | ----------------------------------------- | -------------- | ------------------- |
| 1  | AI test generator (weak students / class) | Teacher        | Test + PDF download |
| 2  | Paper generator from uploaded documents   | Teacher        | Paper + PDF download |
| 3  | Public parent chatbot                     | Public / parents | Chat answers      |
| 4  | Admin agent chatbot (actions by prompt)   | Admin          | Actions done in the app |
| 5  | AI lists and reports                      | Admin          | Report + PDF download |
| 6  | AI admission review                       | Admin          | Approve / reject suggestions |
| 7  | AI financial report                       | Admin          | Report + PDF download |

---

## 1. AI Test Generator (Teacher)

**What it does**
- **For weak students:** the teacher picks a section and subject. The AI looks at test and exam marks (`test_marks`, `exam_marks`), finds the students who are scoring low and the topics they struggle with, and builds a practice test on those topics.
- **For a whole class:** the teacher picks a section, subject and topic (plus number of questions, difficulty and total marks). The AI builds a test on that topic.
- The teacher can review and edit the questions before saving.
- The test can be **downloaded as a PDF** (question paper, with an optional separate answer key).
- Optionally saved as a normal test (`tests` table) so marks can be entered later.

**Rules**
- Teachers only see sections and subjects they are assigned to (same scoping as today's test pages).

---

## 2. Paper Generator from Documents (Teacher)

**What it does**
- The teacher uploads study material (PDF, images or notes) for a subject or topic.
- The AI reads the material and generates a question paper from it (MCQs, short and long questions, chosen mix and total marks).
- The teacher reviews and edits it, then **downloads it as a PDF**.

**Rules**
- Uploads go to private storage, visible only to that teacher (and admins).
- File type and size limits apply (same as the existing `documents` bucket limits).

---

## 3. Public Parent Chatbot (Public website)

**What it does**
- A chat widget on the public site where parents can ask about **their child's** results, attendance and overall performance (e.g. "How did my son do in the midterm?", "How many days was she absent this month?").
- It also answers general school questions (admissions, timings, contact details) from `site_settings`.

**Rules (required, because this is children's private data)**
- **No student data is shared until the parent is verified.** For example: roll number + a code emailed or sent to the parent contact on file (OTP). Name or roll number alone is never enough.
- After verification, the chat can only see **that one student's** records. It cannot list or compare other students.
- Rate limits and lockout after repeated failed verification attempts.
- Read-only: the public chatbot can never change anything.

---

## 4. Admin Agent Chatbot (Admin panel)

**What it does**
- A chat panel inside the admin dashboard where the admin types instructions in plain language and the AI carries them out using the app's existing actions.
- Examples:
  - "Send emails to all fee defaulters" → finds students with `pending`/`partial` fees past due date and emails their parents a reminder.
  - "Mark all teachers present today"
  - "Generate this month's fees for class 5"
  - "Show me students with attendance below 75%"

**Rules**
- **Confirm before acting.** For anything that changes data or sends messages, the AI first shows a preview (e.g. "This will email 42 parents — here is the list and the message") and waits for the admin to click **Confirm**.
- The AI can only use a fixed list of approved actions (the same server actions the admin panel already uses), with the same permission checks. It cannot run raw database queries that change data.
- Every action the AI takes is logged (who asked, what was done, when).
- Bulk emails are sent in batches with a limit per run.

---

## 5. AI Lists and Reports (Admin)

**What it does**
- The admin asks for a custom list, e.g. "all teachers with more than 3 absences this term" or "Class 8 students scoring below 50% in Maths".
- The AI builds the list, then writes a short report on it (summary, key numbers, observations and suggestions).
- The report can be **downloaded as a PDF**.

**Rules**
- Read-only. Report numbers come from the database, not from the AI's guesses; the AI only writes the commentary.

---

## 6. AI Admission Review (Admin)

**What it does**
- The admin tells the AI the rules for accepting students, e.g. "approve applicants for Class 1–5 whose age fits the class and who uploaded a birth certificate; flag the rest".
- The AI reviews pending applications (`admissions`) against those rules and suggests **approve**, **reject** (with reason) or **needs a human look** for each one, with its reasoning.
- The admin reviews the suggestions and approves them in one go, or changes individual decisions.

**Rules**
- The AI **suggests**; the admin **decides**. Nothing is approved or rejected without the admin's confirmation.
- Rules must be based on fair, school-related criteria (age, class capacity, documents, previous school records). The AI must not use gender, religion, ethnicity or similar personal traits.
- Approval reuses the existing approve flow (creates the student record and assigns a section).

---

## 7. AI Financial Report (Admin)

**What it does**
- The admin asks for a financial report for a month, term or year.
- **Income:** fee collections (`fee_payments`), paid fines (`student_fines`).
- **Spending:** salaries and bonuses (`salary_payments`), maintenance costs (`maintenance_costs`).
- Also shows outstanding fees, scholarship discounts given, and profit or loss.
- The AI adds a plain-language summary (trends, biggest costs, defaulter totals), and the report is **downloadable as a PDF** with tables and charts.

**Rules**
- All totals are calculated by the app from the database. The AI writes the explanation but does not produce the figures itself, so the numbers are always correct.

---

## Shared building blocks

| Building block | Used by features |
| -------------- | ---------------- |
| AI settings panel (global on/off + per-feature toggles, in `ai_settings`) | All |
| PDF generation service (tests, papers, reports) | 1, 2, 5, 7 |
| Document upload + text extraction | 2 |
| Parent verification (roll number + OTP) | 3 |
| Approved-actions list + confirm-before-act + action log | 4, 6 |
| Email sending (existing Nodemailer setup) | 3, 4 |
| Safe read-only data queries for reports | 5, 6, 7 |

## Open decisions

- **AI provider:** n8n webhooks (original plan) vs. calling an AI model directly from the app. For actions (feature 4) and document reading (feature 2), direct tool calling is likely simpler.
- **Parent verification method:** emailed OTP vs. SMS (the system currently stores parent phone, and email only for some students).
- **New tables needed:** AI action log, generated tests/papers, parent chat sessions.

## Suggested build order

1. Shared basics: AI settings panel and PDF generation
2. Feature 7 (financial report) and feature 5 (lists and reports), which are read-only and lowest risk
3. Features 1 and 2 (teacher test and paper generators)
4. Feature 6 (admission review), once admissions Phase 5 is finished
5. Feature 4 (admin agent) with confirm-before-act
6. Feature 3 (public parent chatbot) last, after parent verification is built and tested
