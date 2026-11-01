import {
  CONTACT_EMAIL_PLACEHOLDER,
  CONTROLLER_PLACEHOLDER,
  TERMS_VERSION,
  type LegalDocumentContent,
} from "./types";

/**
 * Texto-base da Política de privacidade (tópicos de docs/seguranca/lgpd.md §7; dados, bases, retenção e operadores
 * de lgpd.md §2–§6). [PH: texto jurídico final do dono do produto, a validar com advogado — lgpd.md §10.]
 */
export const PRIVACY: LegalDocumentContent = {
  title: "Política de privacidade",
  intro:
    "Esta política explica quais dados pessoais o BitEnglish trata, para quê, por quanto tempo e como você exerce seus direitos, conforme a Lei Geral de Proteção de Dados (LGPD).",
  sections: [
    {
      id: "controlador",
      title: "1. Quem é o controlador",
      blocks: [
        { kind: "p", text: `O controlador dos dados é ${CONTROLLER_PLACEHOLDER}.` },
        {
          kind: "p",
          text: `Canal para assuntos de privacidade e para exercer seus direitos: ${CONTACT_EMAIL_PLACEHOLDER}.`,
        },
      ],
    },
    {
      id: "dados",
      title: "2. Dados que coletamos",
      blocks: [
        {
          kind: "ul",
          items: [
            "Conta: e-mail e senha (guardada só como hash, pelo serviço de autenticação).",
            "Perfil: nome de exibição, avatar escolhido, meta diária e o aceite destes termos com a declaração de 18 anos ou mais.",
            "Progresso: partidas, XP, sequência de dias, revisões, conquistas e turma.",
            "Chat e moderação: mensagens enviadas, denúncias, bloqueios e eventuais suspensões.",
            "Lembrete diário: a assinatura de notificação do seu navegador, se você ativar.",
            "Dados técnicos: endereço IP, tipo de navegador e registros de acesso, para segurança e funcionamento.",
          ],
        },
        {
          kind: "p",
          text: "Não coletamos dados sensíveis de propósito nem usamos fotos: o avatar é escolhido numa lista.",
        },
      ],
    },
    {
      id: "finalidades",
      title: "3. Para que usamos e com qual base legal",
      blocks: [
        {
          kind: "ul",
          items: [
            "Criar e manter sua conta, o progresso, o ranking, as turmas e o chat: execução do contrato (estes termos).",
            "Moderação, prevenção de fraude de XP e segurança da conta: legítimo interesse.",
            "Lembrete diário por notificação: seu consentimento, que você pode retirar quando quiser.",
            "Cumprir obrigações legais e reaplicar exclusões após restaurar um backup: obrigação legal e legítimo interesse.",
          ],
        },
      ],
    },
    {
      id: "publico",
      title: "4. Público adulto",
      blocks: [
        {
          kind: "p",
          text: "O BitEnglish é para maiores de 18 anos. Não coletamos dados de menores de idade intencionalmente; se isso acontecer, a conta é excluída.",
        },
      ],
    },
    {
      id: "compartilhamento",
      title: "5. Com quem compartilhamos",
      blocks: [
        {
          kind: "p",
          text: "Não vendemos dados. Usamos fornecedores (operadores) que tratam dados em nosso nome:",
        },
        {
          kind: "ul",
          items: [
            "Supabase: banco de dados, autenticação e chat em tempo real (servidores em São Paulo).",
            "Vercel: hospedagem do app e entrega das páginas (empresa nos EUA, com rede global).",
            "Serviços de notificação do seu navegador (Google, Apple, Mozilla ou Microsoft), só se você ativar o lembrete.",
            "Provedor de e-mail para mensagens de conta (confirmação e recuperação de senha).",
          ],
        },
        {
          kind: "p",
          text: "Transferência internacional: alguns fornecedores ficam fora do Brasil, então seus dados podem ser tratados em outros países, com as salvaguardas previstas na LGPD. [PH: mecanismo de transferência a confirmar]",
        },
      ],
    },
    {
      id: "retencao",
      title: "6. Por quanto tempo guardamos",
      blocks: [
        {
          kind: "ul",
          items: [
            "Perfil e progresso: enquanto a conta existir.",
            "Mensagens do chat: 180 dias.",
            "Registros detalhados de partidas: 90 dias.",
            "Assinatura de notificação: até você desativar o lembrete ou excluir a conta.",
            "Registros administrativos (auditoria, só identificadores): até 24 meses.",
            "Backups: apagados em ciclo de algumas semanas; uma exclusão é reaplicada se um backup for restaurado.",
          ],
        },
        {
          kind: "p",
          text: 'Ao excluir a conta, apagamos perfil, progresso, turma, bloqueios e lembretes. Suas mensagens no chat continuam visíveis para os outros participantes até completar 180 dias, mas aparecem como "usuário removido".',
        },
      ],
    },
    {
      id: "direitos",
      title: "7. Seus direitos",
      blocks: [
        {
          kind: "p",
          text: "Você pode pedir confirmação e acesso aos seus dados, correção, anonimização, portabilidade, informação sobre compartilhamento, revisão de decisões e a eliminação dos dados. Muita coisa você faz sozinho no app (editar nome e avatar, excluir a conta). O resto, peça pelo canal de contato; respondemos em até 15 dias.",
        },
      ],
    },
    {
      id: "notificacoes",
      title: "8. Notificações (lembrete diário)",
      blocks: [
        {
          kind: "p",
          text: "O lembrete só é ativado com o seu consentimento, em Perfil › Configurações. Você pode desligar ali ou nas configurações do navegador a qualquer momento. A notificação não leva dados pessoais no texto.",
        },
      ],
    },
    {
      id: "cookies",
      title: "9. Cookies",
      blocks: [
        {
          kind: "p",
          text: "Usamos só os cookies essenciais para manter você conectado. Não usamos cookies de análise nem de publicidade. Suas preferências de tema e de animações ficam guardadas no próprio aparelho.",
        },
      ],
    },
    {
      id: "seguranca",
      title: "10. Segurança",
      blocks: [
        {
          kind: "p",
          text: "Protegemos os dados com conexão criptografada, controle de acesso no banco de dados e verificação em duas etapas para a administração.",
        },
      ],
    },
    {
      id: "incidentes",
      title: "11. Incidentes",
      blocks: [
        {
          kind: "p",
          text: "Se acontecer um incidente de segurança que possa trazer risco a você, avisaremos as pessoas afetadas e a Autoridade Nacional de Proteção de Dados, conforme a regulamentação.",
        },
      ],
    },
    {
      id: "tutor-ia",
      title: "12. Tutor de IA (em breve)",
      blocks: [
        {
          kind: "p",
          text: "O tutor de IA ainda não está ativo. Quando for ativado, esta política será atualizada para explicar o que é enviado ao fornecedor de IA e onde é tratado.",
        },
      ],
    },
    {
      id: "versao",
      title: "13. Versão e alterações",
      blocks: [
        {
          kind: "p",
          text: `Esta é a versão ${TERMS_VERSION}. Mudanças relevantes serão avisadas no app, com a nova data no topo desta página.`,
        },
      ],
    },
  ],
};
