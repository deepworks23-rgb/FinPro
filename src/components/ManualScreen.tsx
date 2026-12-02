import { useMemo, useState } from 'react';
import { AppIcon } from './AppIcon';

export interface ManualSection {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  icon: string;
  keywords: string[];
  steps: Array<{ title: string; detail: string }>;
  screenshot?: {
    src: string;
    alt: string;
    caption: string;
  };
  tip?: string;
  warning?: string;
  codeExampleLabel?: string;
  codeExample?: string;
}

const MANUAL_SECTIONS: ManualSection[] = [
  {
    id: 'inicio',
    badge: 'CapÃƒÂ­tulo 1',
    title: 'VisÃƒÂ£o Geral & Primeiros Passos',
    subtitle: 'ConheÃƒÂ§a o FinTrack (FinPro) e como organizar as suas finanÃƒÂ§as pessoais ou empresariais em minutos.',
    icon: 'rocket_launch',
    keywords: ['inicio', 'comeÃƒÂ§ar', 'introducao', 'app', 'fintrack', 'finpro', 'instalar'],
    steps: [
      {
        title: 'O que ÃƒÂ© o FinTrack?',
        detail:
          'O FinTrack ÃƒÂ© uma plataforma moÃƒÂ§ambicana de controlo financeiro pensada para a realidade local: suporta MZN e USD, carteiras mÃƒÂ³veis (M-Pesa e e-Mola), contas bancÃƒÂ¡rias, orÃƒÂ§amentos mensais, metas de poupanÃƒÂ§a e relatÃƒÂ³rios em PDF/CSV.',
      },
      {
        title: 'Acesso Web e TelemÃƒÂ³vel',
        detail:
          'Pode aceder pelo navegador do computador ou telemÃƒÂ³vel. Todos os seus dados ficam sincronizados na nuvem em tempo real: se registar uma despesa no telemÃƒÂ³vel, ela aparece imediatamente no computador.',
      },
      {
        title: 'Modo Privacidade (Ocultar Saldo)',
        detail:
          'Em locais pÃƒÂºblicos, toque no ÃƒÂ­cone de olho no cartÃƒÂ£o de Saldo Total no Painel Geral para ocultar todos os valores monetÃƒÂ¡rios com asteriscos (Ã¢â‚¬Â¢Ã¢â‚¬Â¢Ã¢â‚¬Â¢Ã¢â‚¬Â¢Ã¢â‚¬Â¢Ã¢â‚¬Â¢Ã¢â‚¬Â¢Ã¢â‚¬Â¢).',
      },
    ],
    tip: 'Adicione o FinTrack ao ecrÃƒÂ£ inicial do seu telemÃƒÂ³vel atravÃƒÂ©s do menu do navegador ("Adicionar ao ecrÃƒÂ£ inicial") para usÃƒÂ¡-lo como um aplicativo nativo.',
  },
  {
    id: 'conta-trial',
    badge: 'CapÃƒÂ­tulo 2',
    title: 'Criar Conta & Teste GrÃƒÂ¡tis (7 Dias)',
    subtitle: 'Como registar a sua conta com nÃƒÂºmero de telemÃƒÂ³vel e aproveitar o perÃƒÂ­odo de teste gratuito.',
    icon: 'person_add',
    keywords: ['conta', 'registar', 'login', 'entrar', 'teste', 'gratis', '7 dias', 'trial'],
    steps: [
      {
        title: 'Registo RÃƒÂ¡pido',
        detail:
          'Na pÃƒÂ¡gina inicial, clique em "ComeÃƒÂ§ar GrÃƒÂ¡tis". Preencha o seu nome completo, nÃƒÂºmero de telemÃƒÂ³vel vÃƒÂ¡lido em MoÃƒÂ§ambique (+258 82/84/85/86/87...), e-mail opcional, endereÃƒÂ§o e uma senha com pelo menos 6 caracteres.',
      },
      {
        title: 'AtivaÃƒÂ§ÃƒÂ£o AutomÃƒÂ¡tica dos 7 Dias',
        detail:
          'Assim que a conta ÃƒÂ© criada, o perÃƒÂ­odo de teste gratuito de 7 dias ÃƒÂ© ativado automaticamente sem precisar de aprovaÃƒÂ§ÃƒÂ£o. Uma barra no topo mostra quantos dias restam.',
      },
      {
        title: 'O que acontece apÃƒÂ³s os 7 dias?',
        detail:
          'O teste gratuito ÃƒÂ© vÃƒÂ¡lido uma ÃƒÂºnica vez por nÃƒÂºmero de telemÃƒÂ³vel. ApÃƒÂ³s 7 dias, os botÃƒÂµes de criaÃƒÂ§ÃƒÂ£o/ediÃƒÂ§ÃƒÂ£o ficam bloqueados atÃƒÂ© escolher e ativar o plano FinPro Pessoal ou FinPro NegÃƒÂ³cios.',
      },
    ],
    screenshot: {
      src: '/manual/01-cadastro.png',
      alt: 'Tela de criaÃƒÂ§ÃƒÂ£o de conta no FinTrack',
      caption: 'EcrÃƒÂ£ de registo rÃƒÂ¡pido com ativaÃƒÂ§ÃƒÂ£o automÃƒÂ¡tica do teste de 7 dias.',
    },
    warning:
      'O perÃƒÂ­odo de teste gratuito de 7 dias sÃƒÂ³ pode ser utilizado uma vez por nÃƒÂºmero de telemÃƒÂ³vel. Os seus dados nunca sÃƒÂ£o apagados quando o teste termina Ã¢â‚¬â€ basta ativar um plano para continuar de onde parou.',
  },
  {
    id: 'dashboard',
    badge: 'CapÃƒÂ­tulo 3',
    title: 'Painel Geral (Dashboard)',
    subtitle: 'Entenda os indicadores principais, grÃƒÂ¡ficos em tempo real e atalhos rÃƒÂ¡pidos.',
    icon: 'dashboard',
    keywords: ['dashboard', 'painel', 'saldo', 'fluxo', 'grafico', 'entradas', 'saidas'],
    steps: [
      {
        title: 'Saldo Total LÃƒÂ­quido & Resumo',
        detail:
          'O cartÃƒÂ£o principal apresenta a soma das suas receitas concluÃƒÂ­das menos as despesas concluÃƒÂ­das, alÃƒÂ©m da variaÃƒÂ§ÃƒÂ£o percentual face ao mÃƒÂªs anterior e da sua taxa de poupanÃƒÂ§a mensal.',
      },
      {
        title: 'AÃƒÂ§ÃƒÂµes RÃƒÂ¡pidas',
        detail:
          'Use os 4 atalhos abaixo das carteiras para lanÃƒÂ§ar rapidamente uma + Receita, - Despesa, definir uma Meta ou descarregar o Extrato CSV.',
      },
      {
        title: 'Fluxo de Caixa & Despesas por Categoria',
        detail:
          'O grÃƒÂ¡fico de barras compara Entradas vs SaÃƒÂ­das dos ÃƒÂºltimos 6 meses. Ao lado, o grÃƒÂ¡fico circular mostra onde o seu dinheiro estÃƒÂ¡ a ser gasto (ex: AlimentaÃƒÂ§ÃƒÂ£o, Transporte, TelecomunicaÃƒÂ§ÃƒÂµes).',
      },
    ],
    screenshot: {
      src: '/manual/02-dashboard.png',
      alt: 'Painel Geral do FinTrack com saldo, carteiras mÃƒÂ³veis e grÃƒÂ¡ficos',
      caption: 'VisÃƒÂ£o completa do Painel Geral: Saldo Total, Carteiras MÃƒÂ³veis, AÃƒÂ§ÃƒÂµes RÃƒÂ¡pidas e GrÃƒÂ¡ficos.',
    },
  },
  {
    id: 'carteiras',
    badge: 'CapÃƒÂ­tulo 4',
    title: 'Carteiras MÃƒÂ³veis (M-Pesa & e-Mola por SMS)',
    subtitle: 'Sincronize compras de dados, SMS, transferÃƒÂªncias e recebimentos sem digitar tudo ÃƒÂ  mÃƒÂ£o.',
    icon: 'account_balance_wallet',
    keywords: ['mpesa', 'm-pesa', 'emola', 'e-mola', 'carteira', 'sms', 'dados', 'credito', 'saldo'],
    steps: [
      {
        title: '1. Vincular a sua Carteira',
        detail:
          'No Painel Geral, clique em "Sincronizar SMS" dentro do cartÃƒÂ£o Carteiras MÃƒÂ³veis. Na aba "Minhas Carteiras", escolha M-Pesa (Vodacom) ou e-Mola (Movitel) e informe o seu saldo atual.',
      },
      {
        title: '2. Copiar e Colar o SMS de ConfirmaÃƒÂ§ÃƒÂ£o',
        detail:
          'Sempre que receber dinheiro, transferir, comprar pacotes de dados/SMS ou pagar Credelec, copie o SMS oficial da operadora e cole na aba "Importar SMS". Pode colar um ou vÃƒÂ¡rios SMS ao mesmo tempo!',
      },
      {
        title: '3. PrÃƒÂ©-visualizaÃƒÂ§ÃƒÂ£o e DeduplicaÃƒÂ§ÃƒÂ£o AutomÃƒÂ¡tica',
        detail:
          'O FinTrack identifica automaticamente o valor, a taxa, a categoria (ex: TelecomunicaÃƒÂ§ÃƒÂµes, TransferÃƒÂªncias), a referÃƒÂªncia da transaÃƒÂ§ÃƒÂ£o (para nunca duplicar se colar o mesmo SMS duas vezes) e o novo saldo real da carteira.',
      },
    ],
    screenshot: {
      src: '/manual/03-carteiras-sms.png',
      alt: 'Modal Sincronizar M-Pesa e e-Mola por SMS com prÃƒÂ©-visualizaÃƒÂ§ÃƒÂ£o ao vivo',
      caption: 'ImportaÃƒÂ§ÃƒÂ£o em lote de SMS da M-Pesa e e-Mola com reconhecimento automÃƒÂ¡tico de saldo e referÃƒÂªncia.',
    },
    tip: 'Experimente copiar os exemplos oficiais abaixo e colar no modal "Sincronizar SMS" para ver como o sistema reconhece tudo automaticamente:',
    codeExampleLabel: 'Exemplos oficiais M-Pesa e e-Mola (pode copiar para testar):',
    codeExample:
      'Confirmado. Transferiste 500,00MT para 849876543 - CARLOS. Taxa: 10,00MT. O teu novo saldo M-Pesa e 2.740,00MT. Ref: DA12ABC345\n\ne-Mola: Transferiu 350.00 MT para 861122334 (MARIA). Taxa: 0 MT. Saldo actual: 1895.00 MT. ID da transacao: PP250514.1919.a07573',
  },
  {
    id: 'transacoes',
    badge: 'CapÃƒÂ­tulo 5',
    title: 'TransaÃƒÂ§ÃƒÂµes & Extrato Completo',
    subtitle: 'Registe, edite, filtre por Data, MÃƒÂªs e Ano e acompanhe pagamentos pendentes ou concluÃƒÂ­dos.',
    icon: 'receipt_long',
    keywords: ['transacoes', 'extrato', 'receita', 'despesa', 'pendente', 'filtro', 'data', 'mes', 'ano'],
    steps: [
      {
        title: 'Novo LanÃƒÂ§amento (+ Receita / - Despesa)',
        detail:
          'Preencha a descriÃƒÂ§ÃƒÂ£o, valor, categoria, conta utilizada (M-Pesa, e-Mola, Banco, Dinheiro) e data. Pode tambÃƒÂ©m usar os botÃƒÂµes de Preenchimento RÃƒÂ¡pido no topo do formulÃƒÂ¡rio.',
      },
      {
        title: 'ConcluÃƒÂ­do vs Pendente',
        detail:
          'Contas a pagar ou valores a receber podem ser marcados como "Pendente" com data de vencimento. Quando pagar ou receber, clique no estado na lista para marcar como "ConcluÃƒÂ­do" em 1 segundo.',
      },
      {
        title: 'Filtro Unificado (Data Ã‚Â· MÃƒÂªs Ã‚Â· Ano)',
        detail:
          'No topo do ecrÃƒÂ£, selecione um Dia especÃƒÂ­fico (ou Todas as datas), o MÃƒÂªs e o Ano desejados, alÃƒÂ©m de filtrar por conta, categoria ou pesquisar por texto e referÃƒÂªncia.',
      },
    ],
    screenshot: {
      src: '/manual/04-transacoes.png',
      alt: 'Extrato de TransaÃƒÂ§ÃƒÂµes com filtro Data, MÃƒÂªs e Ano',
      caption: 'EcrÃƒÂ£ de Extrato & TransaÃƒÂ§ÃƒÂµes com filtros por Data, MÃƒÂªs, Ano, Conta e Categoria.',
    },
  },
  {
    id: 'orcamentos',
    badge: 'CapÃƒÂ­tulo 6',
    title: 'OrÃƒÂ§amentos & Metas Financeiras',
    subtitle: 'Controle os gastos por categoria, acompanhe o Ciclo Mensal e defina metas de poupanÃƒÂ§a.',
    icon: 'savings',
    keywords: ['orcamento', 'limite', 'meta', 'poupanca', 'alerta', 'categoria', 'ciclo mensal'],
    steps: [
      {
        title: 'OrÃƒÂ§amentos por Categoria & Ciclo Mensal',
        detail:
          'Crie um orÃƒÂ§amento (ex: AlimentaÃƒÂ§ÃƒÂ£o = 8.000 MT/mÃƒÂªs). Cada despesa concluÃƒÂ­da nessa categoria soma automaticamente no orÃƒÂ§amento. Pode tambÃƒÂ©m filtrar o perÃƒÂ­odo por Data, MÃƒÂªs e Ano.',
      },
      {
        title: 'Metas de PoupanÃƒÂ§a',
        detail:
          'Defina metas como "Fundo de EmergÃƒÂªncia" ou "Compra de Computador" com valor alvo. Use o botÃƒÂ£o "+ Depositar" sempre que guardar dinheiro para ver a percentagem subir.',
      },
    ],
    screenshot: {
      src: '/manual/05-orcamentos.png',
      alt: 'OrÃƒÂ§amentos por categoria e metas financeiras',
      caption: 'OrÃƒÂ§amento Mensal, barras de consumo em tempo real e metas de poupanÃƒÂ§a.',
    },
  },
  {
    id: 'relatorios',
    badge: 'CapÃƒÂ­tulo 7',
    title: 'RelatÃƒÂ³rios Profissionais (PDF & CSV)',
    subtitle: 'Gere extratos organizados por Data, MÃƒÂªs, Ano ou intervalo personalizado.',
    icon: 'bar_chart',
    keywords: ['relatorio', 'pdf', 'csv', 'excel', 'exportar', 'extrato', 'contabilista', 'data'],
    steps: [
      {
        title: 'Escolha o PerÃƒÂ­odo (Data Ã‚Â· MÃƒÂªs Ã‚Â· Ano ou Personalizado)',
        detail:
          'Filtre exatamente por Dia, MÃƒÂªs e Ano ou selecione Trimestre, Ano completo ou um Intervalo Personalizado entre duas datas.',
      },
      {
        title: 'Exportar PDF ou CSV',
        detail:
          'Clique em "Exportar PDF" para gerar um documento estruturado com resumo de entradas, saÃƒÂ­das, saldo e carimbo profissional, ou "Exportar CSV" para abrir no Microsoft Excel ou Google Sheets.',
      },
    ],
    screenshot: {
      src: '/manual/06-relatorios.png',
      alt: 'EcrÃƒÂ£ de RelatÃƒÂ³rios Financeiros PDF e CSV',
      caption: 'RelatÃƒÂ³rios detalhados com exportaÃƒÂ§ÃƒÂ£o instantÃƒÂ¢nea para PDF e CSV.',
    },
  },
  {
    id: 'planos',
    badge: 'CapÃƒÂ­tulo 8',
    title: 'Planos & AtivaÃƒÂ§ÃƒÂ£o (M-Pesa / e-Mola)',
    subtitle: 'Entenda os planos disponÃƒÂ­veis e como ativar a sua subscriÃƒÂ§ÃƒÂ£o paga.',
    icon: 'workspace_premium',
    keywords: ['plano', 'preco', 'pro', 'business', '399', 'pagar', 'aprovar', 'ativar'],
    steps: [
      {
        title: 'Planos Oficiais',
        detail:
          'Ã¢â‚¬Â¢ Gratuito (0 MT / 7 dias): teste ÃƒÂºnico por utilizador, atÃƒÂ© 25 lanÃƒÂ§amentos no perÃƒÂ­odo de teste, 3 categorias e 2 metas.\nÃ¢â‚¬Â¢ FinPro Pessoal (399 MT/mÃƒÂªs ou 4.309 MT/ano): tudo ilimitado Ã¢â‚¬â€ lanÃƒÂ§amentos, orÃƒÂ§amentos e metas ilimitados, multimoeda MZN/USD, relatÃƒÂ³rios PDF/CSV, Acesso Web e App instalÃƒÂ¡vel no Android e suporte prioritÃƒÂ¡rio.\nÃ¢â‚¬Â¢ Plano Business (Em breve): ediÃƒÂ§ÃƒÂ£o empresarial que serÃƒÂ¡ lanÃƒÂ§ada apÃƒÂ³s atingirmos 100 utilizadores ativos recorrentes.',
      },
      {
        title: 'Como Pagar e Ativar',
        detail:
          'Clique em "Fazer Upgrade" ou escolha o plano FinPro Pessoal no modal de preÃƒÂ§os, selecione M-Pesa, e-Mola ou CartÃƒÂ£o, informe o nÃƒÂºmero de confirmaÃƒÂ§ÃƒÂ£o e envie. O sistema gera uma referÃƒÂªncia (ex: MP-123456) e o administrador valida o pagamento para ativar o plano imediatamente.',
      },
    ],
    screenshot: {
      src: '/manual/07-planos.png',
      alt: 'Modal de Planos Gratuito e FinPro Pessoal',
      caption: 'ComparaÃƒÂ§ÃƒÂ£o transparente dos planos Gratuito (7 dias) e FinPro Pessoal (tudo ilimitado).',
    },
  },
  {
    id: 'suporte',
    badge: 'CapÃƒÂ­tulo 9',
    title: 'Suporte, SeguranÃƒÂ§a & Dicas (Popups)',
    subtitle: 'Como contactar a equipa de suporte, gerir alertas e usar os popups de dicas do app.',
    icon: 'support_agent',
    keywords: ['suporte', 'ajuda', 'senha', 'chamado', 'whatsapp', 'dicas', 'tips', 'popup', 'alerta'],
    steps: [
      {
        title: 'Abrir Chamado de Suporte',
        detail:
          'No menu Perfil, desÃƒÂ§a atÃƒÂ© ÃƒÂ  secÃƒÂ§ÃƒÂ£o "Suporte & Ajuda", escolha o assunto, categoria e canal preferido (WhatsApp ou E-mail) e envie. A administraÃƒÂ§ÃƒÂ£o recebe o chamado em tempo real.',
      },
      {
        title: 'Alertas Personalizados & Senha',
        detail:
          'Em Perfil, pode configurar a partir de que valor o sistema deve alertar "Saldo Baixo" e alterar a sua senha de acesso com seguranÃƒÂ§a (revogando sessÃƒÂµes antigas automaticamente).',
      },
      {
        title: 'Popups de Dicas (Tips)',
        detail:
          'Cada ecrÃƒÂ£ do FinTrack apresenta um popup flutuante discreto no canto com uma dica rÃƒÂ¡pida. Clique em "Ver no Manual" para abrir o capÃƒÂ­tulo ou em "Entendi" para dispensar. Pode reativar todas as dicas a qualquer momento no seu Perfil.',
      },
    ],
    screenshot: {
      src: '/manual/08-perfil-suporte.png',
      alt: 'EcrÃƒÂ£ Meu Perfil, SeguranÃƒÂ§a e Suporte',
      caption: 'GestÃƒÂ£o de perfil, alteraÃƒÂ§ÃƒÂ£o de senha, alertas personalizados, suporte e reativaÃƒÂ§ÃƒÂ£o de dicas.',
    },
  },
];

