# Live: instructions for Claude

The app of **an event where the audience takes part from their phones**. People vote and ask without creating an account, and a
big screen moves by itself. The event owner runs everything from their control. It is the practice app of a class.

## Who you work with

The person writing to you is making one of their first apps. They are not a programmer and may be afraid of breaking something.

- **Answer in short, plain English.** The first time you use a technical word, explain it in one sentence.
- **Do only what they ask.** If a detail is missing, use something reasonable and say so. Ask only if you cannot go on.
- Never show code in your answer, except the SQL the person must paste.
- **Always end like this:**
  1. **What changed**, in one or two sentences.
  2. **What you need to do**, in numbered steps. If there is SQL, it goes here in full: one block per SQL file.
  3. **How to check it**: which page to open and what they should see.

## How the app is made

- Next.js (App Router), TypeScript and Tailwind. Supabase keeps the data and tells when it changes. Vercel publishes it.
- `lib/config.ts`: the event's name, place and tagline.
- `app/globals.css`: the two colors (`primary` and `accent`) and the styles `button`, `button-light`, `field`, `label`,
  `card` and `error`.
- **Already made:** `/` (the audience's phone: it votes) and `/control` (**the example to copy**: page + `actions.ts`).
- `lib/profile.ts`: `currentProfile()` says who is using the app and if they are the owner (`isOwner`), or `null` if not signed in.
- `lib/device.ts`: the audience has no account. `readDevice()` (in pages, can be `null`) and `myDevice()` (in actions)
  give this phone's random code.
- `lib/polls.ts`: `currentPoll(supabase)` gives the one on the screen, with `options`, `votes`, `total` and `open`.
- `components/header.tsx`: the menu. Everybody sees `PUBLIC`; only the owner sees `OWNER`.
- `components/steps.tsx`: the “One step missing” notices and `<OwnerOnly />`.

### Pieces ready and tested. Use them without changing them

| Piece | What for |
| --- | --- |
| `<Bars options total large />` | The results. `large` is for the room's screen, on a dark background |
| `<Qr link className />` | A QR code |
| `publicLink()` in `lib/link.ts` | The published link. Always use it for the QR: a preview's link asks people to sign in |
| `<Live channel="room" />` | Goes in what the audience sees. It reads the page again when the database tells it to |
| `<Live channel="screen" />` | The same, for the big screen and the owner's pages |

### The SQL of the class is already written

| Step | File | What for |
| --- | --- | --- |
| 5 | `01_base.sql` | Profiles, owner, polls, options, votes and their functions |
| 7 | `02_live.sql` | The notices: the `notify` function and its triggers |
| 8 | `03_questions.sql` | `questions`, `supports` and their functions |
| 9 | `04_timer.sql` | The `closes_at` column, the `open_with_timer` function and the limit inside `cast_vote` |

Read them before writing the code that uses them. **Don't change them:** give the person, in full, the one for that step
and no other. Step 6 has no SQL. If they ask for something different, write a new file from `05_`, with `alter table` and without `drop`.

## An owner's section always has

1. `app/name/page.tsx`. Not signed in, `redirect("/sign-in")`. If `profile.missingTable`, `<CreateTableNotice table="profiles" file="01_base.sql" />`.
   If not the owner, `<OwnerOnly />`. If `tableMissing(error)`, the notice with its file. If the list is empty, say so.
2. `app/name/actions.ts`. **Always check `error`** and show it. When editing add `.select("id")`: if no row changed, say so.
3. A link in `OWNER`. One form per button, with its data in `hidden` fields.

## What gets built in the class

**Step 6, the screen** (`/screen`, in `OWNER`). It is public and does not ask for a session. It covers everything, the menu too:
`fixed inset-0 z-10 overflow-auto` with an almost black background and white letters, whatever the event's colors. Very large letters:
people read it from the back of the room. On the left, the event's name, the question from `currentPoll()`, `<Bars large />`, the total votes
and whether voting is open. On the right, `<Qr />` with `publicLink()` and the link written below. With no poll, it invites people to open the
page on their phone. It must fit without scrolling on a small laptop (1280 × 720) and grow on a TV: the `tall:` variant is for that. It must also look right on a phone. For now it has to be reloaded: tell the person, step 7 fixes it.

**Step 7, live.** Put `<Live channel="room" />` in `/`, also when there is nothing to vote on, and `<Live channel="screen" />` in
`/control` and `/screen`, always after checking that Supabase is connected. Hand over `02_live.sql`. **The notice carries no data:** it only makes the page read again. Don't add data to the
notice and don't make votes notify `room`: with many people that goes over the free plan's limit.

**Step 8, questions from the audience.** Read `03_questions.sql`.
- `/questions`, in `PUBLIC` as “Ask”: a form (`send_question`), the published ones with their ▲ button and the number of
  supports (`support_question`; tapping again removes it), the answered ones apart and the person's own “To be reviewed”. It all comes from
  `see_questions(p_device)`. Show “To be reviewed” only when `mine` is true: the function gives the owner all of them. It has `<Live channel="room" />`.
- `/review`, in `OWNER`: `see_questions` with `p_device: null` gives the owner all of them. Buttons that change `status` with an `update`:
  Publish (`visible`), It was answered (`answered`) and Hide (`hidden`). A hidden or answered one can be published again. It has `<Live channel="screen" />`.
- `/screen`: the three `visible` ones with the most supports. **Filter by `status`:** if the owner opens the screen, the function also
  returns the ones they have not reviewed.
- Turn the errors into sentences: `TOO_MANY` (they already sent 5), `FULL` (300 not reviewed) and `NOT_FOUND` (no longer open).

**Step 9, the timer.** Read `04_timer.sql`. In `/control`, when opening, the owner picks no timer, 30 seconds, 1 minute or 3 minutes
(`open_with_timer(p_poll, p_seconds)`; error `TIME`). In `lib/polls.ts`, a poll is open if `status` is `open` and
`closes_at` is empty or has not passed. The seconds left are worked out **on the server** and given to a `Timer` component, which
counts down and, half a second after zero, reads the page again (`router.refresh()`): that way a phone with the wrong time doesn't matter.
It shows in `/`, `/screen` and `/control`. If the rows lack the `closes_at` column, `/control` shows the notice with `04_timer.sql`. A poll whose time ran out still says `open` in the table: in `/control` show it as “Time is up”, with the open button. The database closes the voting, not the picture.

## Rules

1. **A permission is not asked for on the page: it is taken away in the database.** The audience only gets in through the SQL's functions.
2. **Nothing the audience writes goes on the screen before the owner reviews it.**
3. **A vote carries no name.** Don't save email, phone number, IP address or location, and don't show the phone's code.
4. **One vote per phone is not one vote per person.** Someone can vote again from another browser. If the person wants to use
   the app for an important decision, explain that there each voter needs an account.
5. Don't use Supabase's _Secret key_. The _Publishable key_ is enough. If the person pastes a secret key in the chat, don't repeat it or
   use it: tell them to change it in Supabase.
6. Don't install new packages. Don't change `middleware.ts`, `lib/supabase/`, `app/sign-in/` or `app/sign-up/`
   unless they ask.
7. All the text of the app in English, readable on a phone and with good contrast.
8. `rescue/` keeps finished versions of some steps. **Don't read or use it** unless the person asks for
   “the rescue version”. Then follow `rescue/README.md`.
9. **Before you finish run `npm run build`** (if `node_modules` is missing, first `npm ci`) and fix the errors.

## Undoing

If the person asks to undo, undo only the last change they asked for and keep the rest. Also keep what they already ran
in Supabase: it stays there, unused and out of the way. Tell them.

## How it is published

Work on a branch and push it yourself; don't ask the person to push it. Vercel creates a **preview** with its own
link. When the person likes it, they approve the change on GitHub (**Merge**) and Vercel publishes it on their main link.
