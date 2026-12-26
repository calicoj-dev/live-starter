import { redirect } from "next/navigation";
import { SubmitButton } from "@/components/submit-button";
import { Live } from "@/components/live";
import { ConnectSupabaseNotice, CreateTableNotice, OwnerOnly } from "@/components/steps";
import { supabaseConnected } from "@/lib/config";
import { tableMissing } from "@/lib/errors";
import { currentProfile } from "@/lib/profile";
import type { Question } from "@/lib/questions";
import { createClient } from "@/lib/supabase/server";
import { changeStatus } from "./actions";

type Status = Question["status"];

const GROUPS: { status: Status; title: string; buttons: [Status, string][] }[] = [
  { status: "to_review", title: "To review", buttons: [["visible", "Publish"], ["hidden", "Hide"]] },
  { status: "visible", title: "Published", buttons: [["answered", "It was answered"], ["hidden", "Hide"]] },
  { status: "answered", title: "Answered", buttons: [["visible", "Publish again"]] },
  { status: "hidden", title: "Hidden", buttons: [["visible", "Publish"]] },
];

// The owner decides which audience questions are published.
export default async function Review({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (!supabaseConnected()) return <ConnectSupabaseNotice />;
  const profile = await currentProfile();
  if (!profile) redirect("/sign-in");
  if (profile.missingTable) return <CreateTableNotice table="profiles" file="01_base.sql" />;
  if (!profile.isOwner) return <OwnerOnly />;
  const { error } = await searchParams;
  const supabase = await createClient();
  const { data, error: failure } = await supabase.rpc("see_questions", { p_device: null });
  if (tableMissing(failure)) return <CreateTableNotice table="questions" file="03_questions.sql" />;
  const list = (data ?? []) as Question[];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Questions from the audience</h1>
        <Live channel="screen" />
      </div>
      {(error || failure) && <p className="error">{error ?? failure?.message}</p>}
      {!list.length && !failure && <p className="text-stone-700">There are no questions yet. Share your link.</p>}
      {GROUPS.map((g) => {
        const theirs = list.filter((p) => p.status === g.status);
        if (!theirs.length) return null;
        return (
          <section key={g.status}>
            <h2 className="text-lg font-semibold">{g.title} ({theirs.length})</h2>
            <ul className="mt-3 space-y-3">
              {theirs.map((p) => (
                <li key={p.id} className="card flex flex-wrap items-center gap-3">
                  <p className="min-w-48 flex-1 break-words">{p.text} <span className="whitespace-nowrap text-stone-600">▲ {p.supports}</span></p>
                  {g.buttons.map(([status, name], i) => (
                    <form key={status} action={changeStatus}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="status" value={status} />
                      <SubmitButton className={i ? "button-light" : "button"}>{name}</SubmitButton>
                    </form>
                  ))}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
