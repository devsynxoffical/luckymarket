import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { BrandMark } from "@/components/shell/brand-mark";
import { getBranding } from "@/lib/bot";
import { LoginForm } from "./login-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("login");
  return { title: t("title") };
}

export default async function LoginPage() {
  const [t, branding] = await Promise.all([getTranslations("login"), getBranding()]);
  return (
    <div className="relative flex min-h-dvh flex-col lg:flex-row">
      {/* Brand panel: a chat between a customer and the assistant, drawn in CSS. */}
      <div className="relative hidden overflow-hidden bg-brand lg:flex lg:w-[46%] lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div className="flex items-center gap-3 text-white">
          <BrandMark branding={branding} className="bg-none bg-white/20 backdrop-blur" />
          <span className="font-display text-lg font-semibold">{branding.storeName}</span>
        </div>
        <div className="max-w-md space-y-3" aria-hidden>
          <div className="w-fit max-w-[80%] rounded-2xl rounded-es-md bg-white/95 px-4 py-3 text-sm text-ink shadow-pop">{t("demo.customer1")}</div>
          <div className="ms-auto w-fit max-w-[85%] rounded-2xl rounded-ee-md bg-ink/80 px-4 py-3 text-sm text-white shadow-pop backdrop-blur">
            {t("demo.assistant1")}
          </div>
          <div className="w-fit max-w-[80%] rounded-2xl rounded-es-md bg-white/95 px-4 py-3 text-sm text-ink shadow-pop">{t("demo.customer2")}</div>
          <div className="ms-auto w-fit max-w-[85%] rounded-2xl rounded-ee-md bg-ink/80 px-4 py-3 text-sm text-white shadow-pop backdrop-blur">
            {t("demo.assistant2")}
          </div>
        </div>
        <p className="max-w-sm font-display text-2xl font-semibold leading-snug text-white">{t("pitch")}</p>
      </div>

      <div className="flex flex-1 items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-sm">
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <BrandMark branding={branding} />
            <span className="font-display text-lg font-semibold">{branding.storeName}</span>
          </div>
          <h1 className="text-[28px] font-semibold leading-tight">{t("title")}</h1>
          <p className="mt-2 text-sm leading-relaxed text-subtle">{t("subtitle", { store: branding.storeName })}</p>
          <LoginForm />
        </div>
      </div>
    </div>
  );
}
