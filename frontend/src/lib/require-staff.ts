import { redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

/** Route guard: only admins and analysts may open the page, even by typing its address. */
export async function requireStaff() {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw redirect({ to: "/login" });

  const { data: roles, error } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id);
  // Fail closed: a lookup error counts as "not staff".
  if (error || !roles?.some((r) => r.role === "admin" || r.role === "analyst")) {
    throw redirect({ to: "/dashboard" });
  }
}
