import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { AuthProvider } from "@/components/AuthProvider";
import { Navbar } from "@/components/Navbar";
import { ToastProvider } from "@/components/ui/ToastProvider";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "GrantFlow — Civic Quadratic Funding",
  description:
    "Round-based, Sybil-resistant Quadratic Funding protocol for public goods.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-[#F8F7F4] text-[#18181B] font-sans antialiased flex flex-col">
        <ToastProvider>
          <AuthProvider>
            <Navbar />
            <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
              {children}
            </main>
            <footer className="border-t border-zinc-200 bg-white py-6 text-center text-xs text-zinc-500">
              <p>
                GrantFlow Protocol • Quadratic Funding • Optimistic Merkle Settlement
              </p>
            </footer>
          </AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
