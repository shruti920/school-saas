"use client";

import { createContext, useCallback, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase/client";

export const AuthContext = createContext(null);

async function fetchProfile(userId) {
  const { data, error } = await supabase
    .from("profiles")
    .select("*, school:schools(id, name, state, board_type)")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState({ user: null, profile: null, loading: true, error: null });

  const load = useCallback(async (user) => {
    if (!user) {
      setState({ user: null, profile: null, loading: false, error: null });
      return;
    }
    try {
      const profile = await fetchProfile(user.id);
      setState({
        user,
        profile,
        loading: false,
        error: profile ? null : "No profile found for this account. Ask your school admin to set it up.",
      });
    } catch (err) {
      setState({ user, profile: null, loading: false, error: err.message || "Could not load your profile." });
    }
  }, []);

  useEffect(() => {
    let active = true;
    // onAuthStateChange fires INITIAL_SESSION immediately, so it covers first load too.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "SIGNED_OUT") queryClient.clear();
      if (event === "TOKEN_REFRESHED") return;
      // Defer: calling Supabase inside this callback can deadlock the auth lock.
      setTimeout(() => {
        if (active) load(session?.user ?? null);
      }, 0);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [load, queryClient]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    queryClient.clear();
    setState({ user: null, profile: null, loading: false, error: null });
  }, [queryClient]);

  const refreshProfile = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    await load(data.user);
  }, [load]);

  const value = useMemo(
    () => ({
      ...state,
      role: state.profile?.role ?? null,
      schoolId: state.profile?.school_id ?? null,
      school: state.profile?.school ?? null,
      signOut,
      refreshProfile,
    }),
    [state, signOut, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
