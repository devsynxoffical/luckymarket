import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { Toaster } from "sonner";
import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/ibm-plex-sans-arabic/500.css";
import "@fontsource/ibm-plex-sans-arabic/600.css";
import "@fontsource/ibm-plex-sans-arabic/700.css";
import "./globals.css";
import { getBranding } from "@/lib/bot";
import { hexToRgbChannels } from "@/lib/utils";

export const dynamic = "force-dynamic";

const DEFAULT_PRIMARY = "#7B3FF2";

export async function generateMetadata(): Promise<Metadata> {
  const branding = await getBranding();
  return {
    title: { default: `${branding.storeName} Assistant`, template: `%s | ${branding.storeName}` },
    description: "Sales assistant dashboard",
    robots: { index: false, follow: false },
    icons: { icon: "/icon.svg" },
  };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#FBFAFF" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [locale, messages, branding] = await Promise.all([getLocale(), getMessages(), getBranding()]);
  const channels = hexToRgbChannels(branding.primaryColor) ?? hexToRgbChannels(DEFAULT_PRIMARY)!;
  const custom = branding.primaryColor.toLowerCase() !== DEFAULT_PRIMARY.toLowerCase() && hexToRgbChannels(branding.primaryColor);
  // The VYRO gradient is the default accent. A client colour replaces it with a gradient of that colour.
  const style: Record<string, string> = { "--primary": channels };
  if (custom) {
    const c = branding.primaryColor;
    style["--gradient"] = `linear-gradient(120deg, color-mix(in srgb, ${c} 78%, white) 0%, ${c} 55%, color-mix(in srgb, ${c} 78%, black) 100%)`;
  }
  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} style={style as React.CSSProperties}>
      <body>
        <NextIntlClientProvider locale={locale} messages={messages}>
          {children}
          <Toaster
            position={locale === "ar" ? "bottom-left" : "bottom-right"}
            dir={locale === "ar" ? "rtl" : "ltr"}
            toastOptions={{
              classNames: {
                toast: "!rounded-2xl !border-line !bg-surface !text-ink !shadow-pop !font-sans",
                description: "!text-subtle",
                actionButton: "!bg-primary !text-white !rounded-lg",
              },
            }}
          />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
