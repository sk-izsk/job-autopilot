# Job autopilot

Finds jobs, ranks them, writes your resume, cover letter and answers with zsk-jd, and applies after you approve each one.

On a new computer, copy `config.example.json` to `config.json` first and fill in your own details. `config.json`, `.env`, `my-answers.md` and `data/` stay on your computer and are never committed.

## Daily use

| Command | What it does |
|---|---|
| `jobpilot` | Open the dashboard, then press **Find new jobs** |
| `jobpilot --now` | Start right away with the options you used last time |
| `jobpilot --setup` | Only open n8n, for your email login |

Your choices are remembered in `data/choices.json` and win over `config.json`. Change them under **Settings**. `jobpilot --help` lists options for one-off changes.

On the home page:

- **Find new jobs**: a full run. It scores only what this search finds. A source that gave results in the last 6 hours (`searchEveryHours`) is skipped, unless you press **Search them again anyway**.
- **Write the next batch**: no search and no scoring. It writes the best jobs already waiting. Same as `--no-search`.
- **Score older jobs**: no search. For jobs that were found but never scored.

**Lowest score** in Settings decides what is written. The number of applications is a maximum: when only 6 jobs score high enough, 6 are written.

Under **Sending** in Settings:

- **Automatic**: complete applications are sent by themselves, including ones already ready from before. You are left with missing answers, agreements, CAPTCHAs, postings with a warning, and sites it cannot fill. Lever (`jobs.lever.co`) shows a CAPTCHA on every application, so those always wait for you. It sends at most one per company in 7 days, keeps the daily limit per site, and stops after two in a row that a site did not confirm. A window that needs you stays open for an hour, also with **Send all complete**. **Stop sending** stops it for this run. The setting stays, so the next run sends by itself again until you change it.
- **Ask me first**: nothing is sent until you press a button.
- **Practice**: forms are filled, never sent.

Jobs with a form it can fill are written first. At most 1 in 10 is one you must send by hand.

A job under **Check if it went through** has an **Open it filled in** button: it fills the form again and leaves submit to you. Check your email first.

**Apply yourself** holds jobs with no form it can fill (LinkedIn, sites that need a login). The documents are written; you send them, then press **I already applied**. If you find the employer's own form, paste its address there and it fills it in. Each job has its own address, so a reload keeps your place.

**Use Apify** in Settings can be turned off: LinkedIn, Google and Hiring Cafe are then skipped, and company pages are looked up by the AI instead. **US remote jobs**, when unticked, leaves out jobs whose location says US only. Both are remembered.

**Send all complete** (green, top left) lists every job that needs nothing from you. Untick any you do not want, then press **Send**. They go one at a time. Jobs with an agreement start unticked. A job the site did not confirm is never sent again by itself, and two of those in a row stop the rest.

Skill questions no longer hold a job back: the resume is written without claiming that skill, and you can add your experience later on the job's page.

For a single job: check the resume and answers, then press **Approve and submit**. A browser window opens and fills the form. If the site wants a CAPTCHA, code or missing answer, finish it in that window. **Finish and close** stops everything, n8n included.

**Hold to cancel**, next to the progress, stops the search, scoring or writing going on now and keeps the dashboard open. Finished work is kept and half-written jobs go back where they were. Applications already being sent are not stopped. Jobs a cancelled search found but did not score wait under **Score older jobs**.

Unless you choose Automatic, nothing is submitted until you press **Approve and submit** or **Send**. Emails always wait for you.

## Set up once

