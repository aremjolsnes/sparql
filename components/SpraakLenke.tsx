"use client";

import Link from "next/link";
import { DOK_SPRAAK_COOKIE } from "@/lib/dokSpraak";

/**
 * Lenken som bytter språk i dokumentasjonen. Den husker valget i en informasjonskapsel i ett år, så
 * dokumentasjonen åpnes på samme språk neste gang (også fra ikonet i topplinjen, som ikke har &lang=).
 */
export default function SpraakLenke({
  href,
  til,
  children,
}: {
  href: string;
  /** Språket lenken bytter til */
  til: "nb" | "en";
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      lang={til}
      className="text-link hover:underline"
      onClick={() => {
        document.cookie = `${DOK_SPRAAK_COOKIE}=${til}; path=/; max-age=31536000; SameSite=Lax`;
      }}
    >
      {children}
    </Link>
  );
}
