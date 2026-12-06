import Portal from "@/components/erp/Portal";

export const metadata = { title: "Teacher" };

export default function Layout({ children }) {
  return <Portal roles={["teacher"]}>{children}</Portal>;
}
