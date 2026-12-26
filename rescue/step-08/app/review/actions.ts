"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function changeStatus(form: FormData) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("questions")
    .update({ status: String(form.get("status")) })
    .eq("id", String(form.get("id")))
    .select("id");
  if (error || !data?.length) {
    redirect(`/review?error=${encodeURIComponent(error?.message ?? "Nothing changed: that question no longer exists or you are not the owner.")}`);
  }
  revalidatePath("/", "layout");
  redirect("/review");
}
