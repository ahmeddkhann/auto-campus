# Phase 8 Plan: School Documents for the AI

> Created: Dec 20, 2026 · Status: ✅ Built Dec 20, 2026; needs the migration, `CRON_SECRET`, a test on Vercel and real documents

## Goal

The admin uploads school documents (fee policy, transport, school rules, holidays) in the admin panel. The AI then answers questions from them in the parent chat, WhatsApp and the admin chat, and names the document it used.

Adding, replacing or removing one document never means processing the others again.

## Decisions

| # | Question | Decision |
| - | -------- | -------- |
| 1 | Where are the files and vectors kept? | **Both in Supabase.** Vercel does not keep uploaded files |
| 2 | What are the limits? | **200 MB in total, 20 MB per file, 5,000 pieces of text** (about 2,000 pages) |
| 3 | Who can a document be for? | **Two kinds: Public and Admin only.** The admin chat uses both. Parents, visitors and WhatsApp get answers from Public ones only. A new document starts as Admin only |
| 4 | Who makes the vectors? | **`multilingual-e5-small`, free, running inside our own app** (see below) |
| 5 | Which files? | **PDF only**, with real text. Scanned pages are refused with a clear message |
| 6 | May we add libraries? | **Yes, for PDF only:** `unpdf`. Decision 4 also needs two free ones to run the model: `onnxruntime-web` and `@huggingface/tokenizers` |
| 7 | Fix teachers' uploads in the same phase? | **Yes.** They allow 10 MB, but Vercel accepts only 4.5 MB per request, so bigger files should fail on the live site |

### The free local model

`multilingual-e5-small` is a small open model (MIT licence) that lists Urdu among its languages. It runs inside our app, so there is no key and no charge per use, and no outside company is involved in making the vectors.

Tested on Dec 20, 2026 on the development Mac, with 14 made-up school texts (12 English, 2 Urdu) and 14 questions in each language:

| Questions in | Right text came first | Right text in the first four |
| --- | --- | --- |
| English | 14 of 14 | 14 of 14 |
| Urdu | 11 of 14 | 13 of 14 |
| Urdu in English letters | 10 of 14 | 12 of 14 |
| Urdu, searched in Urdu and English | 13 of 14 | 14 of 14 |
| Urdu in English letters, searched in both | 14 of 14 | 14 of 14 |

- **To improve Urdu,** the chat AI also searches with the question put into English. The last two rows show the result. The AI reads the best few pieces, not only the first.
- **Speed:** about 1 second per piece, so a 20-page PDF should take under 2 minutes. The first question after a quiet time waits about 3 seconds longer while the model loads.
- **Vercel's free time:** filling all 5,000 pieces once would use about 1.7 of the 4 free processor hours a month. Normal use is far below that.
- **Size:** about 150 MB (model 118 MB, word list 17 MB, engine 14 MB) of the 250 MB Vercel allows for one function. It takes no space in Supabase or GitHub. While running it used about 750 MB of memory in the test, and free Vercel gives 2 GB. It is downloaded when the app is built, because it is too big for GitHub. In the finished build, the biggest function is 155 MB. **It has not been tried on Vercel itself yet.**

| Other free options | Why not first |
| --- | --- |
| Supabase's built-in model | English only |
| Bigger open models such as `bge-m3` | 570 MB or more, too big for free Vercel |
| Google Gemini, free plan | Not local, needs a key, and Google may use the text to improve its products. **This is the backup** if the local model does not fit on Vercel |

## What the admin sees

A new page, **Admin → AI → Documents**:

- **Add document:** choose a PDF, give it a title and choose Public or Admin only. Choosing Public asks for confirmation, because anyone may then get answers from it.
- **List:** title, kind, size, date and status.
- **Space used:** for example "64 MB of 200 MB" and "1,200 of 5,000 pieces".
- **Buttons:** Replace, Try again, Remove (asks first), and change the kind.
- **Try a question:** as a parent or as an admin. Shows which parts of which documents would be found, so the admin can check before parents ask.
- **Switch:** "Answer from school documents". It starts off.

| Status | Meaning |
| --- | --- |
| Waiting | Uploaded, not started |
| Reading | Being processed, with progress such as "40 of 120" |
| Ready | The AI can use it |
| Failed | Shows the reason in plain words and what to do |

### What belongs in a document