1. `my-answers.md`: work authorization, salary and so on. Blank answers are never guessed.
2. `.env`: paste your Apify token after `APIFY_TOKEN=`. Without it, LinkedIn search, Google and Hiring Cafe are skipped. `APIFY_TOKEN_2` and `APIFY_TOKEN_3` can hold spare tokens of the same Apify account, used when an earlier one is rejected.
3. Email (optional). Run `jobpilot --setup`, create your n8n login (it stays on this Mac), then:
   - **Send approved email**: open the *Send email* step, add an SMTP login (your email provider's "app password", not your normal one), fill in *From Email*, and publish.
   - **LinkedIn alert emails**: open the first step, add an IMAP login the same way, and publish. Turn on job alerts by email in LinkedIn. Alerts that arrive during a run may only show up in the next one.

## Change the AI

- **Settings** on the dashboard has everything: jobs, sending, the AI for each step and Apify. Changes save by themselves, **Save** confirms it, and every search follows them. A search only sends you there when a step has no AI that works.
- **One AI by default**: pick a provider, a model and an effort, and it does all the work. When it hits its limit, the next AI in `switchBetween` (`config.json`) takes over. Set `whenLimitHit` to `stop` to turn that off.
- **Use a different AI for each step** (a checkbox in Settings): quick look, full scoring, web lookups, company research and writing each get a provider, a model, an effort and a backup. Unticking it keeps those choices for later. Your resume only goes to the AIs named on that page. The two scoring steps get it without your name, email, phone and profile links.
- **Models:** Codex and OpenCode report their own models and efforts. For Claude and Gemini the list is `models` in `config.json`. An exact version such as `claude-sonnet-5-6` never changes by itself; plain `sonnet` always means the newest. **Another model...** takes any name.
- **Gemini:** run `npm install -g @google/gemini-cli`, then `gemini` once to sign in.
- **OpenCode:** every provider you connected in OpenCode shows up. Free models may keep what you send, and that includes your resume.
- **A model on your own computer** (LM Studio or Ollama through OpenCode): the run sends it one short message first and waits while it loads, then sends one request at a time. When that computer is off, the backup is used.
- **First settings:** `engine` and its `strong` model under `ai` in `config.json`. `steps` there fills in the per-step choices. What you pick on the Settings page comes first. `jobpilot --models` shows what is used.
- **From the command line:** `jobpilot --claude`, or with a model `jobpilot --claude --strong=sonnet:medium`. Adding `--light=haiku:high` uses that model for the small steps and turns the per-step choices on. Starting a run saves that as your settings.
- **Token use** on the dashboard shows which step and model used how many tokens, for today, 7 or 30 days. The API price is only for comparing steps (Claude only): a subscription is not charged for it.

## What it applies to

- `minScore`: jobs from 70 up, until you change it in Settings. `minScoreBySource`: government jobs from 20 up.
- `maxRankPerRun`: at most 100 new jobs get a quick look per run, and `maxFullScore`: the 40 most promising are read in full. Every source gets a turn, newest jobs first. **Score older jobs** goes on with the ones never looked at.
- `web-search` (the AI's own job search) is off because it uses many tokens and finds little. Add it to `sources` in `config.json` to turn it on.
- `reapplyAfterDays`: 7 days after you applied, a job whose form is still open comes back as ready, with the same documents. This stops 30 days after the job was first found. Jobs you submitted by hand are not checked.
- Government jobs come from the official boards listed under `government` in `config.json`. You submit those yourself, because they need your own account.

- `profiles`: `engineering` and `support`. Tech support jobs are recognised by their title and use your support resume. Remove `support` to stop them.
- Indeed is searched through the Indeed connector of your Claude account, also when another AI does the rest. Change the searches under `indeed` in `config.json`. Applications go to the employer's own page when it can be found; otherwise you get the Indeed link.
- LinkedIn's public job pages are searched through Apify (`apify` > `linkedin` in `config.json`), without your LinkedIn account. LinkedIn's terms do not allow scraping; remove `linkedin` from `sources` to stop it. Applications go to the employer's own page when it can be found.
- Curated boards are free and need no token: Remotive, Working Nomads, NoDesk, Jobspresso, 4 Day Week, Built In, Startup Jobs, a16z startups and Welcome to the Jungle (`curated` in `config.json`).
- For a job without a form, it first asks Greenhouse, Lever and Ashby for the company's own openings (free), then Google.
- `emails`: your main address first, then backups. When a site refuses one, the application is sent again with the next by itself. After the last one it stops and offers `name+1@`, which you approve. If a site says you already applied, the job moves to Applied and nothing is sent again.
- `jobRules`: your own words on where you want to work. They win over the ranking rules of the crawler.
- Workday, iCIMS, Taleo and similar sites need your own account for each employer. You get the direct link and your documents, and you submit.

## Autofill in your own browser

For sites that turn the program away or need a login. The extension in `extension/` works in Vivaldi, Chrome and similar browsers, while `jobpilot` is running.

1. Open your browser's extensions page (`vivaldi://extensions` or `chrome://extensions`), turn on **Developer mode**, press **Load unpacked** and choose the `extension` folder.
2. Copy the code under **Settings > Autofill in your own browser**, click the extension and paste it. Once is enough.
3. On a job's page press **Open the application page**, go to the form (a red dot on the extension's icon shows it knows the job), click the extension, check the job it names and press **Fill this form**. Check the answers and press Submit yourself, then **I already applied** in the dashboard.

It attaches the resume, keeps what you typed, and marks what is left for you in orange. Agreements and passwords are always yours. New questions go to the AI chosen for writing. On a form with several pages you press Next, and it fills the next page by itself until you press **Stop** or 20 minutes pass without a new one. It can read a site only after you click it there. After an update, press the reload icon on the extensions page.

## Email a recruiter

**Find a recruiter and write the email**, on any written job, looks up a recruiter or hiring manager, checks the address and writes a short email with your resume attached. You read it and press Send. Add one or both keys to `.env`:

- `TREG_TOKEN=` from treg.to (free: 30 lookups a day). Only its free calls are used.
- `HUNTER_API_KEY=` from hunter.io (free: 50 credits a month). Used when Treg finds nobody or cannot confirm the address.

They get the company's website, job titles and that person's name, never your details. Sending needs the email login from the setup steps above. Nobody is emailed twice for two jobs.

## Forms with several pages, and several forms at once

When a form has more than one page, the tool fills each page and presses Next. It stops at a question nobody has answered yet, and it never presses the last Submit on these forms: that one is yours. Each window stays open for an hour after its last page change. While one window waits for you, you can approve another job and it opens beside it.

## Lever forms

Lever checks that a person is sending. The tool fills the form in and leaves Submit to you, so check it and send it in your own time. If Lever still refuses, use **Open the form in your own browser** on the job's page.

## The list, day by day

The list shows one day, today when you open it. Pick another date, press **All days**, or use **Still open from other days** below the list. Search looks through every day. **Send all complete** covers only the day you are looking at.

- **Drag:** drop a job anywhere in **Skipped** or **Saved for later** to put it there, and from those on **Needs you** or **Ready** to move it back to where it was. On any other column it opens at the step that is left. Dropping never sends anything. Drag a column by its title, or use the arrow keys on its handle, to change the order. This browser remembers it.
- **Scored jobs:** every job that got a score but was not written, by the day it was scored, with its score, the reason and the posting. Tick the ones you like and press **Write**: your lowest score does not count for these. Automatic sending still leaves out anything that scores below it.
- **Applied:** every job you ever applied to, in one table you can search, sort and narrow down to the day you applied, with its status, the day you applied, the day it was found and when to follow up. It stays there after its documents are deleted.
- **Your own links:** paste one or many into **Add job links** at the top of the dashboard, separated by commas, spaces or new lines. **Run only my links** on the home page scores and writes just those, with no search. **Find new jobs** includes them too. A link that scores below your lowest score is not written, and Notifications says so.

## Voluntary questions

Gender, ethnicity, veteran, disability and similar questions are answered by the program, never by the AI. Your own answer from the `- Voluntary, ...` lines in `my-answers.md` is used whether or not the question is required, for example `- Voluntary, veteran: No`. Age (`- Voluntary, age: 40`) also picks the right range. Add "(only if required)" after the name to hold one back. Without a saved answer, optional questions stay empty and required ones get "prefer not to answer". If no choice clearly matches, the question waits for you.

## Your documents

`data/applications/<Company>_<number>/` holds `Zeeshan_Resume_<Company>.pdf` and `Cover_letter_<Company>.pdf`. They are deleted 30 days after you applied (or after they were written, if you never applied). Change it with `keepFilesDays`. Copy out anything you need for a later interview.

## Your applications list

The **Applied** page lists every job you applied to. Change a status there and it is saved at once. Filter by status, score and source, or pick the day you applied.

**Google Sheet** on the page copies your applications, with the status and a follow-up date 7 days after you applied, and opens a new, empty Google Sheet. Click cell A1 there and press ⌘V to paste. To use the same sheet every time, copy its address from the browser and save it in Settings, under Google Sheet. Pasting again replaces columns A to J. The same list is always in `data/Applications.csv`, which is rewritten on every change, so don't edit it. Set Interview, Offer, Rejected or Withdrawn on the page, under "What happened?". A job with one of these is never offered for re-apply.

## Remembered answers

Answers you type or correct are saved in `data/form-answers.json` when you approve, and filled in on the next form that asks the same question. Questions about visas, salary, experience, location, consent and similar are only shown as "Last time", with a button to use them. Long text answers are not saved. Delete the file to forget everything.

## Daily limit

`dailyLimitPerSite`: at most 20 applications a day to one application system, such as greenhouse.io. Jobs you submit yourself are not counted.

## Change things

- **Default AI, limits, searches, job profiles:** `config.json`. `whenLimitHit`: `switch` moves to the other AI, `stop` saves and stops.
- **Resume, skills, impact stories:** edit your master resume and zsk-jd as you always do. They are read fresh for each job.
- **New crawler:** add `sources/my-site.mjs` with `export async function collect()` that returns `[{ url, title, company, location, posted, description }]` (only `url` is required), then add `"my-site"` to `sources` in `config.json`.
- **Workflows:** edit them in n8n. To go back to the originals, delete `data/workflows-installed` and run `jobpilot`.

### The page

The dashboard is a React app in `ui/` (TypeScript and Vite, run with [Bun](https://bun.sh)). `jobpilot` builds it by itself when something in `ui/` changed, so you never have to. Without Bun, or when a build fails, the last page that worked opens. The page from before is always at `http://localhost:5680/old`.

To work on the page, in `ui/`:

| Command | What it does |
|---|---|
| `bun install` | Once, and after a pull |
| `bun run fake-server` | The real program with made-up jobs on port 5699. Nothing is sent, opened or copied |
| `AUTOPILOT_URL=http://127.0.0.1:5699 bun run start` | The page at `https://dev.job-autopilot.localhost`, updated while you type, on those made-up jobs |
| `bun run start` | The same on your own jobs. Start `jobpilot` first. **Buttons send for real** |
| `bun run test`, `bun run lint`, `bun run fmt` | Tests, checks and formatting |

[Portless](https://portless.sh) gives the page its address, `https://job-autopilot.localhost`. `jobpilot` starts it when needed, without a password, and it keeps running afterwards. On a new Mac, run `ui/node_modules/.bin/portless trust` once so the browser accepts its certificate. Until then, or when portless cannot start, `http://localhost:5680` opens instead. That address always works.

`npm test` checks everything against a fake application site. Logs: `data/run.log` and `data/n8n.log`.
