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
    badge: 'Capítulo 1',
    title: 'Visão Geral & Primeiros Passos',
    subtitle: 'Conheça o FinTrack (FinPro) e como organizar as suas finanças pessoais ou empresariais em minutos.',
    icon: 'rocket_launch',
    keywords: ['inicio', 'começar', 'introducao', 'app', 'fintrack', 'finpro', 'instalar'],
    steps: [
      {
        title: 'O que é o FinTrack?',
        detail:
          'O FinTrack é uma plataforma moçambicana de controlo financeiro pensada para a realidade local: suporta MZN e USD, carteiras móveis (M-Pesa e e-Mola), contas bancárias, orçamentos mensais, metas de poupança e relatórios em PDF/CSV.',
      },
      {
        title: 'Acesso Web e Telemóvel',
        detail:
          'Pode aceder pelo navegador do computador ou telemóvel. Todos os seus dados ficam sincronizados na nuvem em tempo real: se registar uma despesa no telemóvel, ela aparece imediatamente no computador.',
      },
      {
        title: 'Modo Privacidade (Ocultar Saldo)',
        detail:
          'Em locais públicos, toque no ícone de olho no cartão de Saldo Total no Painel Geral para ocultar todos os valores monetários com asteriscos (••••••••).',
      },
    ],
    tip: 'Adicione o FinTrack ao ecrã inicial do seu telemóvel através do menu do navegador ("Adicionar ao ecrã inicial") para usá-lo como um aplicativo nativo.',
  },
  {
    id: 'conta-trial',
    badge: 'Capítulo 2',
    title: 'Criar Conta & Teste Grátis (7 Dias)',
    subtitle: 'Como registar a sua conta com número de telemóvel e aproveitar o período de teste gratuito.',
    icon: 'person_add',
    keywords: ['conta', 'registar', 'login', 'entrar', 'teste', 'gratis', '7 dias', 'trial'],
    steps: [
      {
        title: 'Registo Rápido',
        detail:
          'Na página inicial, clique em "Começar Grátis". Preencha o seu nome completo, número de telemóvel válido em Moçambique (+258 82/84/85/86/87...), e-mail opcional, endereço e uma senha com pelo menos 6 caracteres.',
      },
      {
        title: 'Ativação Automática dos 7 Dias',
        detail:
          'Assim que a conta é criada, o período de teste gratuito de 7 dias é ativado automaticamente sem precisar de aprovação. Uma barra no topo mostra quantos dias restam (pode fechá-la no botão X e continuar a acompanhar o seu plano no Perfil).',
      },
      {
        title: 'O que acontece após os 7 dias?',
        detail:
          'O teste gratuito é válido uma única vez por número de telemóvel. Após 7 dias, os botões de criação/edição ficam bloqueados até escolher e ativar o plano FinPro Pessoal.',
      },
    ],
    screenshot: {
      src: '/manual/01-cadastro.png',
      alt: 'Tela de criação de conta no FinTrack',
      caption: 'Ecrã de registo rápido com ativação automática do teste de 7 dias.',
    },
    warning:
      'O período de teste gratuito de 7 dias só pode ser utilizado uma vez por número de telemóvel. Os seus dados nunca são apagados quando o teste termina — basta ativar um plano para continuar de onde parou.',
  },
  {
    id: 'dashboard',
    badge: 'Capítulo 3',
    title: 'Painel Geral (Dashboard)',
    subtitle: 'Entenda os indicadores principais, gráficos em tempo real e atalhos rápidos.',
    icon: 'dashboard',
    keywords: ['dashboard', 'painel', 'saldo', 'fluxo', 'grafico', 'entradas', 'saidas'],
    steps: [
      {
        title: 'Saldo Total Líquido & Resumo',
        detail:
          'O cartão principal apresenta a soma das suas receitas concluídas (Recebido) menos as despesas concluídas (Pago), além da variação percentual face ao mês anterior e da sua taxa de poupança mensal. Lançamentos pendentes (A Receber / A Pagar) aparecem apenas como subtotais informativos e nunca afetam o Saldo Total Líquido antes de serem confirmados.',
      },
      {
        title: 'Ações Rápidas & Barra Superior (Desktop)',
        detail:
          'Use os 4 atalhos abaixo das carteiras no Dashboard ou, no computador, os atalhos diretos no cabeçalho superior (+ Receita, Sincronizar SMS, Ocultar/Mostrar Saldos e Manual) para agir em 1 clique a partir de qualquer ecrã.',
      },
      {
        title: 'Fluxo de Caixa & Despesas por Categoria',
        detail:
          'O gráfico de barras compara Entradas vs Saídas dos últimos 6 meses. Ao lado, o gráfico circular mostra onde o seu dinheiro está a ser gasto (ex: Alimentação, Transporte, Telecomunicações).',
      },
    ],
    screenshot: {
      src: '/manual/02-dashboard.png',
      alt: 'Painel Geral do FinTrack com saldo, carteiras móveis e gráficos',
      caption: 'Visão completa do Painel Geral: Saldo Total, Carteiras Móveis, Ações Rápidas e Gráficos.',
    },
  },
  {
    id: 'carteiras',
    badge: 'Capítulo 4',
    title: 'Carteiras Móveis (M-Pesa & e-Mola por SMS)',
    subtitle: 'Sincronize compras de dados, SMS, transferências e recebimentos sem digitar tudo à mão.',
    icon: 'account_balance_wallet',
    keywords: ['mpesa', 'm-pesa', 'emola', 'e-mola', 'carteira', 'sms', 'dados', 'credito', 'saldo'],
    steps: [
      {
        title: '1. Vincular a sua Carteira',
        detail:
          'No Painel Geral, clique em "Sincronizar SMS" dentro do cartão Carteiras Móveis. Na aba "Minhas Carteiras", escolha M-Pesa (Vodacom) ou e-Mola (Movitel) e informe o seu saldo atual.',
      },
      {
        title: '2. Copiar e Colar o SMS de Confirmação',
        detail:
          'Sempre que receber dinheiro, transferir, comprar pacotes de dados/SMS ou pagar Credelec, copie o SMS oficial da operadora e cole na aba "Importar SMS". Pode colar um ou vários SMS ao mesmo tempo!',
      },
      {
        title: '3. Pré-visualização e Deduplicação Automática',
        detail:
          'O FinTrack identifica automaticamente o valor, a taxa, a categoria (ex: Telecomunicações, Transferências), a referência da transação (para nunca duplicar se colar o mesmo SMS duas vezes) e o novo saldo real da carteira.',
      },
    ],
    screenshot: {
      src: '/manual/03-carteiras-sms.png',
      alt: 'Modal Sincronizar M-Pesa e e-Mola por SMS com pré-visualização ao vivo',
      caption: 'Importação em lote de SMS da M-Pesa e e-Mola com reconhecimento automático de saldo e referência.',
    },
    tip: 'Experimente copiar os exemplos oficiais abaixo e colar no modal "Sincronizar SMS" para ver como o sistema reconhece tudo automaticamente:',
    codeExampleLabel: 'Exemplos oficiais M-Pesa e e-Mola (pode copiar para testar):',
    codeExample:
      'Confirmado. Transferiste 500,00MT para 849876543 - CARLOS. Taxa: 10,00MT. O teu novo saldo M-Pesa e 2.740,00MT. Ref: DA12ABC345\n\ne-Mola: Transferiu 350.00 MT para 861122334 (MARIA). Taxa: 0 MT. Saldo actual: 1895.00 MT. ID da transacao: PP250514.1919.a07573',
  },
  {
    id: 'transacoes',
    badge: 'Capítulo 5',
    title: 'Transações & Extrato Completo',
    subtitle: 'Registe, edite, filtre por Data, Mês e Ano e acompanhe pagamentos pendentes ou concluídos.',
    icon: 'receipt_long',
    keywords: ['transacoes', 'extrato', 'receita', 'despesa', 'pendente', 'filtro', 'data', 'mes', 'ano'],
    steps: [
      {
        title: 'Novo Lançamento & Categorias Personalizadas',
        detail:
          'Preencha a descrição, valor, categoria, conta utilizada (M-Pesa, e-Mola, Banco, Dinheiro) e data. Se precisar de uma categoria que ainda não existe, clique em "+ Nova" ao lado de Categoria para criá-la e guardá-la na sua conta (disponível também em Orçamentos).',
      },
      {
        title: 'Concluído vs Pendente',
        detail:
          'Contas a pagar ou valores a receber podem ser marcados como "Pendente" com data de vencimento. Quando pagar ou receber, clique no estado na lista para marcar como "Concluído" em 1 segundo.',
      },
      {
        title: 'Filtro Unificado (Data · Mês · Ano)',
        detail:
          'No topo do ecrã, selecione um Dia específico (ou Todas as datas), o Mês e o Ano desejados, além de filtrar por conta, categoria ou pesquisar por texto e referência.',
      },
    ],
    screenshot: {
      src: '/manual/04-transacoes.png',
      alt: 'Extrato de Transações com filtro Data, Mês e Ano',
      caption: 'Ecrã de Extrato & Transações com filtros por Data, Mês, Ano, Conta e Categoria.',
    },
  },
  {
    id: 'orcamentos',
    badge: 'Capítulo 6',
    title: 'Orçamentos & Metas Financeiras',
    subtitle: 'Controle os gastos por categoria, acompanhe o Ciclo Mensal e defina metas de poupança.',
    icon: 'savings',
    keywords: ['orcamento', 'limite', 'meta', 'poupanca', 'alerta', 'categoria', 'ciclo mensal'],
    steps: [
      {
        title: 'Orçamentos por Categoria & Ciclo Mensal',
        detail:
          'Crie um orçamento (ex: Alimentação = 8.000 MT/mês). Cada despesa concluída nessa categoria soma automaticamente no orçamento. Pode também filtrar o período por Data, Mês e Ano.',
      },
      {
        title: 'Metas de Poupança',
        detail:
          'Defina metas como "Fundo de Emergência" ou "Compra de Computador" com valor alvo. Use o botão "+ Depositar" sempre que guardar dinheiro para ver a percentagem subir.',
      },
    ],
    screenshot: {
      src: '/manual/05-orcamentos.png',
      alt: 'Orçamentos por categoria e metas financeiras',
      caption: 'Orçamento Mensal, barras de consumo em tempo real e metas de poupança.',
    },
  },
  {
    id: 'relatorios',
    badge: 'Capítulo 7',
    title: 'Relatórios Profissionais (PDF & CSV)',
    subtitle: 'Gere extratos organizados por Data, Mês, Ano ou intervalo personalizado.',
    icon: 'bar_chart',
    keywords: ['relatorio', 'pdf', 'csv', 'excel', 'exportar', 'extrato', 'contabilista', 'data'],
    steps: [
      {
        title: 'Escolha o Período (Data · Mês · Ano ou Personalizado)',
        detail:
          'Filtre exatamente por Dia, Mês e Ano ou selecione Trimestre, Ano completo ou um Intervalo Personalizado entre duas datas.',
      },
      {
        title: 'Exportar PDF ou CSV',
        detail:
          'Clique em "Exportar PDF" para gerar um documento estruturado com resumo de entradas, saídas, saldo e carimbo profissional, ou "Exportar CSV" para abrir no Microsoft Excel ou Google Sheets.',
      },
    ],
    screenshot: {
      src: '/manual/06-relatorios.png',
      alt: 'Ecrã de Relatórios Financeiros PDF e CSV',
      caption: 'Relatórios detalhados com exportação instantânea para PDF e CSV.',
    },
  },
  {
    id: 'planos',
    badge: 'Capítulo 8',
    title: 'Planos & Ativação (M-Pesa / e-Mola)',
    subtitle: 'Entenda os planos disponíveis e como ativar a sua subscrição paga.',
    icon: 'workspace_premium',
    keywords: ['plano', 'preco', 'pro', 'business', '399', 'pagar', 'aprovar', 'ativar'],
    steps: [
      {
        title: 'Planos Oficiais',
        detail:
          '• Gratuito (0 MT / 7 dias): teste único por utilizador, até 25 lançamentos no período de teste, 3 categorias e 2 metas.\n• FinPro Pessoal (399 MT/mês ou 4.309 MT/ano): tudo ilimitado — lançamentos, orçamentos e metas ilimitados, multimoeda MZN/USD, relatórios PDF/CSV, Acesso Web e App instalável no Android e suporte prioritário.\n• Plano Business (Em breve): edição empresarial que será lançada após atingirmos 100 utilizadores ativos recorrentes.',
      },
      {
        title: 'Como Pagar e Ativar',
        detail:
          'Clique em "Fazer Upgrade" ou escolha o plano FinPro Pessoal no modal de preços, selecione M-Pesa, e-Mola ou Cartão, informe o número de confirmação e envie. O sistema gera uma referência (ex: MP-123456) e exibe o aviso "Aprovação em Análise": enquanto o administrador valida o pagamento, o seu plano atual e os respetivos limites mantêm-se em vigor até à ativação oficial. No plano Gratuito, a troca para Multimoeda (USD) mostra um aviso com botão para ir aos Planos.',
      },
    ],
    screenshot: {
      src: '/manual/07-planos.png',
      alt: 'Modal de Planos Gratuito e FinPro Pessoal',
      caption: 'Comparação transparente dos planos Gratuito (7 dias) e FinPro Pessoal (tudo ilimitado).',
    },
  },
  {
    id: 'suporte',
    badge: 'Capítulo 9',
    title: 'Suporte, Segurança & Dicas (Popups)',
    subtitle: 'Como contactar a equipa de suporte, gerir alertas e usar os popups de dicas do app.',
    icon: 'support_agent',
    keywords: ['suporte', 'ajuda', 'senha', 'chamado', 'whatsapp', 'dicas', 'tips', 'popup', 'alerta'],
    steps: [
      {
        title: 'Abrir Chamado de Suporte',
        detail:
          'No menu Perfil, desça até à secção "Suporte & Ajuda", escolha o assunto, categoria e canal preferido (WhatsApp ou E-mail) e envie. A administração recebe o chamado em tempo real.',
      },
      {
        title: 'Alertas Personalizados & Senha',
        detail:
          'Em Perfil, pode configurar a partir de que valor o sistema deve alertar "Saldo Baixo" e alterar a sua senha de acesso com segurança (revogando sessões antigas automaticamente).',
      },
      {
        title: 'Popups de Dicas (Tips)',
        detail:
          'Cada ecrã do FinTrack apresenta um popup flutuante discreto no canto com uma dica rápida. Clique em "Ver no Manual" para abrir o capítulo ou em "Entendi" para dispensar. Pode reativar todas as dicas a qualquer momento no seu Perfil.',
      },
      {
        title: 'Instalar App no Telemóvel',
        detail:
          'Use o botão "Instalar App" no Menu lateral ou "Instalar App no Telemóvel" em Perfil → Plataforma & Navegação. No Android (Chrome) a instalação é direta; no iPhone (Safari) basta seguir as instruções de Partilhar → Ecrã principal.',
      },
    ],
    screenshot: {
      src: '/manual/08-perfil-suporte.png',
      alt: 'Ecrã Meu Perfil, Segurança e Suporte',
      caption: 'Gestão de perfil, alteração de senha, alertas personalizados, suporte e reativação de dicas.',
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
      onNotify(`Partilhe este endereço: ${url}`);
    }
  };

  const handleCopyCodeExample = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify('Exemplo de SMS copiado!');
    } catch {
      onNotify('Não foi possível copiar automaticamente.');
    }
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      {/* Top Sticky Documentation Header */}
      <header className="sticky top-0 z-30 h-16 bg-surface/90 backdrop-blur-md border-b border-surface-container">
        <div className="max-w-6xl w-full h-full mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            aria-label="Abrir índice do manual"
            className="lg:hidden w-9 h-9 rounded-[10px] bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-on-surface cursor-pointer shrink-0"
            onClick={() => setMobileMenuOpen((v) => !v)}
            type="button"
          >
            <AppIcon name={mobileMenuOpen ? 'close' : 'menu_book'} className="text-[20px]" />
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <img
              alt="FinTrack"
              className="w-9 h-9 object-contain shrink-0"
              src="/logo-icon.png"
            />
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
            aria-label="Capítulos do Manual"
            className="bg-surface-container-lowest rounded-[10px] border border-surface-container p-2 space-y-1 shadow-xs"
          >
            {filteredSections.length === 0 ? (
              <p className="p-3 text-[12px] text-on-surface-variant text-center">
                Nenhum tópico encontrado para "{searchQuery}".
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

          {/* Captura de Ecrã Real com Zoom (Lightbox) */}
          {activeSection.screenshot && (
            <figure className="rounded-[10px] border border-surface-container bg-surface-container-low overflow-hidden shadow-sm">
              <div className="px-3.5 py-2 bg-surface-container/70 border-b border-surface-container flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                  <span className="ml-2 text-[11px] font-semibold text-on-surface-variant truncate">
                    Pré-visualização do Sistema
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
                <strong className="block font-bold text-primary mb-0.5">Dica Prática</strong>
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
                    Próximo Capítulo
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

      {/* Lightbox para Ampliar Capturas de Ecrã */}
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
                aria-label="Fechar ampliação"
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
