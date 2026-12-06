import Portal from "@/components/erp/Portal";
import { ChildProvider, ChildSwitcher } from "@/features/family/ChildContext";

export const metadata = { title: "Student" };

export default function Layout({ children }) {
  return (
    <ChildProvider>
      <Portal roles={["student"]} headerExtra={<ChildSwitcher />}>
        {children}
      </Portal>
    </ChildProvider>
  );
}
