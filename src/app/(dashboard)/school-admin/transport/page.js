"use client";

import { useState } from "react";
import CrudManager from "@/components/erp/CrudManager";
import { Badge, PageHeader, TabBar } from "@/components/erp/ui";
import { run, useCurrentYear, useSchoolQuery, useStudents } from "@/features/erp/hooks";
import { studentOptions } from "@/features/erp/options";
import { supabase } from "@/lib/supabase/client";
import { classLabel, formatCurrency } from "@/lib/erp";

export default function TransportPage() {
  const [tab, setTab] = useState("routes");
  const year = useCurrentYear();
  const students = useStudents();
  const routes = useSchoolQuery("transport_routes", (sid) => run(supabase.from("transport_routes").select("id, route_name, capacity").eq("school_id", sid).order("route_name")));

  return (
    <div className="space-y-6">
      <PageHeader title="Transport" description="Bus routes, vehicles, drivers and which students use them." />
      <TabBar
        tabs={[
          { value: "routes", label: "Routes & vehicles" },
          { value: "students", label: "Student allocation" },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "routes" ? (
        <CrudManager
          table="transport_routes"
          select="*, student_transport(id)"
          order={{ column: "route_name", ascending: true }}
          entityName="route"
          addLabel="Add route"
          searchKeys={["route_name", "vehicle_number", "driver_name"]}
          columns={[
            { key: "route_name", label: "Route", render: (r) => <span className="font-medium">{r.route_name}</span> },
            { key: "vehicle_number", label: "Vehicle" },
            { key: "driver", label: "Driver", render: (r) => [r.driver_name, r.driver_phone].filter(Boolean).join(" · ") || "—" },
            {
              key: "occupancy",
              label: "Students",
              render: (r) => {
                const n = r.student_transport?.length || 0;
                return <Badge tone={r.capacity && n >= r.capacity ? "red" : "green"}>{r.capacity ? `${n} / ${r.capacity}` : n}</Badge>;
              },
            },
          ]}
          fields={[
            { name: "route_name", label: "Route name", required: true, full: true, placeholder: "e.g. Route 3 – Sector 21" },
            { name: "vehicle_number", label: "Vehicle number" },
            { name: "capacity", label: "Seats", type: "number", min: 1 },
            { name: "driver_name", label: "Driver name" },
            { name: "driver_phone", label: "Driver phone", type: "tel" },
          ]}
          toRow={(v) => ({ route_name: v.route_name.trim(), vehicle_number: v.vehicle_number || null, capacity: v.capacity ? Number(v.capacity) : null, driver_name: v.driver_name || null, driver_phone: v.driver_phone || null })}
        />
      ) : (
        <CrudManager
          table="student_transport"
          select="*, student:students(full_name, admission_no, class:classes(name), section:sections(name)), route:transport_routes(route_name)"
          entityName="allocation"
          addLabel="Allocate student"
          invalidate={["transport_routes"]}
          searchKeys={[(r) => r.student?.full_name, (r) => r.route?.route_name, "pickup_point"]}
          columns={[
            { key: "student", label: "Student", render: (r) => <span className="font-medium">{r.student?.full_name}</span> },
            { key: "class", label: "Class", render: (r) => classLabel(r.student?.class, r.student?.section) },
            { key: "route", label: "Route", render: (r) => r.route?.route_name },
            { key: "pickup_point", label: "Pickup point" },
            { key: "monthly_fee", label: "Monthly fee", render: (r) => (r.monthly_fee ? formatCurrency(r.monthly_fee) : "—") },
            { key: "academic_year", label: "Year" },
          ]}
          fields={[
            { name: "student_id", label: "Student", type: "select", required: true, full: true, options: studentOptions(students.data) },
            { name: "route_id", label: "Route", type: "select", required: true, options: (routes.data || []).map((r) => ({ value: r.id, label: r.route_name })) },
            { name: "pickup_point", label: "Pickup point" },
            { name: "monthly_fee", label: "Monthly fee (₹)", type: "number", min: 0, hint: "For billing, add a Transport fee head under Fees" },
            { name: "academic_year", label: "Academic year", required: true },
          ]}
          defaults={{ academic_year: year }}
          toRow={(v) => ({ student_id: v.student_id, route_id: v.route_id, pickup_point: v.pickup_point || null, monthly_fee: v.monthly_fee ? Number(v.monthly_fee) : null, academic_year: v.academic_year })}
        />
      )}
    </div>
  );
}
