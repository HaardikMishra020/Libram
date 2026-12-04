export const landingRoutes: Record<string, string> = {
  books: "/books",
  loans: "/loans",
  members: "/members",
  settings: "/settings",
};
export function landingRoute(screen: string) {
  return landingRoutes[screen] ?? "/books";
}
