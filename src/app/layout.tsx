import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import { Montserrat, Yellowtail } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { GoogleAnalytics } from "@/components/GoogleAnalytics";
import { googleAnalyticsId } from "@/lib/google-analytics";
import { resolveTheme, THEME_COOKIE } from "@/lib/theme";
import "./globals.css";

const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
  display: "swap",
});
const yellowtail = Yellowtail({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-yellowtail",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Secretfans", template: "%s · Secretfans" },
  description: "Conteúdo exclusivo. Conexões reais.",
  robots: { index: false, follow: false },
};

async function requestTheme() {
  return resolveTheme((await cookies()).get(THEME_COOKIE)?.value);
}

export async function generateViewport(): Promise<Viewport> {
  return {
    themeColor: (await requestTheme()) === "claro" ? "#ffffff" : "#0b0205",
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Lê os cabeçalhos para que toda página seja renderizada por requisição: só assim o Next
  // consegue colocar o nonce da CSP nos scripts (páginas estáticas não teriam o nonce).
  const [requestHeaders, theme] = await Promise.all([headers(), requestTheme()]);
  const nonce = requestHeaders.get("x-nonce");
  const measurementId = googleAnalyticsId();
  return (
    <html lang="pt-BR" data-scroll-behavior="smooth" data-theme={theme} className={`${montserrat.variable} ${yellowtail.variable}`}>
      <body className="min-h-dvh">
        <a
          href="#conteudo"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface-alt focus:px-4 focus:py-2"
        >
          Pular para o conteúdo
        </a>
        {children}
        <Analytics />
        <SpeedInsights />
        {measurementId && nonce && <GoogleAnalytics measurementId={measurementId} nonce={nonce} />}
      </body>
    </html>
  );
}
