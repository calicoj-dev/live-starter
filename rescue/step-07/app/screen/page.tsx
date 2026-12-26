import Link from "next/link";
import { Bars } from "@/components/bars";
import { Live } from "@/components/live";
import { ConnectSupabaseNotice, CreateTableNotice } from "@/components/steps";
import { Qr } from "@/components/qr";
import { EVENT, supabaseConnected } from "@/lib/config";
import { currentPoll } from "@/lib/polls";
import { publicLink } from "@/lib/link";
import { tableMissing } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

// The room's screen. It covers the menu and reads from far away. It shows nothing the audience can't see.
export default async function Screen() {
  if (!supabaseConnected()) return <ConnectSupabaseNotice />;
  const supabase = await createClient();
  const [{ poll, error }, link] = await Promise.all([
    currentPoll(supabase),
    publicLink(),
  ]);
  if (tableMissing(error)) return <CreateTableNotice table="polls" file="01_base.sql" />;

  return (
    <div className="fixed inset-0 z-10 overflow-auto bg-stone-950 text-white">
      <div className="mx-auto grid min-h-full max-w-[1700px] gap-10 p-6 lg:grid-cols-[1fr_19rem] lg:p-8 tall:lg:p-12">
        <div className="flex min-w-0 flex-col">
          <Link href="/" className="text-2xl text-white/70">{EVENT.name}</Link>
          {error && <p className="error mt-6">{error.message}</p>}
          {poll ? (
            <>
              <h1 className="mt-4 min-w-0 break-words text-4xl font-bold leading-tight tall:lg:text-6xl">{poll.question}</h1>
              <div className="mt-6 tall:mt-10"><Bars options={poll.options} total={poll.total} large /></div>
              <p className="mt-5 text-2xl text-white/80 tall:lg:text-3xl">{poll.total} {poll.total === 1 ? "vote" : "votes"} · {poll.open ? "Voting open" : "Voting closed"}</p>
            </>
          ) : (
            <h1 className="mt-6 text-4xl font-bold leading-tight lg:text-5xl">Open the page on your phone. We are about to start.</h1>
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
