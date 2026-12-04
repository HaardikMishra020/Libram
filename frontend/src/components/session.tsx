"use client";
import { createContext, useContext, type ReactNode } from "react";
import type { Me } from "@/lib/types";

const SessionContext = createContext<Me | null>(null);
export function SessionProvider({
  user,
  children,
}: {
  user: Me;
  children: ReactNode;
}) {
  return (
    <SessionContext.Provider value={user}>{children}</SessionContext.Provider>
  );
}
export function useSessionUser() {
  const user = useContext(SessionContext);
  if (!user) throw new Error("Session context missing");
  return user;
}
export function hasPermission(user: Me, key: string) {
  return user.permissions.some((grant) => grant.key === key);
}
export function PermissionGate({
  permission,
  children,
}: {
  permission: string;
  children: ReactNode;
}) {
  const user = useSessionUser();
  return hasPermission(user, permission) ? <>{children}</> : null;
}
