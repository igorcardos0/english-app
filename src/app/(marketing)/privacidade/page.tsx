import type { Metadata } from "next";

import { LegalDocument } from "@/components/sections/legal-document";
import { PRIVACY } from "@/lib/legal/privacy";

import { publicPageMetadata } from "../seo";

export const metadata: Metadata = publicPageMetadata({
  title: "Política de privacidade",
  description:
    "Quais dados o BitEnglish trata, para quê, por quanto tempo e como exercer seus direitos (LGPD).",
  path: "/privacidade",
});

/** Política de privacidade — estática (SR-FE-53). */
export default function PrivacyPage() {
  return <LegalDocument content={PRIVACY} />;
}