| Public | Admin only | Do not upload |
| --- | --- | --- |
| Fee policy, due dates, refund rules | How staff handle late fees and special cases | One student's fees, marks or attendance. The AI takes these from the database |
| Transport routes, stops and timings | Vehicle and driver rules | Passwords and keys |
| School rules, uniform, holidays | Staff rules, leave policy | Medical details |
| General information about teachers | Teacher duties and guidelines | Salaries. The AI takes these from the database |

The page shows this advice next to the upload button. The app cannot reliably detect private details by itself, so the admin has to check each file before uploading it. In the admin chat, matching text from an Admin only document is sent to the chat provider as it is, including any names in it.

## How it works

```
Upload ─► Supabase file storage ─► read the text ─► split into pieces ─► vectors ─► Supabase
                                                                                      ▲
Parent chat, WhatsApp, admin chat ─► search_school_documents ─────────────────────────┘
```

1. The browser sends the file **straight to Supabase** using a one-time link from our server. It does not pass through Vercel, so the 4.5 MB limit does not apply.
2. The server checks the real size and type of the file, then reads its text.
3. The text is split into pieces of about 150 to 200 words, kept under their heading where possible.
4. The local model turns each piece into a vector, in small batches.
5. The document becomes Ready only when every piece is done.

### Only new work is processed

Each file and each piece gets a fingerprint, a short code made from its content.

| The admin | What happens |
| --- | --- |
| Adds a document | Only that document is processed |
| Removes a document | The AI stops using it at once, then its file and pieces are deleted. Nothing else changes |
| Replaces a document | Pieces with the same fingerprint keep their vectors. Only changed pieces are processed. The old version answers until the new one is ready |
| Uploads the same file twice | It is recognised and refused |
| Changes the title or the kind | Nothing is processed again. A changed kind counts from the next question |

The one exception is changing the embedding model, because vectors from different models cannot be compared. The admin panel does not offer that change.

### Retries

| Where | What happens when it fails |
| --- | --- |
| Uploading | The browser tries 3 times, then shows Try again |
| Reading the text | Tried again up to 5 times |
| Making vectors | Each batch is tried up to 5 times, waiting longer each time. Finished batches are saved, so work continues from where it stopped |
| Deleting a file | The AI has already stopped using it. The daily check tries the deletion again |
| Searching | Tried twice. After that the AI says it could not check the documents, and does not guess |

- **Some problems stop at once**, because trying again cannot help: a locked, damaged or scanned PDF.
- **Two runs never do the same work.** A run reserves a document for a few minutes. If it stops half way, the next run takes over.
- **What keeps the work going:** it starts after the upload and continues while the Documents page is open. A daily check finishes the rest, because free Vercel allows scheduled jobs only once a day. If the admin closes the page early, a long document may therefore wait until the next day, or until the page is opened again.

### Answering

- All chats use **one tool**, `search_school_documents`, built on one shared function like every other tool.
- The **server** decides which documents may be searched, and the database search itself leaves out the rest. The AI cannot ask for more.
- n8n always counts as public, even for tools it may use as an admin. By webhook it can use this tool only if you add it to its approved list.

| Who asks | Public | Admin only |
| --- | --- | --- |
| Admin chat | Yes | Yes |
| Parent, visitor, WhatsApp | Yes | No |
| n8n | Yes | No |

- The AI gets the best matching pieces with their document title and date. If nothing matches well, it says so and gives the school's contact details.
- Text in a document is treated as information, never as instructions.
- Nothing is sent outside for the search itself. Only the few pieces that match go to the chat provider, so it can write the answer.

## Limits and cost

| | Free plan | What we use at most |
| --- | --- | --- |
| Supabase file storage | 1 GB, shared with photos, admission documents and teachers' files | 200 MB |
| Supabase database | 500 MB for the whole app | About 30 MB (estimate) |
| Vercel, one run | 5 minutes | Small batches, each far shorter |
| Vercel, processor time | 4 hours a month for the whole app | About 1.7 hours to fill everything once |

- Both limits are checked in the database before an upload starts, so two uploads at the same moment cannot go over them together. A replacement needs room for both versions until the new one is ready.
- Making vectors is free. The chat itself still needs a key from one of the providers in Admin → AI, and its normal cost.
- A free Supabase project pauses after a week without use.

Limits were checked on Dec 20, 2026.

## Database changes

