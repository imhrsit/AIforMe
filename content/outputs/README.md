# Captured outputs

Real side-by-side outputs for the task pages: the same prompt sent to several
models, with each answer pasted in unedited. `pnpm import:outputs` reads this
folder and writes it to the database (`task_prompts` and `samples`).

## Layout

```
content/outputs/
  <task>/                    one folder per task: coding, debugging, writing…
    <prompt>/                lowercase-with-hyphens, e.g. failing-build
      prompt.md              the prompt, sent identically to every model
      claude-sonnet-5.5.md   one file per model: its answer
      gpt-6-luna.md
      gemini-4-hydrogen.md
```

The task folders already exist. A prompt's key on the site is
`<task>-<prompt>`, e.g. `debugging-failing-build`; renaming the folder makes
it a new prompt. Anything whose name starts with `_` or `.` is skipped, so
`_example/` shows a complete prompt folder that never gets imported.

## prompt.md

```markdown
---
title: Fix a failing TypeScript build
order: 1
---

The prompt text, exactly as pasted into each app.
```

| Key     | Required | Meaning                                                  |
| ------- | -------- | -------------------------------------------------------- |
| `title` | yes      | Short name shown in the outputs viewer, up to 120 chars. |
| `order` | no       | Position among the task's prompts, 0 first. Default 0.   |

## &lt;model&gt;.md

The file name is the model's slug without the provider: the part after the `/`
in the part number on its `/models` page. `anthropic/claude-sonnet-5.5` is
`claude-sonnet-5.5.md`.

```markdown
---
source: app
app_plan: ChatGPT Free
captured_at: 2026-12-21
---

The model's full answer, pasted as Markdown.
```

| Key             | Required          | Meaning                                                                                       |
| --------------- | ----------------- | --------------------------------------------------------------------------------------------- |
| `source`        | yes               | `app` (a chat app) or `api`.                                                                  |
| `app_plan`      | yes, for `app`    | The app and plan, as readers would say it: `ChatGPT Free`, `Claude Free`, `Gemini Free`. For `api`, the provider: `OpenRouter`. |
| `captured_at`   | yes               | The day you captured it, `YYYY-MM-DD`. Shown on the site as the as-of date.                   |
| `model`         | no                | The full slug, when two providers use the same name, e.g. `openai/gpt-6.3-astra`.             |
| `format`        | no                | `markdown` (default), `code`, `text`, or `image_url` for image tasks (the body is one `https://` URL). |
| `output_tokens` | no                | The exact count, if the app or API shows it. Otherwise the site shows an estimate, marked "≈". |

Quote a value only if it contains a `#` or starts with a quote. There are no
lists or nested keys; a line the importer can't read stops the import.

## Capturing from the free apps

- Start a new chat for every prompt. Turn off memory and custom instructions
  first, so no model gets context the others don't.
- Paste `prompt.md`'s text exactly. If a model asks a clarifying question,
  note it and don't answer it: capture the first reply.
- Free apps choose the model for you. Name the file after the model the app
  says it used (the model picker, or the label under the reply). If the app
  doesn't say, don't import that output: the site can't attribute it.
- Copy the reply with the app's own copy button, which gives Markdown. Don't
  tidy it: the point is what readers would get.

## Importing

```bash
pnpm import:outputs --dry   # check every file, write nothing
pnpm import:outputs         # check, then write
```

It's all or nothing. If any file has a problem, every problem is listed with
its path and nothing is written. Running it again is safe:

- An edited file replaces its earlier import.
- Deleting a model's file removes that output.
- Removing a whole prompt folder does not delete the prompt. Delete it in
  `/admin/samples`.

Imports go to the database in `DATABASE_URL`. If `SITE_URL` and `CRON_SECRET`
are also set in `.env`, the live task pages refresh straight away. Otherwise
they pick up the new outputs within the hour.

Imported outputs are published as approved: filing them here is the review.
The viewer shows up to three outputs per prompt, ordered by the task's ranking.
