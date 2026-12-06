// Shared constants and formatting helpers for the ERP.

export const ROLE_LABELS = {
  super_admin: "Super Admin",
  admin: "Principal / Admin",
  teacher: "Teacher",
  student: "Student",
  parent: "Parent",
  accountant: "Accountant",
  front_office: "Front Office",
  librarian: "Librarian",
  transport_manager: "Transport Manager",
};

export const STAFF_ROLES = ["admin", "teacher", "accountant", "front_office", "librarian", "transport_manager"];
export const OFFICE_ROLES = ["admin", "accountant", "front_office", "librarian", "transport_manager"];

/** Where each role lands after login. */
export function homeForRole(role) {
  switch (role) {
    case "super_admin":
      return "/super-admin";
    case "teacher":
      return "/teacher";
    case "student":
      return "/student";
    case "parent":
      return "/parent";
    case "admin":
    case "accountant":
    case "front_office":
    case "librarian":
    case "transport_manager":
      return "/school-admin";
    default:
      return "/login";
  }
}

export const DAYS = [
  { value: 1, label: "Monday", short: "Mon" },
  { value: 2, label: "Tuesday", short: "Tue" },
  { value: 3, label: "Wednesday", short: "Wed" },
  { value: 4, label: "Thursday", short: "Thu" },
  { value: 5, label: "Friday", short: "Fri" },
  { value: 6, label: "Saturday", short: "Sat" },
];

export const ATTENDANCE_STATUSES = [
  { value: "present", label: "Present", short: "P" },
  { value: "absent", label: "Absent", short: "A" },
  { value: "late", label: "Late", short: "L" },
  { value: "half_day", label: "Half day", short: "H" },
  { value: "on_leave", label: "On leave", short: "LV" },
];

export const FEE_FREQUENCIES = [
  { value: "monthly", label: "Monthly (12 instalments)" },
  { value: "quarterly", label: "Quarterly (4 instalments)" },
  { value: "annual", label: "Annual" },
  { value: "one_time", label: "One time" },
];

export const PAYMENT_MODES = [
  { value: "cash", label: "Cash" },
  { value: "online", label: "Online / UPI" },
  { value: "cheque", label: "Cheque" },
  { value: "bank_transfer", label: "Bank transfer" },
];

export const EXAM_CATEGORIES = [
  { value: "unit_test", label: "Unit test" },
  { value: "half_yearly", label: "Half yearly" },
  { value: "annual", label: "Annual" },
  { value: "board", label: "Board" },
  { value: "competitive", label: "Competitive" },
  { value: "other", label: "Other" },
];

export const EVENT_TYPES = [
  { value: "holiday", label: "Holiday" },
  { value: "exam", label: "Exam" },
  { value: "event", label: "Event" },
  { value: "meeting", label: "Meeting" },
  { value: "other", label: "Other" },
];

export function todayISO() {
  const d = new Date();
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
}

export function formatCurrency(amount) {
  const n = Number(amount || 0);
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
}

export function formatDate(value) {
  if (!value) return "—";
  const d = typeof value === "string" && value.length === 10 ? new Date(`${value}T00:00:00`) : new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateTime(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function formatTime(value) {
  if (!value) return "";
  const [h, m] = value.split(":");
  const hour = Number(h);
  return `${((hour + 11) % 12) + 1}:${m} ${hour >= 12 ? "PM" : "AM"}`;
}

export function formatMonth(value) {
  if (!value) return "—";
  return new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

/** "2025-2026" style label for the academic year containing `date` (April start). */
export function academicYearFor(date = new Date()) {
  const y = date.getFullYear();
  const start = date.getMonth() >= 3 ? y : y - 1;
  return `${start}-${start + 1}`;
}

export function gradeFor(percent) {
  if (percent == null || Number.isNaN(percent)) return "—";
  if (percent >= 91) return "A1";
  if (percent >= 81) return "A2";
  if (percent >= 71) return "B1";
  if (percent >= 61) return "B2";
  if (percent >= 51) return "C1";
  if (percent >= 41) return "C2";
  if (percent >= 33) return "D";
  return "E";
}

export function classLabel(cls, section) {
  const c = cls?.name ?? cls;
  const s = section?.name ?? section;
  if (!c) return "—";
  const name = /^\d+$/.test(c) ? `Class ${c}` : c;
  return s ? `${name} - ${s}` : name;
}

export function errorMessage(err) {
  if (!err) return "Something went wrong";
  if (typeof err === "string") return err;
  if (err.code === "23505") return "This record already exists (duplicate).";
  if (err.code === "23503") return "This record is linked to other data and cannot be changed or removed.";
  if (err.code === "42501") return "You do not have permission to do this.";
  return err.message || "Something went wrong";
}

export function percent(part, total) {
  if (!total) return 0;
  return Math.round((part / total) * 1000) / 10;
}

/** Sort students by roll number numerically (1, 2, 10 — not 1, 10, 2), then by name. */
export function byRoll(a, b) {
  const ra = parseInt(a.roll_no, 10);
  const rb = parseInt(b.roll_no, 10);
  if (Number.isNaN(ra) !== Number.isNaN(rb)) return Number.isNaN(ra) ? 1 : -1;
  if (!Number.isNaN(ra) && ra !== rb) return ra - rb;
  return (a.full_name || "").localeCompare(b.full_name || "");
}

/** First name for greetings, skipping titles like "Dr." or "Mr.". */
export function firstName(fullName) {
  const parts = (fullName || "").trim().split(/\s+/);
  const titles = /^(dr|mr|mrs|ms|miss|prof|sir|smt|shri)\.?$/i;
  return parts.find((p) => !titles.test(p)) || parts[0] || "";
}
