import { BookOpen, Users, Handshake, Settings, ClipboardList } from "lucide-react";

export const navigation = [
  { key: "books", href: "/books", permission: "books.read", icon: BookOpen },
  { key: "members", href: "/members", permission: "members.read", icon: Users },
  { key: "loans", href: "/loans", permission: "loans.read", icon: Handshake },
  {
    key: "settings",
    href: "/settings",
    permission: "settings.read",
    icon: Settings,
  },
  { key: "activity", href: "/activity", permission: "settings.edit", icon: ClipboardList },
] as const;
