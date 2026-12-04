export type Scope = "ALL" | "OWN";
export type Me = {
  id: string;
  role: string;
  memberId: string | null;
  landingScreen: string;
  permissions: { key: string; scope: Scope }[];
};
export type PageData<T> = {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
  };
};
export type Book = {
  id: string;
  isbn: string | null;
  title: string;
  authors: string[];
  category: string;
  coverKey: string | null;
  copies?: {
    id: string;
    barcode: string;
    status: "AVAILABLE" | "BORROWED" | "LOST";
  }[];
  _count?: { copies: number };
};
export type Member = {
  id: string;
  fullName?: string;
  full_name?: string;
  user?: { email: string };
  email?: string;
};
export type Loan = {
  id: string;
  memberId: string;
  copyId: string;
  status: "BORROWED" | "RETURNED" | "LOST";
  borrowedAt: string;
  dueAt: string;
  fineAmount: string;
  fineCurrency: string;
  returnedAt?: string | null;
  member?: { id: string; fullName: string };
  copy?: { barcode: string; book: { id: string; title: string } };
};
export type AuditLog = {
  id: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  createdAt: string;
  actor?: { email: string } | null;
};
export type Setting = {
  id: string;
  key: string;
  value: string;
  effectiveAt: string;
  version: number;
};