interface ManualScreenProps {
  initialSectionId?: string | null;
  isAuthenticated: boolean;
  onBackToApp: () => void;
  onGoToLogin: () => void;
  onNotify: (msg: string) => void;
}

export function ManualScreen({
  initialSectionId,
  isAuthenticated,
  onBackToApp,
  onGoToLogin,
  onNotify,
}: ManualScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeId, setActiveId] = useState<string>(
    initialSectionId && MANUAL_SECTIONS.some((s) => s.id === initialSectionId)
      ? initialSectionId
      : MANUAL_SECTIONS[0].id
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [zoomedImage, setZoomedImage] = useState<{ src: string; alt: string; caption: string } | null>(null);

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return MANUAL_SECTIONS;
    return MANUAL_SECTIONS.filter(
      (sec) =>
        sec.title.toLowerCase().includes(q) ||
        sec.subtitle.toLowerCase().includes(q) ||
        sec.keywords.some((k) => k.includes(q)) ||
        sec.steps.some(
          (st) => st.title.toLowerCase().includes(q) || st.detail.toLowerCase().includes(q)
        )
    );
  }, [searchQuery]);

  const activeSection = useMemo(() => {
    return (
      filteredSections.find((s) => s.id === activeId) ??
      filteredSections[0] ??
      MANUAL_SECTIONS[0]
    );
  }, [filteredSections, activeId]);

  const currentIdx = MANUAL_SECTIONS.findIndex((s) => s.id === activeSection.id);
  const prevSection = currentIdx > 0 ? MANUAL_SECTIONS[currentIdx - 1] : null;
  const nextSection =
    currentIdx >= 0 && currentIdx < MANUAL_SECTIONS.length - 1
      ? MANUAL_SECTIONS[currentIdx + 1]
      : null;

  const handleCopyManualLink = async () => {
    const url = typeof window !== 'undefined' ? `${window.location.origin}/manual` : '/manual';
    try {
      await navigator.clipboard.writeText(url);
      onNotify('Link do manual copiado! Pode partilhar com os seus clientes.');
    } catch {
      onNotify(`Partilhe este endereÃƒÂ§o: ${url}`);
    }
  };

  const handleCopyCodeExample = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify('Exemplo de SMS copiado!');
    } catch {
      onNotify('NÃƒÂ£o foi possÃƒÂ­vel copiar automaticamente.');
    }
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      {/* Top Sticky Documentation Header */}
      <header className="sticky top-0 z-30 h-16 bg-surface/90 backdrop-blur-md border-b border-surface-container px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            aria-label="Abrir ÃƒÂ­ndice do manual"
            className="lg:hidden w-9 h-9 rounded-[10px] bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-on-surface cursor-pointer shrink-0"
            onClick={() => setMobileMenuOpen((v) => !v)}
            type="button"
          >
            <AppIcon name={mobileMenuOpen ? 'close' : 'menu_book'} className="text-[20px]" />
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-[10px] bg-primary text-on-primary flex items-center justify-center shrink-0 shadow-xs">
              <AppIcon name="menu_book" className="text-[20px]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-[15px] tracking-tight text-on-surface truncate">
                  FinTrack Docs
                </span>
                <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-primary-fixed text-primary text-[10px] font-bold">
                  Manual do Cliente
                </span>
              </div>
              <span className="text-[11px] text-on-surface-variant hidden sm:block">
                Guia interativo passo a passo
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            className="h-9 px-3 rounded-[10px] bg-surface-container hover:bg-surface-container-high text-on-surface text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
            onClick={handleCopyManualLink}
            type="button"
          >
            <AppIcon name="share" className="text-[16px]" />
            <span className="hidden sm:inline">Copiar Link</span>
          </button>

          {isAuthenticated ? (
            <button
              className="h-9 px-3.5 rounded-[10px] bg-primary hover:bg-primary-container text-on-primary text-[12px] font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
              onClick={onBackToApp}
              type="button"
            >
              <AppIcon name="arrow_back" className="text-[16px]" />
              <span>Voltar ao App</span>
            </button>
          ) : (
            <button
              className="h-9 px-3.5 rounded-[10px] bg-primary hover:bg-primary-container text-on-primary text-[12px] font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
              onClick={onGoToLogin}
              type="button"
            >
              <AppIcon name="login" className="text-[16px]" />
              <span>Abrir App</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Docs Layout */}
      <div className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Navigation Sidebar */}
        <aside
          className={`lg:col-span-4 xl:col-span-3 lg:sticky lg:top-22 space-y-4 ${
            mobileMenuOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* Search Input */}
          <div className="relative">
            <AppIcon
              name="search"
              className="text-[18px] text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              className="w-full h-10 pl-9 pr-3 rounded-[10px] bg-surface-container-lowest border border-surface-container text-[12.5px] text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary/25"
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pesquisar no manual..."
              type="search"
              value={searchQuery}
            />
          </div>

          {/* Chapters List */}
          <nav
            aria-label="CapÃƒÂ­tulos do Manual"
            className="bg-surface-container-lowest rounded-[10px] border border-surface-container p-2 space-y-1 shadow-xs"
          >
            {filteredSections.length === 0 ? (
              <p className="p-3 text-[12px] text-on-surface-variant text-center">
                Nenhum tÃƒÂ³pico encontrado para "{searchQuery}".
              </p>
            ) : (
              filteredSections.map((sec) => {
                const isActive = sec.id === activeSection.id;
                return (
                  <button
                    className={`w-full text-left px-3 py-2.5 rounded-[10px] flex items-center gap-2.5 transition-all cursor-pointer ${
                      isActive
                        ? 'bg-primary-fixed text-primary font-bold shadow-2xs'
                        : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                    }`}
                    key={sec.id}
                    onClick={() => {
                      setActiveId(sec.id);
                      setMobileMenuOpen(false);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    type="button"
                  >
                    <AppIcon name={sec.icon} className="text-[18px] shrink-0" />
                    <div className="min-w-0 flex-1">
                      <span className="block text-[10px] uppercase tracking-wider opacity-75">
                        {sec.badge}
                      </span>
                      <span className="block text-[12.5px] leading-snug truncate">{sec.title}</span>
                    </div>
                  </button>
                );
              })
            )}
          </nav>
        </aside>

        {/* Right Content Reader */}
        <main className="lg:col-span-8 xl:col-span-9 bg-surface-container-lowest rounded-[10px] border border-surface-container p-5 sm:p-8 shadow-xs space-y-6">
          {/* Chapter Header */}
          <div className="border-b border-surface-container pb-5 space-y-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-fixed text-primary text-[11px] font-bold">
              <AppIcon name={activeSection.icon} className="text-[14px]" />
              <span>{activeSection.badge}</span>
            </div>
            <h1 className="text-[22px] sm:text-[28px] font-extrabold text-on-surface tracking-tight leading-tight">
              {activeSection.title}
            </h1>
            <p className="text-[13.5px] sm:text-[14.5px] text-on-surface-variant leading-relaxed">
              {activeSection.subtitle}
            </p>
          </div>

          {/* Step-by-step Cards */}
          <div className="space-y-4">
            {activeSection.steps.map((step, index) => (
              <div
                className="p-4 sm:p-5 rounded-[10px] bg-surface-container-low/70 border border-surface-container space-y-1.5"
                key={step.title}
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-primary text-on-primary text-[11px] font-extrabold flex items-center justify-center shrink-0">
                    {index + 1}
                  </span>
                  <h2 className="text-[15px] font-bold text-on-surface">{step.title}</h2>
                </div>
                <p className="text-[13px] sm:text-[13.5px] text-on-surface-variant leading-relaxed whitespace-pre-line pl-8">
                  {step.detail}
                </p>
              </div>
            ))}
          </div>

          {/* Captura de EcrÃƒÂ£ Real com Zoom (Lightbox) */}
          {activeSection.screenshot && (
            <figure className="rounded-[10px] border border-surface-container bg-surface-container-low overflow-hidden shadow-sm">
              <div className="px-3.5 py-2 bg-surface-container/70 border-b border-surface-container flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                  <span className="ml-2 text-[11px] font-semibold text-on-surface-variant truncate">
                    PrÃƒÂ©-visualizaÃƒÂ§ÃƒÂ£o do Sistema
                  </span>
                </div>
                <button
                  className="px-2 py-0.5 rounded-[10px] bg-surface-container-lowest hover:bg-primary hover:text-on-primary text-[11px] font-bold text-on-surface flex items-center gap-1 cursor-pointer transition-colors"
                  onClick={() => setZoomedImage(activeSection.screenshot!)}
                  type="button"
                >
                  <AppIcon name="search" className="text-[13px]" />
                  <span>Ampliar</span>
                </button>
              </div>
              <button
                aria-label={`Ampliar ${activeSection.screenshot.alt}`}
                className="block w-full cursor-zoom-in bg-surface-container-lowest"
                onClick={() => setZoomedImage(activeSection.screenshot!)}
                type="button"
              >
                <img
                  alt={activeSection.screenshot.alt}
                  className="w-full h-auto object-cover"
                  loading="lazy"
                  src={activeSection.screenshot.src}
                />
              </button>
              <figcaption className="px-4 py-2.5 text-[12px] text-on-surface-variant border-t border-surface-container bg-surface-container-low">
                {activeSection.screenshot.caption}
              </figcaption>
            </figure>
          )}

          {/* Tip Callout */}
          {activeSection.tip && (
            <div className="p-4 rounded-[10px] bg-primary-fixed/35 border border-primary/25 flex items-start gap-3">
              <AppIcon name="lightbulb" className="text-[20px] text-primary shrink-0 mt-0.5" />
              <div className="text-[13px] text-on-surface leading-relaxed">
                <strong className="block font-bold text-primary mb-0.5">Dica PrÃƒÂ¡tica</strong>
                {activeSection.tip}
              </div>
            </div>
          )}

          {/* Copyable SMS / Code Example */}
          {activeSection.codeExample && (
            <div className="rounded-[10px] border border-surface-container bg-surface-container-low overflow-hidden">
              <div className="px-4 py-2 bg-surface-container flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-bold text-on-surface-variant">
                  {activeSection.codeExampleLabel}
                </span>
                <button
                  className="px-2.5 py-1 rounded-[10px] bg-surface-container-lowest hover:bg-primary hover:text-on-primary text-on-surface text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                  onClick={() => handleCopyCodeExample(activeSection.codeExample!)}
                  type="button"
                >
                  <AppIcon name="content_copy" className="text-[13px]" />
                  <span>Copiar SMS</span>
                </button>
              </div>
              <pre className="p-4 text-[12px] font-mono text-on-surface whitespace-pre-wrap leading-relaxed">
                {activeSection.codeExample}
              </pre>
            </div>
          )}

          {/* Warning Callout */}
          {activeSection.warning && (
            <div className="p-4 rounded-[10px] bg-amber-50 border border-amber-300 flex items-start gap-3">
              <AppIcon
                name="info"
                className="text-[20px] text-amber-700 shrink-0 mt-0.5"
              />
              <div className="text-[13px] text-amber-950 leading-relaxed">
                <strong className="block font-bold mb-0.5">Importante</strong>
                {activeSection.warning}
              </div>
            </div>
          )}

          {/* Prev / Next Chapter Navigation */}
          <div className="pt-5 border-t border-surface-container flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            {prevSection ? (
              <button
                className="px-4 py-3 rounded-[10px] bg-surface-container-low hover:bg-surface-container text-left flex items-center gap-2.5 transition-colors cursor-pointer"
                onClick={() => {
                  setActiveId(prevSection.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                type="button"
              >
                <AppIcon name="arrow_back" className="text-[18px] text-on-surface-variant" />
                <div>
                  <span className="block text-[10px] font-bold uppercase text-on-surface-variant">
                    Anterior
                  </span>
                  <span className="block text-[13px] font-bold text-on-surface">
                    {prevSection.title}
                  </span>
                </div>
              </button>
            ) : (
              <div />
            )}

            {nextSection && (
              <button
                className="px-4 py-3 rounded-[10px] bg-primary-fixed/40 hover:bg-primary-fixed text-right flex items-center justify-end gap-2.5 transition-colors cursor-pointer"
                onClick={() => {
                  setActiveId(nextSection.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                type="button"
              >
                <div>
                  <span className="block text-[10px] font-bold uppercase text-primary">
                    PrÃƒÂ³ximo CapÃƒÂ­tulo
                  </span>
                  <span className="block text-[13px] font-bold text-primary">
                    {nextSection.title}
                  </span>
                </div>
                <AppIcon name="arrow_forward" className="text-[18px] text-primary" />
              </button>
            )}
          </div>
        </main>
      </div>

      {/* Lightbox para Ampliar Capturas de EcrÃƒÂ£ */}
      {zoomedImage && (
        <div
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setZoomedImage(null)}
          role="dialog"
        >
          <div
            className="max-w-5xl w-full bg-surface-container-lowest rounded-[10px] overflow-hidden shadow-2xl border border-surface-container"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-surface-container flex items-center justify-between gap-3">
              <span className="text-[13px] font-bold text-on-surface truncate">
                {zoomedImage.caption}
              </span>
              <button
                aria-label="Fechar ampliaÃƒÂ§ÃƒÂ£o"
                className="w-8 h-8 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-on-surface cursor-pointer shrink-0"
                onClick={() => setZoomedImage(null)}
                type="button"
              >
                <AppIcon name="close" className="text-[18px]" />
              </button>
            </div>
            <div className="max-h-[80vh] overflow-auto bg-black/5">
              <img alt={zoomedImage.alt} className="w-full h-auto" src={zoomedImage.src} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
