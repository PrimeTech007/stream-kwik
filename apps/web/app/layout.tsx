import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import {
  Afacad_Flux,
  Radio_Canada_Big,
  Source_Code_Pro,
} from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";

const afacad = Afacad_Flux({
  subsets: ["latin"],
  variable: "--font-afacad",
});
const radioCanada = Radio_Canada_Big({
  subsets: ["latin"],
  variable: "--font-radio-canada",
});
const sourceCode = Source_Code_Pro({
  subsets: ["latin"],
  variable: "--font-source-code",
  preload: false,
});

export const metadata: Metadata = {
  title: {
    default: "Stream Kwik — Watch together",
    template: "%s | Stream Kwik",
  },
  description:
    "Create a private room and watch together with friends, wherever they are.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${afacad.variable} ${radioCanada.variable} ${sourceCode.variable}`}
      suppressHydrationWarning
    >
      <head>
        <link
          rel="icon"
          type="image/png"
          href="/stream-kwik-logo.png"
          sizes="any"
        />
      </head>
      <body>
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
