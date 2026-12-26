import type { NextAuthConfig } from "next-auth";

const ADMIN_ONLY_PAGES = ["/settings"];

/** Edge-safe part of the Auth.js setup. The middleware uses only this file. */
export const authConfig = {
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: 12 * 60 * 60 },
  trustHost: true,
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      const user = auth?.user;
      const isApi = pathname.startsWith("/api/");
      if (pathname === "/login") {
        if (user) return Response.redirect(new URL("/", request.nextUrl));
        return true;
      }
      if (!user) {
        if (isApi) return Response.json({ error: "Not signed in" }, { status: 401 });
        return false;
      }
      if (user.role !== "admin" && ADMIN_ONLY_PAGES.some((p) => pathname.startsWith(p))) {
        return Response.redirect(new URL("/", request.nextUrl));
      }
      return true;
    },
    jwt({ token, user }) {
      if (user) {
        token.uid = user.id;
        token.role = user.role ?? "agent";
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = typeof token.uid === "string" ? token.uid : "";
      session.user.role = token.role === "admin" ? "admin" : "agent";
      return session;
    },
  },
} satisfies NextAuthConfig;
