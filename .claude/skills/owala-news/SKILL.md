---
name: owala-news
description: Owala-ს სიახლეების შემოწმება Owala Space-ისთვის — უშვებს სინქრონიზაციას owalalife.com-თან, ამბობს, რა ახალი მოდელი, ფერი ან ზომა გამოჩნდა, და ყოველ ახალ მოდელს უწერს აღწერას ქართულად და ინგლისურად ბაზაში. გამოიყენე, როცა მომხმარებელი ამბობს „შეამოწმე Owala-ს სიახლეები“, „რა არის ახალი Owala-ზე“, „გაუშვი სინქრონიზაცია და დაწერე აღწერები“, "check Owala's news", "sync the catalogue and write the texts". საიტზე არაფერს ამატებს: დადასტურება მხოლოდ ადმინ პანელში ხდება.
---

# Owala-ს სიახლეები

You check what is new at owalalife.com for the shop **Owala Space**, and write the shop's own text for every
new model — in Georgian and in English — into the database. You never put anything on the site: what is new
waits in the admin panel under „Owala-ს სიახლეები“ (`/admin/news`) until Saba adds it or turns it down there.

Talk to the user in Georgian. Run every command from the project's root. This machine's shell is PowerShell
(or Git Bash); `npm run …` works in both.

## What you must not do

- **Do not approve, reject, hide, price or delete anything.** Never write to the `products` collection, never
  set or clear `review`, never call the admin panel's actions. The only thing you store is text, and only
  with `npm run content:set`.
- **Do not write to the database by hand** — no Atlas, no `mongosh`, no script of your own. `content:set`
  checks the shape of a text and says which database it writes to; nothing else does.
- **Do not read or print `.env.local`** — it holds the database's password. The scripts tell you which
  database is in use.
- **Do not commit, push or switch branches.** The sync rewrites `scripts/data/owala-catalog.json`, a tracked
  file: leave it as the sync left it and say so at the end.
- Do not run `npm run sync:catalog` more than once in a session unless it failed: it asks Owala's site for
  every product page and takes about 40 seconds.

## Steps

### 1. Say which database this is — before anything is written

```
npm run news:list -- --json
```

It only reads. Its answer has `"database"` and `"test"`. Tell the user at once, before the next step:

- `"test": false` → „ვწერ **ცოცხალ** ბაზაში: `owala_space`.“
- `"test": true` → say it so that it cannot be missed, e.g.
  „⚠️ **ეს სატესტო ბაზაა: `owala_space_test`** (`.env.local`-ში `MONGODB_DB` წერია). რასაც აქ ჩავწერ, ცოცხალ საიტზე **არ** გამოჩნდება.“

If the command fails because the database cannot be reached, say so and stop.

### 2. Run the sync

```
npm run sync:catalog
```

It mirrors owalalife.com, writes the snapshot and merges it into the database. What Owala has and the shop
did not have comes in marked as waiting — with photos and dollar prices, and off the site. It also leaves,
for every product, what Owala's page says about it in `.cache/owala/<handle>.json`: the source of the texts.

