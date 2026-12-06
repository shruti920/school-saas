"use client";

import { useState } from "react";
import CrudManager from "@/components/erp/CrudManager";
import { Badge, PageHeader, TabBar } from "@/components/erp/ui";
import { run, useSchoolQuery, useStaff, useStudents } from "@/features/erp/hooks";
import { staffOptions, studentOptions } from "@/features/erp/options";
import { supabase } from "@/lib/supabase/client";
import { classLabel, formatCurrency, formatDate, todayISO } from "@/lib/erp";

export default function HostelPage() {
  const [tab, setTab] = useState("rooms");
  const students = useStudents();
  const { data: staff } = useStaff();
  const today = todayISO();
  const rooms = useSchoolQuery("hostel_rooms", (sid) =>
    run(supabase.from("hostel_rooms").select("id, block_name, room_number, capacity, hostel_allotments(allotted_to)").eq("school_id", sid).order("block_name").order("room_number"))
  );
  const occupied = (r) => (r.hostel_allotments || []).filter((a) => !a.allotted_to || a.allotted_to >= today).length;

  return (
    <div className="space-y-6">
      <PageHeader title="Hostel" description="Rooms, wardens and student allotments." />
      <TabBar
        tabs={[
          { value: "rooms", label: "Rooms" },
          { value: "allotments", label: "Allotments" },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "rooms" ? (
        <CrudManager
          table="hostel_rooms"
          select="*, warden:profiles(full_name), hostel_allotments(allotted_to)"
          order={{ column: "block_name", ascending: true }}
          entityName="room"
          addLabel="Add room"
          searchKeys={["block_name", "room_number"]}
          columns={[
            { key: "block_name", label: "Block" },
            { key: "room_number", label: "Room", render: (r) => <span className="font-medium">{r.room_number}</span> },
            { key: "warden", label: "Warden", render: (r) => r.warden?.full_name || "—" },
            { key: "occ", label: "Occupancy", render: (r) => <Badge tone={occupied(r) >= r.capacity ? "red" : "green"}>{`${occupied(r)} / ${r.capacity}`}</Badge> },
          ]}
          fields={[
            { name: "block_name", label: "Block", required: true, placeholder: "Boys Block A" },
            { name: "room_number", label: "Room number", required: true },
            { name: "capacity", label: "Beds", type: "number", required: true, min: 1 },
            { name: "warden_profile_id", label: "Warden", type: "select", options: staffOptions(staff), placeholder: "None" },
          ]}
          defaults={{ capacity: 2 }}
          toRow={(v) => ({ block_name: v.block_name.trim(), room_number: v.room_number.trim(), capacity: Number(v.capacity), warden_profile_id: v.warden_profile_id || null })}
        />
      ) : (
        <CrudManager
          table="hostel_allotments"
          select="*, student:students(full_name, admission_no, class:classes(name), section:sections(name)), room:hostel_rooms(block_name, room_number)"
          order={{ column: "allotted_from", ascending: false }}
          entityName="allotment"
          addLabel="Allot room"
          invalidate={["hostel_rooms"]}
          searchKeys={[(r) => r.student?.full_name, (r) => r.room?.room_number]}
          columns={[
            { key: "student", label: "Student", render: (r) => <span className="font-medium">{r.student?.full_name}</span> },
            { key: "class", label: "Class", render: (r) => classLabel(r.student?.class, r.student?.section) },
            { key: "room", label: "Room", render: (r) => `${r.room?.block_name} · ${r.room?.room_number}` },
            { key: "allotted_from", label: "From", render: (r) => formatDate(r.allotted_from) },
            { key: "allotted_to", label: "To", render: (r) => (r.allotted_to ? formatDate(r.allotted_to) : "Ongoing") },
            { key: "monthly_fee", label: "Monthly fee", render: (r) => (r.monthly_fee ? formatCurrency(r.monthly_fee) : "—") },
          ]}
          fields={[
            { name: "student_id", label: "Student", type: "select", required: true, full: true, options: studentOptions(students.data) },
            {
              name: "room_id",
              label: "Room",
              type: "select",
              required: true,
              full: true,
              options: (rooms.data || []).map((r) => ({ value: r.id, label: `${r.block_name} · ${r.room_number} (${occupied(r)}/${r.capacity} occupied)`, disabled: occupied(r) >= r.capacity })),
            },
            { name: "allotted_from", label: "From", type: "date", required: true },
            { name: "allotted_to", label: "To (leave empty if ongoing)", type: "date" },
            { name: "monthly_fee", label: "Monthly fee (₹)", type: "number", min: 0 },
          ]}
          defaults={{ allotted_from: today }}
          toRow={(v) => ({ student_id: v.student_id, room_id: v.room_id, allotted_from: v.allotted_from, allotted_to: v.allotted_to || null, monthly_fee: v.monthly_fee ? Number(v.monthly_fee) : null })}
        />
      )}
    </div>
  );
}
