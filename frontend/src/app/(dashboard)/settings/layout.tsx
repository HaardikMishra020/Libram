import { ServerPermissionGate } from "@/components/server-permission-gate";
export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ServerPermissionGate permission="settings.read">
      {children}
    </ServerPermissionGate>
  );
}
