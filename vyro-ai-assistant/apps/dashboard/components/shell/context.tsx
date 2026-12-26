"use client";

import { createContext, useContext } from "react";
import type { Branding, Role } from "@vyro/core/browser";

export interface ShellUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface ShellValue {
  user: ShellUser;
  branding: Branding;
  currency: string;
  needsHuman: number;
  refreshNeedsHuman: () => void;
}

export const ShellContext = createContext<ShellValue | null>(null);

export function useShell(): ShellValue {
  const value = useContext(ShellContext);
  if (!value) throw new Error("useShell must be used inside the app shell");
  return value;
}
