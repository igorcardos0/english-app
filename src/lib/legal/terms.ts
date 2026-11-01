import {
  CONTACT_EMAIL_PLACEHOLDER,
  CONTROLLER_PLACEHOLDER,
  TERMS_VERSION,
  type LegalDocumentContent,
} from "./types";

/**
 * Texto-base dos Termos de uso (tópicos de docs/seguranca/lgpd.md §7). [PH: texto jurídico final do dono do produto,
 * a validar com advogado — PLANO §19 / decisoes-autonomas D-A12.]
 */
export const TERMS: LegalDocumentContent = {
  title: "Termos de uso",
  intro:
    "Estes termos explicam as regras para usar o BitEnglish. Ao criar sua conta, você declara que leu e concorda com eles e com a Política de privacidade.",
  sections: [
    {
      id: "quem-somos",
      title: "1. Quem oferece o serviço",
      blocks: [
        { kind: "p", text: `O BitEnglish é oferecido por ${CONTROLLER_PLACEHOLDER}.` },
        { kind: "p", text: `Fale com a gente pelo e-mail ${CONTACT_EMAIL_PLACEHOLDER}.` },
      ],
    },
    {
      id: "elegibilidade",
      title: "2. Quem pode usar",
      blocks: [
        {
          kind: "p",
          text: "O BitEnglish é só para maiores de 18 anos. No cadastro, você declara que tem 18 anos ou mais. Se soubermos que uma conta é de alguém menor de idade, ela será encerrada.",
        },
      ],
    },
    {
      id: "servico",
      title: "3. O serviço",
      blocks: [
        {
          kind: "p",
          text: "O BitEnglish é gratuito. Não há plano pago, assinatura nem período de teste. O serviço roda em planos gratuitos de terceiros e pode ficar indisponível, mudar ou ser encerrado sem garantia de funcionamento contínuo.",
        },
      ],
    },
    {
      id: "conta",
      title: "4. Sua conta",
      blocks: [
        {
          kind: "ul",
          items: [
            "Uma conta por pessoa, com e-mail que você usa de verdade.",
            "Você é responsável por guardar sua senha e por tudo o que é feito com a sua conta.",
            "Avise a gente se perceber uso indevido da sua conta.",
          ],
        },
      ],
    },
    {
      id: "chat",
      title: "5. Regras do chat",
      blocks: [
        {
          kind: "p",
          text: 'O chat existe para praticar inglês ("English only"). Não é permitido: assédio, discurso de ódio, conteúdo sexual, spam, golpes, nem compartilhar dados de contato ou dados pessoais (seus ou de outras pessoas).',
        },
      ],
    },
    {
      id: "moderacao",
      title: "6. Moderação",
      blocks: [
        {
          kind: "p",
          text: "Usamos filtro automático de palavras, denúncia e bloqueio entre alunos. A moderação pode apagar mensagens, suspender o chat por um período ou banir a conta. Se você acha que houve um engano, escreva para o e-mail de contato.",
        },
      ],
    },
    {
      id: "ranking",
      title: "7. Ranking e jogos",
      blocks: [
        {
          kind: "p",
          text: "O ranking é visível para outros alunos e mostra seu nome de exibição, avatar e XP. O XP é calculado pelo servidor e pode ser ajustado se houver fraude.",
        },
      ],
    },
    {
      id: "turmas",
      title: "8. Turmas e códigos de convite",
      blocks: [
        {
          kind: "p",
          text: "Códigos de turma são para uso da turma. Não divulgue o código publicamente.",
        },
      ],
    },
    {
      id: "ia",
      title: "9. Conteúdo gerado por IA",
      blocks: [
        {
          kind: "p",
          text: "Parte do conteúdo de estudo pode ser gerada com ajuda de inteligência artificial e revisada pela equipe. Ainda assim, pode haver erros: use o botão de reportar erro na palavra para avisar a gente.",
        },
      ],
    },
    {
      id: "propriedade",
      title: "10. Propriedade intelectual e créditos",
      blocks: [
        {
          kind: "p",
          text: "A marca, o mascote, os ícones e o conteúdo do BitEnglish pertencem ao projeto. As imagens de emoji das palavras são do Twemoji, sob a licença CC BY 4.0. As fontes Pixelify Sans e Nunito usam a SIL Open Font License.",
        },
      ],
    },
    {
      id: "encerramento",
      title: "11. Exclusão e encerramento da conta",
      blocks: [
        {
          kind: "p",
          text: "Você pode excluir sua conta a qualquer momento em Perfil › Configurações › Excluir conta. Também podemos encerrar contas que descumpram estes termos.",
        },
      ],
    },
    {
      id: "alteracoes",
      title: "12. Alterações e lei aplicável",
      blocks: [
        {
          kind: "p",
          text: `Esta é a versão ${TERMS_VERSION}. Quando houver mudança relevante, avisaremos no app e poderemos pedir um novo aceite. Estes termos seguem as leis do Brasil. [PH: foro aplicável]`,
        },
      ],
    },
  ],
};
