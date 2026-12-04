import { ServerPermissionGate } from "@/components/server-permission-gate";
export default function NewBookLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ServerPermissionGate permission="books.create">
      {children}
    </ServerPermissionGate>
  );
}
