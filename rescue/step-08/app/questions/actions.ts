"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { myDevice } from "@/lib/device";
import { createClient } from "@/lib/supabase/server";

const back = (error: string) => redirect(`/questions?error=${encodeURIComponent(error)}`);

const MESSAGES: Record<string, string> = {
  TOO_MANY: "You already sent 5 questions. Leave room for others.",
  FULL: "There are too many questions to review. Try again later.",
  NOT_FOUND: "That question is no longer open.",
};

export async function sendQuestion(form: FormData) {
  const text = String(form.get("text") ?? "").trim();
  if (text.length < 3 || text.length > 200) back("Write your question, 3 to 200 characters.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("send_question", { p_text: text, p_device: await myDevice() });
  if (error) back(MESSAGES[error.message] ?? error.message);
  revalidatePath("/questions");
  redirect("/questions?sent=1");
}

export async function support(form: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("support_question", { p_question: String(form.get("id")), p_device: await myDevice() });
  if (error) back(MESSAGES[error.message] ?? error.message);
  revalidatePath("/questions");
  redirect("/questions");
}
