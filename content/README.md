# Program content

Fill these three sheets and I load them into Supabase with a script. Open each CSV in
Google Sheets or Numbers, keep the header row exactly as it is, and export back to CSV
with the same file name. The first rows are examples taken from the demo "Painkillers"
program: replace or delete them.

## programs.csv — one row per program

| column | what to write |
|---|---|
| id | short name, lowercase with dashes, never changes: `painkillers`, `upper-armor` |
| title / subtitle | as shown on the program card |
| category | `LOWER` or `UPPER` body. Vert only: required for Vert, leave empty for Academy |
| label | the small caps tag on the card, e.g. `SALTO VERTICAL`, `FUERZA` |
| summary | the card text in Explore on big phones (3 lines, **75 characters max**) |
| summary_short | the same idea for small phones (2 lines, **50 characters max**); without it, `summary` is cut |
| description | the longer text on the program page |
| equipment | e.g. `Sin material`, `Gimnasio` |
| days_per_week | 2 to 5 |
| suggested_days | the days you'd recommend, separated by `\|`: `L\|M\|J\|V` (L M X J V S D) |
| min_rest_hours | minimum rest between two sessions of this program, e.g. `24` or `48` (optional) |
| months | how long the program is |
| price_eur | one-time price, e.g. `59,90`. Rule: 1.5–2× the program length in monthly subscription (9,90 €/month), so subscribing is the better deal; the importer warns outside that range |
| tags | filter chips, separated by `\|` |
| featured | `yes` to show it first |
| badge | optional tag on the card image, e.g. `HOME`, `GYM` |
| launch_hint | optional, coming-soon only: line under the card, e.g. `Disponible en enero` |
| image | optional card photo: a `.jpg` in `content/images/`, landscape about 1.8:1 (e.g. 768×427), cropped to what should show. Uploaded to the public images bucket |
| cover | optional photo at the top of the program screen: a square `.jpg` in `content/images/` (e.g. 768×768), with more of the picture than the card. Without it the program uses `image` |
| status | `available` (default) or `coming-soon`: listed in Explore as "Próximamente" but can't be opened. A coming-soon program only needs id, title, subtitle, category (Vert), summary, description and tags; `months` and the schedule can wait |
| product_line | `vert` (default: physical training for basketball) or `academy` (basketball skills). First filter row in Explore |
| kind | `program` (default: a plan of weeks and days) or `course` (lessons on technique). Courses get a CURSO tag on the card |

## exercises.csv — one row per movement, written once and reused

| column | what to write |
|---|---|
| id | short name, lowercase with dashes: `box-jumps` |
| title | as shown in the workout |
| cues | the "Claves", separated by `\|` |
| demo_video / tutorial_video | the video file names (leave empty if you don't have them yet) |
| tutorial_summary | one line describing the tutorial |

## schedule.csv — one row per exercise per training day

| column | what to write |
|---|---|
| program_id | the `id` from programs.csv |
| weeks | one week (`5`) or a range (`1-4`) when those weeks repeat the same session |
| day | training day in the week: 1, 2, 3… |
| day_title / day_subtitle / day_description | the day's texts (repeat them on each row of that day) |
| minutes | approximate session length |
| order | exercise position in the session: 1, 2, 3… |
| exercise_id | the `id` from exercises.csv |
| sets | number of sets |
| reps | free text: `6 reps`, `8 reps por pierna`, `30 s` |
| rest_seconds | rest between sets in seconds, `0` for none |
| load | optional, free text shown after the reps: weight (`70%` of the 1RM, `RPE 8`, `20 kg`), box height for jumps (`Cajón de 40 cm`), or a progression note. Empty for bodyweight |

Weeks are numbered through the whole program (a 3-month program has weeks 1–12).

## English

Any text column can have an English twin with `_en` at the end (`summary_en`, `tags_en`, `title_en`, `cues_en`, `day_subtitle_en`, `load_en`…). The app shows it to users with the app in English and falls back to the Spanish column when the `_en` one is empty.

## Loading

```sh
node scripts/import-content.mjs                                     # check the sheets, uploads nothing
node --env-file=.env.local scripts/import-content.mjs --apply       # upload
node --env-file=.env.local scripts/import-content.mjs --apply --prune  # also delete programs not in programs.csv
node --env-file=.env.local scripts/import-content.mjs --apply --videos <dir>  # also upload the .mp4 files
```

Re-running after editing a sheet updates rows in place, so users keep their progress.

`--videos <dir>` uploads every `demo_video` and `tutorial_video` file from `<dir>` to the public `images` bucket (`exercise-loops/` and `exercise-tutorials/`) and links each one in the `videos` table. Upload the compressed `.mp4` files, not the camera `.MOV` originals. Loops must be square (1:1) and silent; the import stops otherwise. Without `--videos`, the import checks that every linked file is already in storage.

Loops are stored with a version suffix (`06a Pin half squat.mp4` becomes `exercise-loops/06a-pin-half-squat-v2.mp4`). The app keeps each loop on the phone by file name, so a clip re-uploaded under the same name would never reach users who already have it. When you replace loops, raise `LOOP_VERSION` in `scripts/import-content.mjs` (v3, v4…) and run with `--videos`.
