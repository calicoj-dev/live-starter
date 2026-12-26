import Link from "next/link";
import { vote } from "@/app/actions";
import { Bars } from "@/components/bars";
import { SubmitButton } from "@/components/submit-button";
import { Live } from "@/components/live";
import { ConnectSupabaseNotice, CreateTableNotice } from "@/components/steps";
import { Timer } from "@/components/timer";
import { readDevice } from "@/lib/device";
import { EVENT, supabaseConnected } from "@/lib/config";
import { currentPoll } from "@/lib/polls";
import { tableMissing } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

// What the audience sees on their phone. No account needed.
export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div className="mx-auto max-w-xl space-y-8">
      <section>
        <p className="text-stone-600">{EVENT.place}</p>
        <h1 className="mt-1 text-4xl font-bold tracking-tight text-primary">{EVENT.name}</h1>
        <p className="mt-2 text-lg text-stone-700">{EVENT.tagline}</p>
      </section>
      {error && <p className="error">{error}</p>}
      {supabaseConnected() ? <Voting /> : <ConnectSupabaseNotice />}
      <p className="text-center text-sm text-stone-600">Practice app. Your vote does not carry your name: your phone keeps a random code so we count one vote per phone.</p>
    </div>
  );
}

async function Voting() {
  const [supabase, device] = await Promise.all([createClient(), readDevice()]);
  const { poll, error } = await currentPoll(supabase);
  if (tableMissing(error)) return <CreateTableNotice table="polls" file="01_base.sql" />;
  if (error) return <p className="error">{error.message}</p>;
  if (!poll) return <NoPoll />;

  const { data: myVote } = device ? await supabase.rpc("my_vote", { p_poll: poll.id, p_device: device }) : { data: null };
  return (
    <section className="card space-y-5">
      <div className="flex items-center justify-between gap-4">
        <Live channel="room" />
        {poll.closesAt && <Timer left={(Date.parse(poll.closesAt) - Date.now()) / 1000} className="text-2xl text-primary" />}
      </div>
      <h2 className="break-words text-2xl font-semibold">{poll.question}</h2>
      {poll.open ? (
        <>
          <ul className="space-y-3">
            {poll.options.map((o) => (
              <li key={o.id}>
                <form action={vote}>
                  <input type="hidden" name="option" value={o.id} />
                  <SubmitButton sending="Sending your vote…" className={`${o.id === myVote ? "button" : "button-light"} min-h-14 w-full text-lg`}>
                    {o.id === myVote ? `✓ ${o.text}` : o.text}
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
          <p className="text-stone-700">{myVote ? "Your vote is saved. You can change it while voting is open." : "Tap an answer."}</p>
        </>
      ) : (
        <>
          <Bars options={poll.options} total={poll.total} />
          <p className="text-stone-700">Voting closed with {poll.total} {poll.total === 1 ? "vote" : "votes"}.</p>
        </>
      )}
    </section>
  );
}

async function NoPoll() {
  const supabase = await createClient();
  const { data: hasOwner } = await supabase.rpc("has_owner");
  if (hasOwner === false) {
    return (
      <section className="card space-y-4">
        <p className="text-lg">This app has no owner yet.</p>
        <Link href="/sign-up" className="button">Create my owner account</Link>
      </section>
    );
  }
  return (
    <section className="card space-y-4">
      <Live channel="room" />
      <p className="text-lg">There is nothing to vote on yet. Leave this page open.</p>
    </section>
  );
}
