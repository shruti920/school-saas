import Portal from "@/components/erp/Portal";
import { ChildProvider, ChildSwitcher } from "@/features/family/ChildContext";

export const metadata = { title: "Parent" };

export default function Layout({ children }) {
  return (
    <ChildProvider>
      <Portal roles={["parent"]} headerExtra={<ChildSwitcher />}>
        {children}
      </Portal>
    </ChildProvider>
  );
}
