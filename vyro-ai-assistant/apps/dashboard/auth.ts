import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { internalApiToken, loadConfig, type UserView } from "@vyro/core";
import { authConfig } from "./auth.config";

class RateLimited extends CredentialsSignin {
  code = "rate_limited";
}
class ServiceUnavailable extends CredentialsSignin {
  code = "unavailable";
}

const cfg = loadConfig();

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  secret: cfg.AUTH_SECRET,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(credentials) {
        const email = String(credentials?.email ?? "").trim().toLowerCase();
        const password = String(credentials?.password ?? "");
        if (!email || !password) return null;
        let res: Response;
        try {
          res = await fetch(`${cfg.BOT_INTERNAL_URL}/api/auth/verify`, {
            method: "POST",
            headers: {
              "content-type": "application/json",
              authorization: `Bearer ${internalApiToken(cfg.AUTH_SECRET)}`,
            },
            body: JSON.stringify({ email, password }),
            cache: "no-store",
          });
        } catch {
          throw new ServiceUnavailable();
        }
        if (res.status === 429) throw new RateLimited();
        if (res.status === 401 || res.status === 400) return null;
        if (!res.ok) throw new ServiceUnavailable();
        const { user } = (await res.json()) as { user: UserView };
        return { id: user.id, email: user.email, name: user.name, role: user.role };
      },
    }),
  ],
});
