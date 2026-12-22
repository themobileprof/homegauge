import type { Metadata } from "next";
import { Fraunces, Source_Sans_3 } from "next/font/google";
import { CountryProvider } from "@/lib/country";
import { AuthProvider } from "@/lib/auth";
import { BuyerTabs } from "@/components/buyer-tabs";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const display = Fraunces({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const body = Source_Sans_3({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "HomeOwners — Own your first home",
  description:
    "See the home your salary can buy, check which mortgages fit you, and get step-by-step help to your keys. For first-time buyers in Nigeria. HomeOwners is not a bank.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${display.variable} ${body.variable} antialiased`}>
        <AuthProvider>
          <CountryProvider>
            <SiteHeader />
            {children}
            <BuyerTabs />
          </CountryProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