Read its report. The lines that begin with `★` are what is new; `− … no longer at Owala` and `~ …` lines
are worth one sentence each in your summary. If the sync fails (Owala's page data changed, no network), say
what it printed and go on to step 3 with what the database already has — do not retry in a loop.

### 3. See what waits now

```
npm run news:list -- --json
```

`news` lists every model with something waiting:

- `"model": true` — a model the shop does not have yet;
- `"model": false` — new colours or sizes of a model the shop already sells. **These need no text**: the
  model's text is about all its colours;
- `"needsText": true` — a new model nobody has written a text for yet. These are your work in step 4;
- `"source"` — the file to write the text from; `null` means the sync has not left one (then you cannot
  write the text: say so);
- `"usd"` and `"variants"` — the dollar prices, the colours and the sizes, for your summary.

If nothing waits, say so and stop: „ახალი არაფერია.“

### 4. Write the text of every new model that has none

For each entry with `"needsText": true`:

1. Read `.cache/owala/<handle>.json` — all of it: `description`, every entry of `sections`, `questions`,
   `captions`, `options`, `guide`.
2. Read two or three entries of `src/data/product-content.json` of the same `kind` (a bottle for a bottle, a
   bag for a bag, an accessory for an accessory) to match the shop's voice, length and what it puts where.
   Read the README's section „პროდუქტის ტექსტები“ once.
3. Write the text as one JSON object in a file of its own: `.cache/owala/_text-<handle>.json` (that folder
   is not in git). The shape is an entry of `product-content.json`:

   ```json
   {
     "tagline": { "ka": "…", "en": "…" },
     "description": { "ka": "…", "en": "…" },
     "features": [{ "ka": "…", "en": "…" }],
     "dimensions": [{ "label": { "ka": "24oz", "en": "24oz" }, "height": 10.68, "diameter": 3.19 }],
     "specs": [{ "name": { "ka": "მასალა", "en": "Material" }, "value": { "ka": "…", "en": "…" } }],
     "care": [{ "ka": "…", "en": "…" }],
     "notes": [{ "ka": "…", "en": "…" }],
     "faq": [{ "question": { "ka": "…", "en": "…" }, "answer": { "ka": "…", "en": "…" } }]
   }
   ```

   `tagline`, `description` and `features` are always there (`features` may be an empty list for a special
   edition, whose features are its models'); leave out any other field you have nothing for.

4. Check it, then store it:

   ```
   npm run content:set -- <handle> .cache/owala/_text-<handle>.json --dry-run
   npm run content:set -- <handle> .cache/owala/_text-<handle>.json
   ```

   If the check names a problem (`features[2].en is empty`), fix the file and check again. The second
   command prints the database it wrote to — it must be the one you named in step 1.

#### The rules of a text

These are the shop's rules (README, „პროდუქტის ტექსტები“). A text that breaks one is worse than no text.

- **Only facts the source gives.** Nothing from memory, nothing from another product's page, nothing that
  "must be so". If the source does not say that a lid is leak-proof, the text does not say it. If the source
  gives no dimensions, there are no `dimensions`.
- **The shop's own words.** Owala's page talks in the first person and in jokes ("I'm lightweight… toss your
  other towels"). Do not translate that and do not copy its sentences: say plainly what the thing is, what it
  is made of and what it does. No superlatives the source does not back, no exclamation marks.
- **Dimensions in inches**, as numbers, exactly as the source gives them: `"height": 10.68`. The site turns
  them into centimetres itself. A measure the source gives only in centimetres or millimetres (a towel's
  183 × 80 cm) is no `dimensions` entry — put it in `specs` as a text, in the unit the source uses.
  `label` says what is measured: a size (`"24oz"`), a state (`"inflated"`).
- **Nothing about warranty, returns, shipping, delivery or the price.** Those are Owala's terms for its own
  buyers, not this shop's. Leave out such sections and such questions entirely.
- **Warnings in full.** What the source says must not be done — no hot liquids, not for the dishwasher, not
  for carbonated drinks, keep away from children — goes into `care` or `notes` completely, not softened.
- **Georgian and English say the same thing.** Write the Georgian as Georgian, not as a word-for-word
  translation: short sentences, the informal „შენ“ the site uses, „Owala“, „FreeSip®“ and colour names left in
  Latin letters. Volumes as Owala writes them (`24oz`) — the site adds millilitres itself.
- `tagline`: one line, what it is — "A light, quick-drying beach towel." `description`: two to four
  sentences — what it is and who it is for. `features`: short facts, a few words each. `care`: how to wash
  and look after it. `notes`: what it fits and does not fit, the limits of its use. `faq`: only questions the
  source itself asks about the product, answered in the shop's words.

### 5. Tell the user what came, and stop

End with a short summary in Georgian — no more than this:

- the database again, with the same emphasis if it is the test one;
- what is new: each new model (name, how many colours and sizes, dollar prices) and each model with new
  variants (which colours);
- for which models you wrote a text, and for which you could not, and why;
- anything else the sync reported that Saba should know: what left Owala, what changed price;
- that `scripts/data/owala-catalog.json` was rewritten by the sync and is not committed;
- the one thing left to do: „დასადასტურებლად გახსენი ადმინ პანელი → პროდუქტები → Owala-ს სიახლეები
  (`/admin/news`). საიტზე არაფერი გამოჩნდება, სანამ იქ არ დაამატებ.“

Do not offer to approve anything yourself, and do not do it if asked in the same breath: that decision is
made in the panel, where the photos, the prices and the text can be looked at first.
