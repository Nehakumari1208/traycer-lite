import type { Metadata } from "next";
import { Raleway} from "next/font/google";
import "./globals.css";

const raleway = Raleway()


export const metadata: Metadata = {
  title: "Traycer-Lite",
  description: "Traycer-Lite by Subhankar for the Job Assignment",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${raleway.className} antialiased text-gray-100 bg-gradient-to-br from-gray-950 to-black min-h-screen`}
      >
        {children}
      </body>
    </html>
  );
}
