"use client";

import CrudManager from "@/components/erp/CrudManager";
import { Badge, PageHeader } from "@/components/erp/ui";
import useAuth from "@/features/auth/hooks/useAuth";
import { ROLE_LABELS, formatDateTime } from "@/lib/erp";

export default function FranchiseNotices() {
  const { profile } = useAuth();
  return (
    <div className="space-y-6">
      <PageHeader title="Franchise notices" description="Announcements shown in every school's portals (optionally only to one role)." />
      <CrudManager
        table="notifications"
        scoped={false}
        queryKey={["notifications", "franchise"]}
        modifyQuery={(q) => q.is("school_id", null)}
        entityName="notice"
        addLabel="Post notice"
        canEdit={false}
        searchKeys={["title", "body"]}
        columns={[
          { key: "created_at", label: "Posted", render: (r) => formatDateTime(r.created_at) },
          { key: "title", label: "Notice", className: "max-w-md whitespace-normal", render: (r) => <div><p className="font-medium">{r.title}</p><p className="text-xs text-muted-foreground line-clamp-2">{r.body}</p></div> },
          { key: "target_role", label: "Audience", render: (r) => <Badge tone="blue">{r.target_role ? ROLE_LABELS[r.target_role] : "Everyone"}</Badge> },
        ]}
        fields={[
          { name: "title", label: "Title", required: true, full: true },
          { name: "body", label: "Message", type: "textarea", rows: 5 },
          { name: "target_role", label: "Audience", type: "select", placeholder: "Everyone", options: ["admin", "teacher", "parent", "student", "accountant", "front_office", "librarian", "transport_manager"].map((r) => ({ value: r, label: ROLE_LABELS[r] })) },
        ]}
        toRow={(v) => ({ school_id: null, title: v.title.trim(), body: v.body || null, target_role: v.target_role || null, created_by: profile.id })}
      />
    </div>
  );
}
