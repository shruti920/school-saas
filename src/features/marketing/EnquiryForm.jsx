"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";
import { supabase } from "@/lib/supabase/client";

const CLASSES = ["Nursery", "LKG", "UKG", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"];
const input =
  "w-full px-4 py-3 bg-white/10 border border-white/15 rounded-lg text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-[#f65215] [&>option]:text-black";

export function usePublicSchools() {
  return useQuery({
    queryKey: ["public-schools"],
    queryFn: async () => {
      const { data, error } = await supabase.from("schools").select("id, name, state, board_type, address").eq("is_active", true).order("state");
      if (error) throw error;
      return data;
    },
  });
}

/** Public admission / contact enquiry form. Saves to admission_enquiries (anon insert allowed by RLS). */
export default function EnquiryForm({ variant = "admission", defaultSchoolId = "" }) {
  const schools = usePublicSchools();
  const [form, setForm] = useState({ student_name: "", parent_name: "", phone: "", email: "", class_applying_for: "", school_id: defaultSchoolId, message: "" });
  const [state, setState] = useState({ busy: false, done: false, error: "" });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    if (!/^[+\d][\d\s-]{7,}$/.test(form.phone.trim())) return setState({ busy: false, done: false, error: "Please enter a valid phone number." });
    setState({ busy: true, done: false, error: "" });
    const { error } = await supabase.from("admission_enquiries").insert({
      student_name: form.student_name.trim() || (variant === "contact" ? "—" : ""),
      parent_name: form.parent_name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim() || null,
      class_applying_for: form.class_applying_for || null,
      school_id: form.school_id || null,
      message: form.message.trim() || null,
    });
    if (error) return setState({ busy: false, done: false, error: "Sorry, we could not send your enquiry. Please try again or call us." });
    setState({ busy: false, done: true, error: "" });
  }

  if (state.done) {
    return (
      <div className="mx-auto max-w-4xl rounded-2xl border border-white/10 bg-white/5 p-10 text-center">
        <CheckCircle2 className="mx-auto mb-4 size-12 text-[#f65215]" />
        <h3 className="mb-2 text-2xl text-white">Thank you! We have received your enquiry.</h3>
        <p className="text-[#8a8b8c]">Our admissions team will call you within 24 hours.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-4xl rounded-2xl border border-white/10 bg-white/5 p-8">
      <div className="grid gap-6 md:grid-cols-2">
        <label className="block">
          <span className="mb-2 block text-sm text-[#8a8b8c]">Parent / guardian name *</span>
          <input required className={input} value={form.parent_name} onChange={set("parent_name")} placeholder="Your full name" />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm text-[#8a8b8c]">Phone *</span>
          <input required type="tel" className={input} value={form.phone} onChange={set("phone")} placeholder="+91 98xxxxxx" />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm text-[#8a8b8c]">Email</span>
          <input type="email" className={input} value={form.email} onChange={set("email")} placeholder="you@example.com" />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm text-[#8a8b8c]">Preferred school</span>
          <select className={input} value={form.school_id} onChange={set("school_id")}>
            <option value="">{schools.isLoading ? "Loading schools…" : "Any / not sure"}</option>
            {(schools.data || []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} — {s.state}
              </option>
            ))}
          </select>
        </label>
        {variant === "admission" ? (
          <>
            <label className="block">
              <span className="mb-2 block text-sm text-[#8a8b8c]">Student name *</span>
              <input required className={input} value={form.student_name} onChange={set("student_name")} placeholder="Child's full name" />
            </label>
            <label className="block">
              <span className="mb-2 block text-sm text-[#8a8b8c]">Class applying for *</span>
              <select required className={input} value={form.class_applying_for} onChange={set("class_applying_for")}>
                <option value="">Select class</option>
                {CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {/^\d+$/.test(c) ? `Class ${c}` : c}
                  </option>
                ))}
              </select>
            </label>
          </>
        ) : null}
        <label className="block md:col-span-2">
          <span className="mb-2 block text-sm text-[#8a8b8c]">{variant === "contact" ? "Your message *" : "Anything we should know?"}</span>
          <textarea required={variant === "contact"} rows={4} className={input} value={form.message} onChange={set("message")} />
        </label>
      </div>
      {state.error ? <p className="mt-4 text-sm text-red-400">{state.error}</p> : null}
      <button type="submit" disabled={state.busy} className="mt-6 w-full rounded-lg bg-[#f65215] px-6 py-3 font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60">
        {state.busy ? "Sending…" : variant === "contact" ? "Send message" : "Submit enquiry"}
      </button>
    </form>
  );
}
