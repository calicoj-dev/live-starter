"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const back = (error: string) => redirect(`/control?error=${encodeURIComponent(error)}`);

const MESSAGES: Record<string, string> = {
  PERMISSION: "Only the owner can do that.",
  OPTIONS: "Write 2 to 6 different answers, one per line.",
  TIME: "The timer goes from 10 seconds to 10 minutes.",
  NOT_FOUND: "That poll no longer exists.",
};

// Calls a database function. If something fails it says so; if not, it goes back to the page.
async function call(fn: string, args: Record<string, unknown>): Promise<never> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(fn, args);
  if (error) back(MESSAGES[error.message] ?? error.message);
  revalidatePath("/", "layout");
  redirect("/control");
}

export async function createPoll(form: FormData) {
  const question = String(form.get("question") ?? "").trim();
  const options = String(form.get("options") ?? "").split("\n").map((o) => o.trim()).filter(Boolean);
  if (question.length < 3 || question.length > 140) back("Write the question, 3 to 140 characters.");
  if (options.some((o) => o.length > 60)) back("Each answer can have up to 60 characters.");
  await call("create_poll", { p_question: question, p_options: options });
}

export async function openPoll(form: FormData) {
  const poll = String(form.get("id"));
  const seconds = Number(form.get("seconds") ?? 0);
  if (seconds) await call("open_with_timer", { p_poll: poll, p_seconds: seconds });
  await call("open_poll", { p_poll: poll });
}

export async function closePoll(form: FormData) {
  await call("close_poll", { p_poll: String(form.get("id")) });
}

export async function deleteVotes(form: FormData) {
  await call("delete_votes", { p_poll: String(form.get("id")) });
}

export async function deletePoll(form: FormData) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("polls").delete().eq("id", String(form.get("id"))).select("id");
  if (error || !data?.length) back(error?.message ?? "It was not deleted: that poll no longer exists or you are not the owner.");
  revalidatePath("/", "layout");
  redirect("/control");
}
