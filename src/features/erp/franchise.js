"use client";

import { useQuery } from "@tanstack/react-query";
import { run } from "@/features/erp/hooks";
import { supabase } from "@/lib/supabase/client";

export function useFranchiseOverview() {
  return useQuery({ queryKey: ["franchise-overview"], queryFn: () => run(supabase.rpc("franchise_overview")) });
}

export function useSchools() {
  return useQuery({ queryKey: ["schools", "list"], queryFn: () => run(supabase.from("schools").select("id, name, state, is_active").order("name")) });
}
