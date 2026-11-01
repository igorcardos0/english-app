/** Versão dos Termos/Privacidade exibida nas páginas e enviada no cadastro (`terms_version`, modelo.md §15). */
export const TERMS_VERSION = "2026-10";
/** Data da versão, exibida em "Atualizado em {data}". */
export const TERMS_UPDATED_AT = "01/11/2026";

export type LegalBlock = { kind: "p"; text: string } | { kind: "ul"; items: readonly string[] };

export type LegalSection = {
  /** Âncora estável (`/privacidade#retencao`). */
  id: string;
  title: string;
  blocks: readonly LegalBlock[];
};

export type LegalDocumentContent = {
  title: string;
  intro: string;
  sections: readonly LegalSection[];
};

/** Texto marcado para o dono do produto substituir (contato, identificação do controlador). */
export const CONTACT_EMAIL_PLACEHOLDER = "[PH: e-mail de contato do controlador]";
export const CONTROLLER_PLACEHOLDER = "[PH: nome e identificação do controlador]";
