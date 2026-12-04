import { ServerPermissionGate } from "@/components/server-permission-gate";

export default function ActivityLayout({ children }: { children: React.ReactNode }) {
  return <ServerPermissionGate permission="settings.edit">{children}</ServerPermissionGate>;
}
