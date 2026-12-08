import type { Metadata, Viewport } from "next";
import { VT323, Press_Start_2P } from "next/font/google";
import localFont from "next/font/local";
import { SITE } from "@/lib/constants";
import PixelBackdrop from "@/components/ui/pixel-backdrop";
import "./globals.css";

// Search console ownership tokens, set per deployment (never hard-coded).
const googleVerification = process.env.GOOGLE_SITE_VERIFICATION;
const naverVerification = process.env.NAVER_SITE_VERIFICATION;

// Display: Pixelify Sans for Latin, Galmuri (pixel Hangul) picks up Korean.
// Self-hosted (SIL OFL 1.1, see fonts/PixelifySans-LICENSE.txt): Google now serves
// this family from a URL next/font/google cannot resolve under Turbopack.
const pixelify = localFont({
  src: [
    { path: "./fonts/PixelifySans-Medium.woff2", weight: "500" },
    { path: "./fonts/PixelifySans-Bold.woff2", weight: "700" },
  ],
  variable: "--font-pixelify",
  display: "swap",
});

// Galmuri11 by Lee Minseo (quiple), SIL OFL 1.1 — see fonts/Galmuri-LICENSE.txt.
// Pixel Hangul, so Korean text gets the same retro look as the Latin faces.
const galmuri = localFont({
  src: [
    { path: "./fonts/Galmuri11.woff2", weight: "400" },
    { path: "./fonts/Galmuri11-Bold.woff2", weight: "700" },
  ],
  variable: "--font-galmuri",
  display: "swap",
});

// Same Galmuri, scaled down to sit level with VT323 / Press Start in labels.
const galmuriSmall = localFont({
  src: [
    { path: "./fonts/Galmuri11.woff2", weight: "400" },
    { path: "./fonts/Galmuri11-Bold.woff2", weight: "700" },
  ],
  variable: "--font-galmuri-small",
  display: "swap",
  preload: false,
  declarations: [{ prop: "size-adjust", value: "78%" }],
});

// Terminal + arcade faces (Latin only; Hangul falls back to Galmuri).
const vt323 = VT323({
  variable: "--font-vt323",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

const pressStart = Press_Start_2P({
  variable: "--font-press-start",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#07061a",
  colorScheme: "dark",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  applicationName: SITE.name,
  title: {
    default: SITE.title,
    template: "%s | 이유비 Portfolio",
  },
  description: SITE.description,
  keywords: [
    "이유비",
    "Vince",
    "Vince77361",
    "vincedev",
    "개발자 포트폴리오",
    "풀스택 개발자",
    "웹 개발자",
    "모바일 개발자",
    "외주 개발",
    "앱 개발 외주",
    "웹 개발 외주",
    "Next.js",
    "React",
    "TypeScript",
    "Flutter",
    "NestJS",
    "FastAPI",
    "Go",
    "업무 최적화 플랫폼",
    "VOAH",
    "SilkRoad",
    "한별",
    "MindLens",
    "Hanmin",
    "Cora",
    "Tamguro",
    "탐구로",
    "한양대학교",
  ],
  authors: [{ name: "이유비", url: SITE.url }],
  creator: "이유비",
  publisher: "이유비",
  category: "portfolio",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "profile",
    locale: "ko_KR",
    url: "/",
    siteName: SITE.name,
    title: SITE.title,
    description: SITE.description,
    firstName: "유비",
    lastName: "이",
    username: "Vince77361",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE.title,
    description: SITE.description,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  icons: {
    icon: "/icon.svg",
  },
  verification: {
    ...(googleVerification ? { google: googleVerification } : {}),
    ...(naverVerification
      ? { other: { "naver-site-verification": naverVerification } }
      : {}),
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body
        className={`${pixelify.variable} ${galmuri.variable} ${galmuriSmall.variable} ${vt323.variable} ${pressStart.variable} antialiased text-ink-50`}
      >
        <PixelBackdrop />
        {children}
        <div aria-hidden className="crt-overlay" />
      </body>
    </html>
  );
}
