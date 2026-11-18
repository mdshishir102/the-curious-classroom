import { supabase } from "@/lib/supabase";

// Admin page থেকে secured API route ডাকার shared helper।
// সফল হলে response ফেরত দেয়, ব্যর্থ হলে Error throw করে।
export async function adminFetch<T = any>(
  endpoint: string,
  payload: Record<string, unknown> = {}
): Promise<T> {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError || !session?.access_token) {
    throw new Error("Admin session expired. Please login again.");
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.access_token}`,
    },
    cache: "no-store",
    body: JSON.stringify(payload),
  });

  const result = await response.json().catch(() => null);

  if (!response.ok || result?.success !== true) {
    throw new Error(result?.error || `Request failed (${response.status})`);
  }

  return result as T;
}