import Link from "next/link";
import { Bars } from "@/components/bars";
import { Live } from "@/components/live";
import { ConnectSupabaseNotice, CreateTableNotice } from "@/components/steps";
import { Qr } from "@/components/qr";
import { Timer } from "@/components/timer";
import { EVENT, supabaseConnected } from "@/lib/config";
import { currentPoll } from "@/lib/polls";
import { publicLink } from "@/lib/link";
import { tableMissing } from "@/lib/errors";
import type { Question } from "@/lib/questions";
import { createClient } from "@/lib/supabase/server";

// The room's screen. It covers the menu and reads from far away. It shows nothing the audience can't see.
export default async function Screen() {
  if (!supabaseConnected()) return <ConnectSupabaseNotice />;
  const supabase = await createClient();
  const [{ poll, error }, { data: questions, error: questionsError }, link] = await Promise.all([
    currentPoll(supabase),
    supabase.rpc("see_questions", { p_device: null }),
    publicLink(),
  ]);
  if (tableMissing(error)) return <CreateTableNotice table="polls" file="01_base.sql" />;
  if (tableMissing(questionsError)) return <CreateTableNotice table="questions" file="03_questions.sql" />;
  // If the owner opens the screen, the function returns all of them: only the published ones go here.
  const visible = ((questions ?? []) as Question[]).filter((p) => p.status === "visible").slice(0, 3);

  return (
    <div className="fixed inset-0 z-10 overflow-auto bg-stone-950 text-white">
      <div className="mx-auto grid min-h-full max-w-[1700px] gap-10 p-6 lg:grid-cols-[1fr_19rem] lg:p-8 tall:lg:p-12">
        <div className="flex min-w-0 flex-col">
          <Link href="/" className="text-2xl text-white/70">{EVENT.name}</Link>
          {error && <p className="error mt-6">{error.message}</p>}
          {poll ? (
            <>
              <div className="mt-4 flex items-start justify-between gap-8">
                <h1 className="min-w-0 break-words text-4xl font-bold leading-tight tall:lg:text-6xl">{poll.question}</h1>
                {poll.closesAt && <Timer left={(Date.parse(poll.closesAt) - Date.now()) / 1000} className="text-5xl text-accent tall:lg:text-7xl" />}
              </div>
              <div className="mt-6 tall:mt-10"><Bars options={poll.options} total={poll.total} large /></div>
              <p className="mt-5 text-2xl text-white/80 tall:lg:text-3xl">{poll.total} {poll.total === 1 ? "vote" : "votes"} · {poll.open ? "Voting open" : "Voting closed"}</p>
            </>
          ) : (
            <h1 className="mt-6 text-4xl font-bold leading-tight lg:text-5xl">Open the page on your phone. We are about to start.</h1>
          )}
          {visible.length > 0 && (
            <section className="mt-auto pt-5 tall:pt-10">
              <h2 className="text-2xl text-white/70">Questions from the audience</h2>
              <ul className="mt-3 space-y-2 text-2xl tall:space-y-3 tall:lg:text-3xl">
                {visible.map((p) => (
                  <li key={p.id} className="flex items-baseline gap-5">
                    <span className="shrink-0 font-semibold tabular-nums text-accent">▲ {p.supports}</span>
                    <span className="min-w-0 break-words">{p.text}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <aside className="self-start">
          <Qr link={link} className="w-full rounded-2xl" />
          <p className="mt-4 text-center text-xl font-semibold">Take part from your phone</p>
          <p className="mt-1 break-all text-center text-lg text-white/70">{link.replace(/^https?:\/\//, "")}</p>
          <Live channel="screen" className="mt-4 justify-center text-white/70" />
        </aside>
      </div>
    </div>
  );
}
