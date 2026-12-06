"use client";

import { useState } from "react";
import { Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import CrudManager, { FormModal } from "@/components/erp/CrudManager";
import { Badge, PageHeader, Select, StatusBadge, TabBar } from "@/components/erp/ui";
import useAuth from "@/features/auth/hooks/useAuth";
import { run, useAction, useSchoolQuery, useStudents } from "@/features/erp/hooks";
import { studentOptions } from "@/features/erp/options";
import { supabase } from "@/lib/supabase/client";
import { classLabel, formatCurrency, formatDate, todayISO } from "@/lib/erp";

const FINE_PER_DAY = 2;

function addDays(iso, n) {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function IssuesTab() {
  const { profile } = useAuth();
  const [status, setStatus] = useState("out");
  const [returning, setReturning] = useState(null);
  const students = useStudents();
  const books = useSchoolQuery("library_books", (sid) => run(supabase.from("library_books").select("id, title, author, available_copies").eq("school_id", sid).order("title")));
  const today = todayISO();

  const doReturn = useAction(
    (v) => run(supabase.from("library_issues").update({ return_date: v.return_date, fine_amount: Number(v.fine_amount) || 0, status: "returned" }).eq("id", returning?.id)),
    { success: "Book returned", invalidate: ["library_issues", "library_books", "dashboard"], onSuccess: () => setReturning(null) }
  );

  const overdueDays = (r) => Math.max(0, Math.round((new Date(`${today}T00:00:00`) - new Date(`${r.due_date}T00:00:00`)) / 86400000));

  return (
    <>
      <CrudManager
        table="library_issues"
        select="*, book:library_books(title, author), student:students(full_name, admission_no, class:classes(name), section:sections(name))"
        order={{ column: "issue_date", ascending: false }}
        queryKey={["library_issues", status]}
        filters={status === "out" ? { status: "issued" } : status === "returned" ? { status: "returned" } : {}}
        entityName="issue"
        addLabel="Issue book"
        canEdit={false}
        canDelete={profile.role === "admin"}
        invalidate={["library_books", "dashboard"]}
        searchKeys={[(r) => r.book?.title, (r) => r.student?.full_name, (r) => r.student?.admission_no]}
        toolbar={
          <Select
            className="w-36"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            options={[
              { value: "out", label: "Issued" },
              { value: "returned", label: "Returned" },
              { value: "all", label: "All" },
            ]}
          />
        }
        columns={[
          { key: "book", label: "Book", render: (r) => <span className="font-medium">{r.book?.title}</span> },
          { key: "student", label: "Student", render: (r) => `${r.student?.full_name} (${classLabel(r.student?.class, r.student?.section)})` },
          { key: "issue_date", label: "Issued", render: (r) => formatDate(r.issue_date) },
          { key: "due_date", label: "Due", render: (r) => <span className={!r.return_date && r.due_date < today ? "text-red-500" : ""}>{formatDate(r.due_date)}</span> },
          { key: "return_date", label: "Returned", render: (r) => formatDate(r.return_date) },
          { key: "fine", label: "Fine", render: (r) => (Number(r.fine_amount) ? formatCurrency(r.fine_amount) : "—") },
          { key: "status", label: "Status", render: (r) => <StatusBadge status={r.return_date ? "returned" : r.due_date < today ? "overdue" : "issued"} /> },
        ]}
        rowActions={(r) =>
          r.return_date ? null : (
            <Button size="sm" variant="outline" onClick={() => setReturning(r)}>
              <Undo2 /> Return
            </Button>
          )
        }
        fields={[
          { name: "book_id", label: "Book", type: "select", required: true, full: true, options: (books.data || []).map((b) => ({ value: b.id, label: `${b.title}${b.author ? ` — ${b.author}` : ""} (${b.available_copies} available)`, disabled: b.available_copies < 1 })) },
          { name: "student_id", label: "Student", type: "select", required: true, full: true, options: studentOptions(students.data) },
          { name: "issue_date", label: "Issue date", type: "date", required: true },
          { name: "due_date", label: "Due date", type: "date", required: true },
        ]}
        defaults={{ issue_date: today, due_date: addDays(today, 14) }}
        toRow={(v) => ({ book_id: v.book_id, student_id: v.student_id, issue_date: v.issue_date, due_date: v.due_date, issued_by: profile.id, status: "issued" })}
      />
      <FormModal
        open={!!returning}
        onClose={() => setReturning(null)}
        title={`Return “${returning?.book?.title || ""}”`}
        description={returning && overdueDays(returning) ? `${overdueDays(returning)} day(s) late · suggested fine ₹${FINE_PER_DAY}/day` : "Returned on time"}
        fields={[
          { name: "return_date", label: "Return date", type: "date", required: true },
          { name: "fine_amount", label: "Fine (₹)", type: "number", min: 0 },
        ]}
        initial={returning ? { return_date: today, fine_amount: overdueDays(returning) * FINE_PER_DAY } : null}
        onSubmit={(v) => doReturn.mutate(v)}
        busy={doReturn.isPending}
        submitLabel="Mark returned"
      />
    </>
  );
}

export default function LibraryPage() {
  const [tab, setTab] = useState("issues");
  return (
    <div className="space-y-6">
      <PageHeader title="Library" description="Book catalogue, issues and returns. Stock updates automatically." />
      <TabBar
        tabs={[
          { value: "issues", label: "Issue & return" },
          { value: "books", label: "Books" },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "issues" ? <IssuesTab /> : null}
      {tab === "books" ? (
        <CrudManager
          table="library_books"
          order={{ column: "title", ascending: true }}
          entityName="book"
          addLabel="Add book"
          searchKeys={["title", "author", "isbn", "category"]}
          columns={[
            { key: "title", label: "Title", render: (r) => <span className="font-medium">{r.title}</span> },
            { key: "author", label: "Author" },
            { key: "category", label: "Category" },
            { key: "isbn", label: "ISBN" },
            { key: "copies", label: "Available", render: (r) => <Badge tone={r.available_copies ? "green" : "red"}>{`${r.available_copies} / ${r.total_copies}`}</Badge> },
          ]}
          fields={[
            { name: "title", label: "Title", required: true, full: true },
            { name: "author", label: "Author" },
            { name: "category", label: "Category", placeholder: "Fiction, Science…" },
            { name: "isbn", label: "ISBN" },
            { name: "total_copies", label: "Total copies", type: "number", required: true, min: 1 },
          ]}
          defaults={{ total_copies: 1 }}
          toRow={(v, { editing }) => {
            const total = Number(v.total_copies) || 1;
            const issued = editing?.id ? editing.total_copies - editing.available_copies : 0;
            if (total < issued) throw new Error(`${issued} copies are currently issued — total cannot be less than that`);
            return { title: v.title.trim(), author: v.author || null, category: v.category || null, isbn: v.isbn || null, total_copies: total, available_copies: total - issued };
          }}
        />
      ) : null}
    </div>
  );
}
