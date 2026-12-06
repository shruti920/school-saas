"use client";

import { usePathname } from "next/navigation";
import AuthGuard from "@/features/auth/guards/AuthGuard";
import useAuth from "@/features/auth/hooks/useAuth";
import PortalShell from "@/components/erp/PortalShell";
import { EmptyState } from "@/components/erp/ui";
import { PORTALS, navItemFor } from "@/features/erp/navigation";
import { ShieldAlert } from "lucide-react";

function PortalBody({ children, headerExtra }) {
  const { profile } = useAuth();
  const pathname = usePathname();
  const portal = PORTALS[profile.role];
  const item = navItemFor(portal.nav, pathname);
  const denied = item?.roles && !item.roles.includes(profile.role);

  return (
    <PortalShell title={portal.title} nav={portal.nav} headerExtra={headerExtra}>
      {denied ? (
        <EmptyState icon={ShieldAlert} title="No access" message="Your role does not have access to this section. Ask your school admin if you need it." />
      ) : (
        children
      )}
    </PortalShell>
  );
}

/** Guard + shell for a portal. `roles` = who may enter this route tree. */
export default function Portal({ roles, children, headerExtra }) {
  return (
    <AuthGuard roles={roles}>
      <PortalBody headerExtra={headerExtra}>{children}</PortalBody>
    </AuthGuard>
  );
}
