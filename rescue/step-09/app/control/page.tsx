import { redirect } from "next/navigation";
import { Bars } from "@/components/bars";
import { SubmitButton } from "@/components/submit-button";
import { Live } from "@/components/live";
import { ConnectSupabaseNotice, CreateTableNotice, OwnerOnly } from "@/components/steps";
import { Timer } from "@/components/timer";
import { supabaseConnected } from "@/lib/config";
import { withVotes, takesVotes } from "@/lib/polls";
import { tableMissing } from "@/lib/errors";
import { currentProfile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { openPoll, deletePoll, deleteVotes, closePoll, createPoll } from "./actions";

const STATUSES: Record<string, string> = { draft: "Not opened", open: "Open", closed: "Closed" };

// The owner runs the event from here.
export default async function Control({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (!supabaseConnected()) return <ConnectSupabaseNotice />;
  const profile = await currentProfile();
  if (!profile) redirect("/sign-in");
  if (profile.missingTable) return <CreateTableNotice table="profiles" file="01_base.sql" />;
  if (!profile.isOwner) return <OwnerOnly />;
  const { error } = await searchParams;
  const supabase = await createClient();
  const { data, error: failure } = await supabase.from("polls").select("*").order("created_at", { ascending: false });
  if (tableMissing(failure)) return <CreateTableNotice table="polls" file="01_base.sql" />;
  // Without the `closes_at` column, the timer SQL has not been run yet.
  if (data?.length && !("closes_at" in data[0]!)) return <CreateTableNotice table="polls" file="04_timer.sql" />;
  const polls = await Promise.all((data ?? []).map(async (e) => ({ ...e, ...(await withVotes(supabase, e.id)), live: takesVotes(e) })));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Control</h1>
        <Live channel="screen" />
      </div>
      {(error || failure) && <p className="error">{error ?? failure?.message}</p>}
      <form action={createPoll} className="card space-y-4">
        <div>
          <label className="label" htmlFor="question">New question to vote on</label>
          <input className="field" id="question" name="question" required minLength={3} maxLength={140} />
        </div>
        <div>
          <label className="label" htmlFor="options">Answers, one per line</label>
          <textarea className="field" id="options" name="options" required rows={4} />
        </div>
        <SubmitButton sending="Saving…">Save</SubmitButton>
      </form>
      {!polls.length && !failure && <p className="text-stone-700">There are no polls yet. Create the first one.</p>}
      <ul className="space-y-4">
        {polls.map((e) => (
          <li key={e.id} className={`card space-y-4 ${e.live ? "border-2 border-primary" : ""}`}>
            <div className="flex items-start justify-between gap-4">
              <h2 className="min-w-0 break-words text-lg font-semibold">{e.question}</h2>
              <p className={`shrink-0 text-sm ${e.live ? "font-semibold text-primary" : "text-stone-600"}`}>
                {e.status === "open" && !e.live ? "Time is up" : STATUSES[e.status]}{" "}
                {e.live && e.closes_at && <Timer left={(Date.parse(e.closes_at) - Date.now()) / 1000} />}
              </p>
            </div>
            <Bars options={e.options} total={e.total} />
            <div className="flex flex-wrap items-center gap-3">
              {e.live ? (
                <form action={closePoll}>
                  <input type="hidden" name="id" value={e.id} />
                  <SubmitButton className="button" sending="Closing…">Close voting</SubmitButton>
                </form>
              ) : (
                <form action={openPoll} className="flex flex-wrap items-center gap-3">
                  <input type="hidden" name="id" value={e.id} />
                  <select className="field w-auto" name="seconds" defaultValue="0" aria-label="Time to vote">
                    <option value="0">No timer</option>
                    <option value="30">30 seconds</option>
                    <option value="60">1 minute</option>
                    <option value="180">3 minutes</option>
                  </select>
                  <SubmitButton className="button" sending="Opening…">Open voting</SubmitButton>
                </form>
              )}
              {e.total > 0 && (
                <form action={deleteVotes}>
                  <input type="hidden" name="id" value={e.id} />
                  <SubmitButton className="button-light" sending="Deleting…">Delete votes</SubmitButton>
                </form>
              )}
              {!e.live && (
                <form action={deletePoll}>
                  <input type="hidden" name="id" value={e.id} />
                  <SubmitButton className="button-light" sending="Deleting…">Delete poll</SubmitButton>
                </form>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
