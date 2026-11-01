import type { Metadata } from "next";

import { ClassesSection } from "@/components/sections/classes-section";
import { FaqSection, type FaqItem } from "@/components/sections/faq-section";
import { FinalCta } from "@/components/sections/final-cta";
import { GameShowcase } from "@/components/sections/game-showcase";
import { Hero } from "@/components/sections/hero";
import { HowItWorks, type Step } from "@/components/sections/how-it-works";

import { publicPageMetadata } from "./seo";

export const metadata: Metadata = publicPageMetadata({
  title: "BitEnglish · Inglês de verdade, um bit por dia",
  absoluteTitle: true,
  description:
    "Aprenda vocabulário de inglês jogando 5 minutos por dia. 12 mini-jogos, sequência, ranking e turmas. Grátis.",
  path: "/",
});

const SIGN_UP_HREF = "/cadastrar";

// Microcopy: docs/design/ux/landing.md › Microcopy.
const STEPS: readonly Step[] = [
  {
    title: "Escolha sua meta",
    text: "5, 10 ou 15 minutos por dia. Você decide o ritmo.",
    icon: "features/vocabulary",
  },
  {
    title: "Jogue 3 mini-jogos",
    text: "Cada etapa tem 10 palavras novas, praticadas em jogos diferentes.",
    icon: "games/game-memory",
  },
  {
    title: "Revise e suba no ranking",
    text: "O app traz de volta as palavras na hora certa para você não esquecer.",
    icon: "features/review",
  },
];

const FAQ: readonly FaqItem[] = [
  { question: "É grátis mesmo?", answer: "Sim. Você cria a conta e usa tudo sem pagar nada." },
  {
    question: "Para quem é o BitEnglish?",
    answer: "Para adultos que estão começando ou já sabem o básico e querem ampliar o vocabulário.",
  },
  {
    question: "Quanto tempo preciso por dia?",
    answer: "Você escolhe: 5, 10 ou 15 minutos. O importante é a constância.",
  },
  {
    question: "Preciso baixar alguma coisa?",
    answer:
      "Não. O BitEnglish funciona no navegador do celular e você pode instalar na tela inicial, como um app.",
  },
  {
    question: "Funciona sem internet?",
    answer: "Não. Você precisa estar conectado para jogar e salvar seu progresso.",
  },
  {
    question: "O que é uma turma?",
    answer:
      "Um grupo de alunos com um código de convite. Quem está na turma aparece no ranking da turma e tem uma sala de chat própria.",
  },
];

/** Landing (RF-01) — estática, LCP = h1 (landing.md). */
export default function LandingPage() {
  return (
    <>
      <Hero
        title="Inglês de verdade, um bit por dia."
        subtitle="Aprenda vocabulário jogando mini-jogos rápidos. Poucos minutos por dia, todo dia, e você vê a diferença."
        cta={{ label: "Começar grátis", href: SIGN_UP_HREF }}
        signIn={{ prompt: "Já tem conta?", label: "Entrar", href: "/entrar" }}
        howItWorks={{ label: "Como funciona", href: "#como-funciona" }}
        seals={["Grátis", "Sem cartão", "5 minutos por dia"]}
        previewLabel="Prévia do app: card de continuar a etapa, meta do dia e sequência de 12 dias, com o mascote Bit."
      />

      <HowItWorks id="como-funciona" title="Como funciona" steps={STEPS} />

      <section
        aria-labelledby="jogos"
        className="mx-auto w-full max-w-landing px-gutter py-section"
      >
        <h2 id="jogos" tabIndex={-1} className="mb-2 type-h2 text-fg">
          12 jogos para não esquecer
        </h2>
        <p className="mb-6 type-body-lg text-fg-muted">
          Memória, caça-palavras, forca, palavras cruzadas e mais. Cada etapa sorteia 3.
        </p>
        <GameShowcase />
      </section>

      <ClassesSection
        id="turmas"
        title="Estude com sua turma"
        text="Recebeu um código? Entre na turma e acompanhe quem está mandando bem na semana."
        bullets={[
          "Entre com o código da turma",
          "Ranking por semana, mês e temporada",
          "Chat em inglês com moderação",
        ]}
        cta={{ label: "Tenho um código de turma", href: "/cadastrar?foco=codigo" }}
        podiumLabel="Exemplo de pódio do ranking de turmas: três turmas com seus emblemas em 1º, 2º e 3º lugar."
      />

      <FaqSection id="faq" title="Perguntas frequentes" items={FAQ} />

      <FinalCta
        id="cta-final"
        title="Comece hoje. Leva 5 minutos."
        cta={{ label: "Começar grátis", href: SIGN_UP_HREF }}
      />
    </>
  );
}
