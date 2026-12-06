"use client";

import { useState } from "react";
import { PageHeader, TabBar } from "@/components/erp/ui";
import useAuth from "@/features/auth/hooks/useAuth";
import { NoticeFeed, NoticeManager } from "@/features/erp/Communication";

export default function NoticesPage() {
  const { profile } = useAuth();
  const [tab, setTab] = useState("manage");
  return (
    <div className="space-y-6">
      <PageHeader title="Notices" description="Circulars and announcements. Target everyone, a role (e.g. parents) or a single class." />
      <TabBar
        tabs={[
          { value: "manage", label: "Posted notices" },
          { value: "inbox", label: "My inbox" },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "manage" ? <NoticeManager key={profile.id} /> : <NoticeFeed />}
    </div>
  );
}
