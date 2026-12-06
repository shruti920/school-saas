"use client";

import { useState } from "react";
import Link from "next/link";
import { usePublicSchools } from "@/features/marketing/EnquiryForm";

export default function CampusFinder() {
  const schools = usePublicSchools();
  const [state, setState] = useState("");
  const list = schools.data || [];
  const picked = list.find((s) => s.state === state);
  return (
    <div className="space-y-4">
      <label className="block">
        <span className="mb-2 block text-sm text-[#8a8b8c]">Select state</span>
        <select value={state} onChange={(e) => setState(e.target.value)} className="w-full rounded-lg border border-white/15 bg-white/10 px-4 py-3 text-white focus:ring-2 focus:ring-[#f65215] focus:outline-none [&>option]:text-black">
          <option value="">{schools.isLoading ? "Loading…" : list.length ? "Choose a state" : "No campuses listed yet"}</option>
          {list.map((s) => (
            <option key={s.id} value={s.state}>
              {s.state}
            </option>
          ))}
        </select>
      </label>
      {picked ? (
        <div className="rounded-lg border border-white/10 bg-white/5 p-4">
          <p className="text-lg text-white">{picked.name}</p>
          <p className="text-sm text-[#8a8b8c]">{picked.board_type} · {picked.state}</p>
          {picked.address ? <p className="mt-2 text-sm whitespace-pre-line text-[#8a8b8c]">{picked.address}</p> : null}
          <Link href={`/admissions?school=${picked.id}#enquire`} className="mt-3 inline-block text-sm text-[#f65215] hover:underline">
            Enquire for admission →
          </Link>
        </div>
      ) : null}
    </div>
  );
}
