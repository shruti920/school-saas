import { classOptions, sectionOptions } from "@/features/erp/hooks";
import { todayISO } from "@/lib/erp";

export function studentFields(classes) {
  return [
    { name: "full_name", label: "Full name", required: true },
    { name: "admission_no", label: "Admission no.", required: true },
    { name: "class_id", label: "Class", type: "select", required: true, options: classOptions(classes), onChangeReset: ["section_id"] },
    { name: "section_id", label: "Section", type: "select", required: true, options: (v) => sectionOptions(classes, v.class_id), hint: "Add sections under Classes & subjects" },
    { name: "roll_no", label: "Roll no." },
    { name: "admission_date", label: "Admission date", type: "date", required: true },
    { name: "date_of_birth", label: "Date of birth", type: "date" },
    {
      name: "gender",
      label: "Gender",
      type: "select",
      options: [
        { value: "male", label: "Male" },
        { value: "female", label: "Female" },
        { value: "other", label: "Other" },
      ],
    },
    { name: "blood_group", label: "Blood group", placeholder: "e.g. B+" },
    { name: "guardian_name", label: "Parent / guardian name" },
    { name: "guardian_phone", label: "Parent / guardian phone", type: "tel" },
    { name: "address", label: "Address", type: "textarea" },
  ];
}

export const studentDefaults = () => ({ admission_date: todayISO() });

export function studentToRow(v) {
  const s = (x) => (x === "" || x === undefined ? null : x);
  return {
    full_name: v.full_name.trim(),
    admission_no: v.admission_no.trim(),
    class_id: v.class_id,
    section_id: v.section_id,
    roll_no: s(v.roll_no),
    admission_date: v.admission_date || todayISO(),
    date_of_birth: s(v.date_of_birth),
    gender: s(v.gender),
    blood_group: s(v.blood_group),
    guardian_name: s(v.guardian_name),
    guardian_phone: s(v.guardian_phone),
    address: s(v.address),
  };
}
