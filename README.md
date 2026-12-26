# Live

An app for your event: the audience votes and asks from their phones, and the big screen moves by itself. Made by you with help from Claude.

Practice app of the Certidemy class. Don't write personal details.

## How to start

To keep this page, open each link in another tab: **Ctrl + click** (on a Mac, **Cmd + click**).

1. **Create your copy:** [click here to create your repository](https://github.com/new?template_owner=calicoj-dev&template_name=live-starter) and call it `live-` plus your event's name.
2. **Publish it:** in [Vercel](https://vercel.com/new), import your copy and press **Deploy**.
3. **Open your link.** The app tells you which step is next.
4. **Later:** connect the [Supabase](https://supabase.com/dashboard) database. The app shows you where.

## Where things are

| I want to change | It is in |
| --- | --- |
| The event's name, place and tagline | `lib/config.ts` |
| The colors | `app/globals.css` |
| What the audience sees | `app/page.tsx` |
| What the owner runs | `app/control/` |
| The database tables | `supabase/sql/` |

You don't have to edit these files: ask Claude for the change. The rules it follows are in [`AGENTS.md`](AGENTS.md).

**One vote per phone is not one vote per person.** It is good for livening up an event, not for an election.

How is your app doing? Open `/api/status` at the end of your link.
