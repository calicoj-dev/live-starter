// Your event details. They are the first thing you will change.
export const EVENT = {
  name: "My Event",
  place: "Cali",
  tagline: "Take part from your phone. You don't need an account.",
};

export const APP_NAME = EVENT.name;

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export function supabaseConnected(): boolean {
  return SUPABASE_URL.startsWith("https://") && SUPABASE_KEY.length > 20;
}
