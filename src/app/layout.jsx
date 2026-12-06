
// import { Space_Grotesk, JetBrains_Mono } from "next/font/google";
import "./globals.css";
// import Navbar from "@/components/Navbar";
import { Toaster } from "sonner";

import localFont from "next/font/local";

const spaceGrotesk = localFont({
  src: "../../node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2",
  variable: "--font-space-grotesk",
  weight: "300 700",
  display: "swap",
});

const jetBrainsMono = localFont({
  src: "../../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2",
  variable: "--font-jetbrains-mono",
  weight: "100 800",
  display: "swap",
});

export const metadata = {
  title: "TestPay — Fake Money. Real Payment Flows.",
  description:
    "A developer-friendly payment sandbox for test tokens, wallets, payment links, webhooks, and API integrations.",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${jetBrainsMono.variable} h-full antialiased`}
    >
      {/* <Navbar /> */}
      <body className="min-h-full flex flex-col font-sans">
        {children}

        <Toaster
          position="top-right"
          theme="dark"
          richColors
          closeButton
        />
      </body>
    </html>
  );
}
