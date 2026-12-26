import type { PostgrestError } from "@supabase/supabase-js";
import type { Base } from "@/lib/supabase/server";

export type Option = { id: string; text: string; votes: number };
export type Poll = { id: string; question: string; open: boolean; options: Option[]; total: number; closesAt: string | null };

type Row = { id: string; question: string; status: string; closes_at?: string | null };

// It takes votes if it is open and its timer, if it has one, has not reached zero.
export const takesVotes = (e: { status: string; closes_at?: string | null }) =>
  e.status === "open" && (!e.closes_at || Date.parse(e.closes_at) > Date.now());

// The poll on the screen: the last one opened. If it already closed, its results show.
export async function currentPoll(supabase: Base): Promise<{ poll: Poll | null; error: PostgrestError | null }> {
  const { data, error } = await supabase.from("polls").select("*").neq("status", "draft").order("opened_at", { ascending: false }).limit(1);
  const row = data?.[0] as Row | undefined;
  if (error || !row) return { poll: null, error };
  const open = takesVotes(row);
  const { options, total } = await withVotes(supabase, row.id);
  return { poll: { id: row.id, question: row.question, open, options, total, closesAt: open ? (row.closes_at ?? null) : null }, error: null };
}

// A poll's answers, in order and with their votes.
export async function withVotes(supabase: Base, poll: string): Promise<{ options: Option[]; total: number }> {
  const [{ data: options }, { data: count }] = await Promise.all([
    supabase.from("options").select("id, text").eq("poll", poll).order("position"),
    supabase.rpc("count_votes", { p_poll: poll }),
  ]);
  const votes = new Map((count as { option: string; votes: number }[] | null)?.map((c) => [c.option, Number(c.votes)]));
  const list = (options ?? []).map((o) => ({ id: o.id as string, text: o.text as string, votes: votes.get(o.id) ?? 0 }));
  return { options: list, total: list.reduce((sum, o) => sum + o.votes, 0) };
}
