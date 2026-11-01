import type { Metadata } from "next";

import { LegalDocument } from "@/components/sections/legal-document";
import { TERMS } from "@/lib/legal/terms";

import { publicPageMetadata } from "../seo";

export const metadata: Metadata = publicPageMetadata({
  title: "Termos de uso",
  description:
    "Regras para usar o BitEnglish: quem pode usar, conta, chat, moderação, ranking e exclusão da conta.",
  path: "/termos",
});

/** Termos de uso — estática (SR-FE-53). */
export default function TermsPage() {
  return <LegalDocument content={TERMS} />;
}
