"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { MapPin, Search } from "lucide-react";
import { usePublicSchools } from "@/features/marketing/EnquiryForm";

export default function SchoolLocator() {
  const schools = usePublicSchools();
  const [query, setQuery] = useState("");
  const [board, setBoard] = useState("");
  const list = useMemo(() => {
    const q = query.toLowerCase();
    return (schools.data || []).filter(
      (s) => (!board || s.board_type === board) && (!q || s.name.toLowerCase().includes(q) || s.state.toLowerCase().includes(q) || (s.address || "").toLowerCase().includes(q))
    );
  }, [schools.data, query, board]);

  return (
    <div className="flex-1">
      <header className="py-12 text-center">
        <h1 className="mb-4 text-5xl tracking-tighter text-white md:text-6xl">Find your school</h1>
        <p className="mx-auto max-w-2xl text-xl text-[#8a8b8c]">One campus in every state, with the same curriculum, teaching standards and results.</p>
      </header>

      <div className="container mx-auto space-y-8 px-6 pb-16">
        <div className="mx-auto flex max-w-3xl flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#8a8b8c]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by state, city or school name"
              className="w-full rounded-lg border border-white/15 bg-white/10 py-3 pr-4 pl-10 text-white placeholder-white/40 focus:ring-2 focus:ring-[#f65215] focus:outline-none"
            />
          </div>
          <select value={board} onChange={(e) => setBoard(e.target.value)} className="rounded-lg border border-white/15 bg-white/10 px-4 py-3 text-white [&>option]:text-black">
            <option value="">All boards</option>
            <option value="CBSE">CBSE</option>
            <option value="ICSE">ICSE</option>
            <option value="STATE">State board</option>
          </select>
        </div>

        {schools.isLoading ? (
          <p className="text-center text-[#8a8b8c]">Loading campuses…</p>
        ) : schools.error ? (
          <p className="text-center text-red-400">Could not load campuses right now. Please try again later.</p>
        ) : !list.length ? (
          <p className="text-center text-[#8a8b8c]">No campuses match your search.</p>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {list.map((s) => (
              <div key={s.id} className="flex flex-col rounded-2xl border border-white/10 bg-white/5 p-6">
                <div className="mb-2 flex items-center gap-2 text-sm text-[#f65215]">
                  <MapPin className="size-4" /> {s.state}
                </div>
                <h2 className="mb-1 text-2xl text-white">{s.name}</h2>
                <p className="mb-3 text-sm text-[#8a8b8c]">{s.board_type === "STATE" ? "State board" : s.board_type}</p>
                {s.address ? <p className="mb-4 flex-1 text-sm whitespace-pre-line text-[#8a8b8c]">{s.address}</p> : <div className="flex-1" />}
                <Link href={`/admissions?school=${s.id}#enquire`} className="rounded-lg bg-[#f65215] px-4 py-2 text-center text-sm font-medium text-white hover:opacity-90">
                  Enquire for admission
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
