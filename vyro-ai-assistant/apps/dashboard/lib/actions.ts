"use server";

import { cookies } from "next/headers";
import { CredentialsSignin } from "next-auth";
import { signIn, signOut } from "@/auth";
import { LOCALE_COOKIE } from "@/i18n/request";

export async function setLocale(locale: "en" | "ar") {
  (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}

export type LoginResult = { ok: true } | { ok: false; error: "invalid" | "rate_limited" | "unavailable" };

export async function login(email: string, password: string): Promise<LoginResult> {
  try {
    await signIn("credentials", { email, password, redirect: false });
    return { ok: true };
  } catch (err) {
    if (err instanceof CredentialsSignin) {
      if (err.code === "rate_limited") return { ok: false, error: "rate_limited" };
      if (err.code === "unavailable") return { ok: false, error: "unavailable" };
      return { ok: false, error: "invalid" };
    }
    return { ok: false, error: "unavailable" };
  }
}

export async function logout() {
  await signOut({ redirectTo: "/login" });
}
