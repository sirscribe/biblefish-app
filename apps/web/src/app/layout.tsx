import type { Metadata, Viewport } from "next";
import { Archivo, Literata } from "next/font/google";
import Script from "next/script";
import { RegisterSW } from "@/components/RegisterSW";
import "./globals.css";

const archivo = Archivo({
  subsets: ["latin"],
  weight: ["400", "500", "600", "800"],
  variable: "--font-archivo",
  display: "swap",
});

const literata = Literata({
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  variable: "--font-literata",
  display: "swap",
});

const description =
  "Helping people fall in love with exploring the Bible. An AI guide that asks more than it tells, with every verse verified.";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.biblefish.org"),
  title: {
    default: "Biblefish",
    template: "%s · Biblefish",
  },
  description,
  applicationName: "Biblefish",
  appleWebApp: {
    capable: true,
    title: "Biblefish",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://www.biblefish.org",
    siteName: "Biblefish",
    title: "Biblefish",
    description,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Biblefish" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Biblefish",
    description,
    images: ["/og.png"],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F1F4F8" },
    { media: "(prefers-color-scheme: dark)", color: "#0B1D30" },
  ],
};

/** Applies a saved theme before first paint. */
const themeBoot = `(function(){try{var t=localStorage.getItem("bf-theme");var dark=t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t);document.documentElement.style.colorScheme=dark?"dark":"light";var c=dark?"#0B1D30":"#F1F4F8";document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){m.setAttribute("content",c);});}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${archivo.variable} ${literata.variable}`} suppressHydrationWarning>
      <body>
        <Script id="theme-boot" strategy="beforeInteractive">
          {themeBoot}
        </Script>
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
