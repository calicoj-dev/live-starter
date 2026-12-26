import { SubmitButton } from "@/components/submit-button";
import { Live } from "@/components/live";
import { ConnectSupabaseNotice, CreateTableNotice } from "@/components/steps";
import { readDevice } from "@/lib/device";
import { supabaseConnected } from "@/lib/config";
import { tableMissing } from "@/lib/errors";
import type { Question } from "@/lib/questions";
import { createClient } from "@/lib/supabase/server";
import { support, sendQuestion } from "./actions";

// The audience asks without an account. Nothing is published until the owner reviews it.
export default async function Questions({ searchParams }: { searchParams: Promise<{ error?: string; sent?: string }> }) {
  if (!supabaseConnected()) return <ConnectSupabaseNotice />;
  const { error, sent } = await searchParams;
  const [supabase, device] = await Promise.all([createClient(), readDevice()]);
  const { data, error: failure } = await supabase.rpc("see_questions", { p_device: device });
  if (tableMissing(failure)) return <CreateTableNotice table="questions" file="03_questions.sql" />;
  const list = (data ?? []) as Question[];
  const published = list.filter((p) => p.status === "visible");
  const answered = list.filter((p) => p.status === "answered");
  const waiting = list.filter((p) => p.status === "to_review" && p.mine);

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Questions</h1>
        <Live channel="room" />
      </div>
      {(error || failure) && <p className="error">{error ?? failure?.message}</p>}
      {sent && <p className="rounded-lg bg-green-50 p-3 text-green-800">Sent. It shows in the list once it is reviewed.</p>}
      <form action={sendQuestion} className="card space-y-4">
        <div>
          <label className="label" htmlFor="text">Your question</label>
          <textarea className="field" id="text" name="text" required minLength={3} maxLength={200} rows={3} />
          <p className="mt-1 text-sm text-stone-600">It does not carry your name. Don't write personal details.</p>
        </div>
        <SubmitButton sending="Sending…">Send question</SubmitButton>
      </form>
      {waiting.map((p) => (
        <p key={p.id} className="break-words rounded-xl border border-dashed border-stone-300 p-4 text-stone-700"><span className="block text-sm text-stone-600">To be reviewed</span>{p.text}</p>
      ))}
      <ul className="space-y-3">
        {published.map((p) => (
          <li key={p.id} className="card flex items-center gap-4">
            <p className="min-w-0 flex-1 break-words">{p.text}</p>
            <form action={support}>
              <input type="hidden" name="id" value={p.id} />
              <SubmitButton sending="…" className={`${p.supported ? "button" : "button-light"} min-w-16 tabular-nums`}>
                <span className="sr-only">{p.supported ? "Remove my support. " : "I want to know too. "}</span>▲ {p.supports}
              </SubmitButton>
            </form>
          </li>
        ))}
      </ul>
      {!published.length && !failure && <p className="text-stone-700">There are no published questions yet.</p>}
      {answered.length > 0 && (
        <section>
          <h2 className="font-semibold">Already answered</h2>
          <ul className="mt-2 space-y-2 text-stone-600">
            {answered.map((p) => <li key={p.id} className="break-words">✓ {p.text}</li>)}
          </ul>
        </section>
      )}
    </div>
  );
}
