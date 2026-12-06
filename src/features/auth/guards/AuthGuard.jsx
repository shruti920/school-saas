"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import useAuth from "@/features/auth/hooks/useAuth";
import { homeForRole } from "@/lib/erp";
import { FullPageLoader, FullPageMessage } from "@/components/erp/ui";

/**
 * Client-side guard. The proxy already redirects anonymous users; this
 * enforces role-based access and handles accounts without a profile.
 * Real data protection is done by Postgres RLS.
 */
export default function AuthGuard({ children, roles = [] }) {
  const { user, profile, loading, error, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const allowed = !roles.length || (profile && roles.includes(profile.role));

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    } else if (profile && !allowed) {
      router.replace(homeForRole(profile.role));
    }
  }, [loading, user, profile, allowed, router, pathname]);

  if (loading || !user) return <FullPageLoader />;

  if (!profile) {
    return (
      <FullPageMessage
        title="Account not set up"
        message={error || "Your account has no profile yet."}
        action={{ label: "Sign out", onClick: async () => { await signOut(); router.replace("/login"); } }}
      />
    );
  }

  if (!profile.is_active) {
    return (
      <FullPageMessage
        title="Account disabled"
        message="Your account has been deactivated. Please contact the school office."
        action={{ label: "Sign out", onClick: async () => { await signOut(); router.replace("/login"); } }}
      />
    );
  }

  if (!allowed) return <FullPageLoader />;

  return children;
}
