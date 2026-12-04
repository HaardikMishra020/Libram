"use client";
import useSWR from "swr";
import type { Book, Loan, Member, PageData, Setting } from "./types";
import { booksApi, loansApi, membersApi, settingsApi } from "./api";

export const useBooks = (query: string, fallbackData?: PageData<Book>) =>
  useSWR(`books:${query}`, () => booksApi.list(query), { fallbackData });
export const useBook = (id: string, fallbackData?: Book) =>
  useSWR(`book:${id}`, () => booksApi.get(id), { fallbackData });
export const useMembers = (query: string, fallbackData?: PageData<Member>) =>
  useSWR(`members:${query}`, () => membersApi.list(query), { fallbackData });
export const useLoans = (query: string, fallbackData?: PageData<Loan>) =>
  useSWR(`loans:${query}`, () => loansApi.list(query), { fallbackData });
export const useSettings = (fallbackData?: Setting[]) =>
  useSWR("settings", settingsApi.list, { fallbackData });
