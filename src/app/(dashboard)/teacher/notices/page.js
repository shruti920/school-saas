"use client";

import { useState } from "react";
import { LoadingBlock, PageHeader, TabBar } from "@/components/erp/ui";
import { NoticeFeed, NoticeManager } from "@/features/erp/Communication";
import useTeacherScope from "@/features/teacher/useTeacherScope";

export default function TeacherNotices() {
  const scope = useTeacherScope();
  const [tab, setTab] = useState("inbox");
  return (
    <div className="space-y-6">
      <PageHeader title="Notices" />
      <TabBar
        tabs={[
          { value: "inbox", label: "Inbox" },
          { value: "post", label: "Post to my classes" },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "inbox" ? <NoticeFeed /> : scope.loading ? <LoadingBlock /> : <NoticeManager allowedClasses={scope.classes} />}
    </div>
  );
}
