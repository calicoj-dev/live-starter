"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { myDevice } from "@/lib/device";
import { createClient } from "@/lib/supabase/server";

const MESSAGES: Record<string, string> = {
  CLOSED: "Voting has already closed. That vote was not saved.",
  FULL: "This poll reached the maximum number of votes.",
};

export async function vote(form: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("cast_vote", { p_option: String(form.get("option")), p_device: await myDevice() });
  if (error) redirect(`/?error=${encodeURIComponent(MESSAGES[error.message] ?? error.message)}`);
  revalidatePath("/");
  redirect("/");
}