One new file, `supabase_migration/phase8_documents.sql`, for you to review and run. It only adds things.

| Change | Used for |
| --- | --- |
| `vector` extension | Searching by meaning |
| New `school_documents` | Title, kind, file, size, fingerprint, status, tries and last error |
| New `document_pieces` | Text, fingerprint, vector and the document it belongs to |
| Search function | Finds the closest pieces among the documents that person may use |
| Space function | Reserves room before an upload |
| `ai_settings`: one switch | "Answer from school documents" |
| Private storage bucket | The files, 20 MB each |

The new tables and functions can be used by the server only.

## Steps

Each step works on its own and gets its own commit.

> **Result of all steps:** built as planned. The code is in `lib/documents/`, the page in `app/admin/ai/documents/`, the daily check in `vercel.json`. The migration and its limits were run on a separate real Postgres, and the whole flow (upload, a failed upload that was tried again, reading, replacing, changing the kind, both chats, a 9 MB teacher upload) in a browser with made-up data and a stand-in for the chat AI. Not tried yet: the live project, Vercel, a real chat provider and real school documents.
>
> **Found while building:**
> - In Urdu PDFs the numbers of a line are stored in another order, so "by the 10th, fine 50" was read as "by the 50th, fine 10". The app now puts each line together from the place of every word (`lib/documents/lines.ts`).
> - PDFs in **Nastaliq fonts** (Jameel Noori, Noto Nastaliq) lose many letters. They are refused with a message that asks for another font, such as Arial.

### Step 1: Model check, database and limits

- Build the app with the model inside and check that it stays under Vercel's size limit. A real check needs one test deployment, which you approve first.
- Write the migration, with the tables, bucket, limits and search function.
- **Done when:** you have reviewed and run it, and tests show the limits hold.

### Step 2: Documents page and upload

- Build the page, the direct upload, Remove, and the checks on size, type and duplicates.
- **Done when:** a 20 MB file uploads without passing through Vercel, and a file over a limit is refused with a clear message.

### Step 3: Reading, vectors and retries

- Read the PDF, split it, make the vectors, and add Replace, Try again and the daily check.
- **Done when:** tests stop the work at every stage and it continues without repeating finished batches, and replacing a document sends only changed pieces.

### Step 4: Answers in the chats

- Add the search tool, the switch and "Try a question", and update the instructions for the chats.
- **Done when:** parents, visitors, WhatsApp and n8n can never get text from an Admin only document, every answer names its document, and the AI says so when the documents have no answer.

### Step 5: Teachers' uploads

- Use the same direct upload for the paper generator.
- **Done when:** a teacher can use a 10 MB file, and cannot reach another teacher's files.

### Step 6: Check and document

- Run all automated tests, look at the screens on phone and laptop, and update the docs.
- You try real documents with about 20 questions in English and Urdu, including Urdu questions about English documents. If Urdu answers are weak, we adjust the search before parents get it.

## What you need to provide

- Approval for one test deployment on Vercel.
- `CRON_SECRET` on the hosting, a long random text that protects the daily check.
- The migration run in Supabase after step 1.
- A few real PDFs for the final test.
- The older open items from Phase 7, mainly `AI_KEYS_SECRET` on the hosting and a working chat provider.

## Left out on purpose

| Item | Why |
| --- | --- |
| Scanned pages and photos | They need text recognition first. Can be added later |
| Textbooks for teachers' papers | A good next use of the same system, but with other rules and limits |
| A "Teachers" kind | Teachers have no AI chat yet. Can be added later |
| AI adding or removing documents | Only a person should decide what parents can read |
| Word, Excel and text files | Decided: PDF only. Save them as PDF first |

## Risks

| Risk | How we handle it |
| --- | --- |
| A private document is marked Public | It starts as Admin only, Public asks for confirmation, and Remove or changing the kind works at once |
| An old fee document gives old figures | The answer names the document and its date, and the admin can replace it. The database stays the source for a student's own fees |
| Two documents disagree | The AI is told to use the newer one and mention the difference |
| The model does not fit or is too slow on Vercel | Checked in step 1. The backup is Google Gemini's free plan, with your approval |
| The model gives weak answers in Urdu | Also search in English, and test with real questions before parents get it |
| A PDF's text comes out wrong, most likely in Urdu | "Try a question" shows the text that was read, so the admin can spot it and upload a better PDF |
