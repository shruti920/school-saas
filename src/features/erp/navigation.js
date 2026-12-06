import {
  LayoutDashboard, Users, UserPlus, UserCog, GraduationCap, CalendarDays, CalendarCheck, ClipboardList,
  Award, Wallet, Receipt, Library, Bus, BedDouble, Megaphone, Settings, Building2, Inbox, NotebookPen,
  PlaneTakeoff, Clock, BarChart3,
} from "lucide-react";

const ALL_OFFICE = ["admin", "accountant", "front_office", "librarian", "transport_manager"];

export const SCHOOL_ADMIN_NAV = [
  { items: [{ href: "/school-admin", label: "Dashboard", icon: LayoutDashboard, exact: true, roles: ALL_OFFICE }] },
  {
    section: "People",
    items: [
      { href: "/school-admin/students", label: "Students", icon: Users, roles: ["admin", "front_office", "accountant"] },
      { href: "/school-admin/admissions", label: "Admission enquiries", icon: UserPlus, roles: ["admin", "front_office"] },
      { href: "/school-admin/staff", label: "Staff & logins", icon: UserCog, roles: ["admin"] },
    ],
  },
  {
    section: "Academics",
    items: [
      { href: "/school-admin/academic", label: "Classes & subjects", icon: GraduationCap, roles: ["admin"] },
      { href: "/school-admin/timetable", label: "Timetable", icon: Clock, roles: ["admin"] },
      { href: "/school-admin/attendance", label: "Attendance", icon: CalendarCheck, roles: ["admin", "front_office"] },
      { href: "/school-admin/exams", label: "Exams & results", icon: Award, roles: ["admin"] },
      { href: "/school-admin/homework", label: "Homework", icon: ClipboardList, roles: ["admin"] },
      { href: "/school-admin/calendar", label: "School calendar", icon: CalendarDays, roles: ALL_OFFICE },
    ],
  },
  {
    section: "Finance",
    items: [
      { href: "/school-admin/fees", label: "Fees", icon: Wallet, roles: ["admin", "accountant"] },
      { href: "/school-admin/payroll", label: "Payroll", icon: Receipt, roles: ["admin", "accountant"] },
    ],
  },
  {
    section: "Facilities",
    items: [
      { href: "/school-admin/library", label: "Library", icon: Library, roles: ["admin", "librarian"] },
      { href: "/school-admin/transport", label: "Transport", icon: Bus, roles: ["admin", "transport_manager"] },
      { href: "/school-admin/hostel", label: "Hostel", icon: BedDouble, roles: ["admin"] },
    ],
  },
  {
    section: "Communication",
    items: [
      { href: "/school-admin/notices", label: "Notices", icon: Megaphone, roles: ALL_OFFICE },
      { href: "/school-admin/leave", label: "Leave requests", icon: PlaneTakeoff, roles: ["admin", "front_office"] },
    ],
  },
  { items: [{ href: "/school-admin/settings", label: "School settings", icon: Settings, roles: ["admin"] }] },
];

export const SUPER_ADMIN_NAV = [
  {
    items: [
      { href: "/super-admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
      { href: "/super-admin/schools", label: "Schools", icon: Building2 },
      { href: "/super-admin/admins", label: "School admins", icon: UserCog },
      { href: "/super-admin/enquiries", label: "Enquiries", icon: Inbox },
      { href: "/super-admin/notices", label: "Franchise notices", icon: Megaphone },
      { href: "/super-admin/reports", label: "Reports", icon: BarChart3 },
    ],
  },
];

export const TEACHER_NAV = [
  {
    items: [
      { href: "/teacher", label: "Dashboard", icon: LayoutDashboard, exact: true },
      { href: "/teacher/timetable", label: "My timetable", icon: Clock },
      { href: "/teacher/attendance", label: "Take attendance", icon: CalendarCheck },
      { href: "/teacher/marks", label: "Enter marks", icon: Award },
      { href: "/teacher/homework", label: "Homework", icon: ClipboardList },
      { href: "/teacher/notes", label: "Notes to parents", icon: NotebookPen },
      { href: "/teacher/students", label: "My students", icon: Users },
      { href: "/teacher/leave", label: "Leave requests", icon: PlaneTakeoff },
      { href: "/teacher/calendar", label: "School calendar", icon: CalendarDays },
      { href: "/teacher/notices", label: "Notices", icon: Megaphone },
    ],
  },
];

const FAMILY_ITEMS = (base) => [
  { href: base, label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: `${base}/timetable`, label: "Timetable", icon: Clock },
  { href: `${base}/attendance`, label: "Attendance", icon: CalendarCheck },
  { href: `${base}/homework`, label: "Homework", icon: ClipboardList },
  { href: `${base}/results`, label: "Results", icon: Award },
  { href: `${base}/fees`, label: "Fees", icon: Wallet },
  { href: `${base}/library`, label: "Library", icon: Library },
  { href: `${base}/calendar`, label: "School calendar", icon: CalendarDays },
  { href: `${base}/notices`, label: "Notices", icon: Megaphone },
];

export const STUDENT_NAV = [{ items: FAMILY_ITEMS("/student") }];

export const PARENT_NAV = [
  {
    items: [
      ...FAMILY_ITEMS("/parent"),
      { href: "/parent/notes", label: "Teacher notes", icon: NotebookPen },
      { href: "/parent/leave", label: "Apply for leave", icon: PlaneTakeoff },
    ],
  },
];

export const PORTALS = {
  super_admin: { title: "Super Admin", nav: SUPER_ADMIN_NAV },
  admin: { title: "School Admin", nav: SCHOOL_ADMIN_NAV },
  accountant: { title: "Accounts Office", nav: SCHOOL_ADMIN_NAV },
  front_office: { title: "Front Office", nav: SCHOOL_ADMIN_NAV },
  librarian: { title: "Library Desk", nav: SCHOOL_ADMIN_NAV },
  transport_manager: { title: "Transport Office", nav: SCHOOL_ADMIN_NAV },
  teacher: { title: "Teacher Portal", nav: TEACHER_NAV },
  student: { title: "Student Portal", nav: STUDENT_NAV },
  parent: { title: "Parent Portal", nav: PARENT_NAV },
};

/** Finds the most specific nav item for a path (for per-page role checks). */
export function navItemFor(nav, pathname) {
  let best = null;
  for (const g of nav) {
    for (const i of g.items) {
      const match = i.exact ? pathname === i.href : pathname === i.href || pathname.startsWith(`${i.href}/`);
      if (match && (!best || i.href.length > best.href.length)) best = i;
    }
  }
  return best;
}
