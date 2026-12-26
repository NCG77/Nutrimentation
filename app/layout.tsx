import type { Metadata, Viewport } from "next";
import { Fredoka, Nunito } from "next/font/google";
import { AuthProvider } from "./context/AuthContext";
import { ServiceWorkerRegister } from "./components/ServiceWorkerRegister";
import "./globals.css";

const fredoka = Fredoka({
  variable: "--font-fredoka",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

export const viewport: Viewport = {
  themeColor: "#047857",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: {
    default: "Nutrimentation — Pocket Food Detective",
    template: "%s | Nutrimentation",
  },
  description:
    "Scan packaged snacks, spot hidden sugar, salt & allergens, and discover healthier Indian swaps.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Nutrimentation",
  },
  icons: {
    icon: "/logo-192.png",
    apple: "/logo-192.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fredoka.variable} ${nunito.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-play-dots text-ink flex flex-col">
        <a
          href="#main-content"
          className="visually-hidden fixed top-3 left-3 z-50 btn-tactile btn-mango text-sm"
        >
          Skip to main content
        </a>
        <AuthProvider>{children}</AuthProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
