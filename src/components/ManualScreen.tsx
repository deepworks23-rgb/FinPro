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
    title: 'Visão Geral & Navegação',
    subtitle: 'Conheça todos os menus, atalhos do computador e telemóvel, e como instalar o FinTrack como aplicativo.',
    icon: 'rocket_launch',
    keywords: ['inicio', 'começar', 'introducao', 'app', 'fintrack', 'finpro', 'instalar', 'sidebar', 'header', 'menu'],
    steps: [
      {
        title: 'O que é o FinTrack?',
        detail:
          'O FinTrack é uma plataforma moçambicana de gestão financeira preparada para Meticais (MT) e Dólares (USD), com suporte nativo a carteiras móveis (M-Pesa, e-Mola e mKesh), bancos locais, orçamentos mensais, metas de poupança e relatórios profissionais em PDF e CSV.',
      },
      {
        title: 'Menu Lateral (Desktop) vs Menu Inferior (Telemóvel)',
        detail:
          '• No Computador (Sidebar à esquerda): encontra o botão principal "Nova Transação", os links de navegação (Painel Geral, Transações, Metas e Orçamentos, Relatórios, Meu Perfil & Conta), o seletor de Moeda (MZN / USD), o sino de Notificações, o cartão do Plano FinPro com botão "Upgrade", o botão "Instalar App", o seu Perfil e o botão de Sair.\n• No Telemóvel: usa a barra superior compacta (Moeda, Sino e Perfil) e a barra fixa inferior com acesso rápido a Painel, Extrato, botão central "+" (Nova Transação), Metas e Relatórios.',
      },
      {
        title: 'Barra Superior de Atalhos (Apenas Desktop)',
        detail:
          'No computador, o cabeçalho no topo exibe a data atual, o título do ecrã e 4 botões de produtividade rápida:\n1. "+ Receita": abre imediatamente o formulário para registar uma entrada.\n2. "Sincronizar SMS": abre o importador de SMS M-Pesa e e-Mola.\n3. "Ocultar / Mostrar Saldos": ativa ou desativa o modo privacidade (••••••••) em toda a conta.\n4. "Manual": abre este guia interativo.',
      },
      {
        title: 'Instalar como Aplicativo (Android, iPhone e PC)',
        detail:
          'Clique em "Instalar App" no rodapé da barra lateral (ou em Perfil → "Instalar App no Telemóvel"). No Chrome do Android a instalação é direta; no iPhone (Safari) basta tocar em Partilhar e escolher "Ecrã principal". Todos os seus dados sincronizam automaticamente na nuvem.',
      },
    ],
    tip: 'Em locais públicos ou reuniões, clique em "Ocultar Saldos" no cabeçalho ou no ícone de olho dentro do cartão Saldo Total para esconder todos os valores monetários num instante.',
  },
  {
    id: 'conta-trial',
    badge: 'Capítulo 2',
    title: 'Criar Conta, Login & Teste de 7 Dias',
    subtitle: 'Como registar a sua conta, entrar com segurança e entender todas as regras do período de teste gratuito.',
    icon: 'person_add',
    keywords: ['conta', 'registar', 'login', 'entrar', 'teste', 'gratis', '7 dias', 'trial', 'bloqueio', 'fechar'],
    steps: [
      {
        title: 'Criar Conta (Registo Rápido)',
        detail:
          'Na página inicial, clique em "Começar Grátis" (ou "Criar conta" no ecrã de login). Preencha:\n• Nome Completo e Endereço\n• Telemóvel de Moçambique válido (+258 82/84/85/86/87...)\n• E-mail (opcional, útil para contacto)\n• Senha com pelo menos 6 caracteres e aceite os Termos de Uso.',
      },
      {
        title: 'Ativação Automática & Barra Fechável',
        detail:
          'Assim que a conta é criada, o teste gratuito de 7 dias ativa automaticamente sem precisar de aprovação. Uma barra informativa no topo ("Teste Grátis: Restam X dias") acompanha a contagem; pode clicar em "Fazer Upgrade" ou fechá-la no botão "X" para manter o ecrã limpo durante a sessão.',
      },
      {
        title: 'Limites do Período Gratuito & Uso Único',
        detail:
          'O teste gratuito é válido apenas uma única vez por utilizador e número de telemóvel, incluindo:\n• Até 25 lançamentos no total do período de teste\n• Até 3 categorias de orçamento\n• Até 2 metas financeiras\n• Moeda fixa em MZN (Meticais).',
      },
      {
        title: 'O que acontece quando o teste termina?',
        detail:
          'Após 7 dias (ou ao atingir 25 lançamentos), os botões de criar, editar ou apagar registos são bloqueados automaticamente. Os seus dados nunca são apagados — basta ativar o plano FinPro Pessoal para desbloquear tudo imediatamente.',
      },
    ],
    screenshot: {
      src: '/manual/01-cadastro.png',
      alt: 'Tela de criação de conta no FinTrack',
      caption: 'Ecrã de registo e login com o logótipo oficial FinTrack e ativação automática dos 7 dias.',
    },
    warning:
      'O período de teste gratuito de 7 dias só pode ser utilizado uma vez por número de telemóvel. Caso já tenha usado o teste, o sistema bloqueará novas tentativas gratuitas.',
  },
  {
    id: 'dashboard',
    badge: 'Capítulo 3',
    title: 'Painel Geral (Dashboard)',
    subtitle: 'Entenda cada cartão, indicador de saldo, alerta, atalho rápido e gráfico em tempo real.',
    icon: 'dashboard',
    keywords: ['dashboard', 'painel', 'saldo', 'fluxo', 'grafico', 'entradas', 'saidas', 'pendente', 'a receber', 'a pagar'],
    steps: [
      {
        title: 'Saldo Disponível, Limite Diário Seguro & Próximos Vencimentos',
        detail:
          'O cartão principal apresenta:\n• Saldo Disponível: soma apenas das receitas já recebidas menos as despesas já pagas (transações com estado "Concluído").\n• Pode gastar hoje (Limite Seguro Diário): calcula automaticamente quanto pode gastar por dia até ao fim do mês após reservar as despesas pendentes.\n• Entradas e Saídas: totais efetivamente concluídos no período; valores pendentes aparecem abaixo como subtotais informativos ("A receber" / "A pagar").\n• Próximos Vencimentos: agenda rápida com contagem regressiva e liquidação em 1 toque (contas recorrentes agendam o próximo mês automaticamente).\n• Ícone de olho: oculta ou revela valores.',
      },
      {
        title: 'Alertas Críticos e Carteiras Móveis (Lado a Lado)',
        detail:
          'Se o saldo atingir o limite definido no seu Perfil (ex.: negativo ou abaixo da margem), aparece uma faixa de alerta clicável que abre as Notificações.\nAo lado, no cartão "Carteiras Móveis", acompanha os saldos sincronizados da M-Pesa, e-Mola e mKesh e tem o botão "Sincronizar SMS".',
      },
      {
        title: 'Ações Rápidas & Gráficos Interativos',
        detail:
          '• Ações Rápidas: 4 botões diretos para "+ Receita", "- Despesa", "Definir Meta" e "Extrato CSV".\n• Fluxo de Caixa (6 meses): toque ou clique numa barra mensal para inspecionar Entradas, Saídas e % poupada daquele mês.\n• Despesas por Categoria: alterne entre "Todas" ou "Pagas" e clique numa fatia ou legenda para filtrar o valor daquela categoria.',
      },
      {
        title: 'Últimas Transações (2 Colunas no Desktop)',
        detail:
          'Mostra os 10 lançamentos mais recentes em grelha de 2 colunas no computador. Pode clicar no ícone/título de qualquer item para editar, clicar diretamente no selo de estado ("Pago / Recebido" ↔ "Pendente") para alternar em 1 segundo, ou clicar em "Ver todas" para abrir o extrato completo.',
      },
    ],
    screenshot: {
      src: '/manual/02-dashboard.png',
      alt: 'Painel Geral do FinTrack com saldo, carteiras móveis e gráficos',
      caption: 'Painel Geral organizado lado a lado no Desktop: Saldo Total, Carteiras Móveis, Gráficos e Últimas Transações.',
    },
  },
  {
    id: 'carteiras',
    badge: 'Capítulo 4',
    title: 'Carteiras Móveis (M-Pesa & e-Mola por SMS)',
    subtitle: 'Vincule os seus números e importe compras de dados, Credelec, transferências e recebimentos por SMS.',
    icon: 'account_balance_wallet',
    keywords: ['mpesa', 'm-pesa', 'emola', 'e-mola', 'mkesh', 'carteira', 'sms', 'dados', 'credito', 'saldo', 'credelec'],
    steps: [
      {
        title: '1. Aba "Minhas Carteiras" (Vincular Saldo Inicial)',
        detail:
          'Clique em "Sincronizar SMS" no Painel Geral ou no cabeçalho Desktop. Na aba "Minhas Carteiras", escolha o provedor (M-Pesa, e-Mola ou mKesh), informe o número de telefone e o saldo atual para passar a vê-lo no Dashboard.',
      },
      {
        title: '2. Aba "Importar SMS" (Um ou Vários SMS em Lote)',
        detail:
          'Copie os SMS de confirmação recebidos da Vodacom (M-Pesa) ou Movitel (e-Mola) e cole na caixa de texto. Pode colar vários SMS seguidos — o leitor identifica transferências enviadas/recebidas, taxas, compras de crédito/dados, pagamentos Credelec e recargas.',
      },
      {
        title: '3. Pré-visualização, Deduplicação & Confirmação',
        detail:
          'Antes de gravar, o sistema mostra cada lançamento detetado com tipo, categoria sugerida, taxa e novo saldo. Se um SMS já tiver sido importado antes (mesma referência, ex.: DA12ABC345 ou PP250514.1919.a07573), ele é marcado como duplicado e ignorado automaticamente para não repetir valores.',
      },
    ],
    screenshot: {
      src: '/manual/03-carteiras-sms.png',
      alt: 'Modal Sincronizar M-Pesa e e-Mola por SMS com pré-visualização ao vivo',
      caption: 'Sincronização de carteiras móveis e importação em lote de SMS M-Pesa e e-Mola.',
    },
    tip: 'Experimente copiar os exemplos oficiais abaixo e colar no modal "Sincronizar SMS" para ver o reconhecimento automático em ação:',
    codeExampleLabel: 'Exemplos oficiais M-Pesa e e-Mola (clique em Copiar SMS):',
    codeExample:
      'Confirmado. Transferiste 500,00MT para 849876543 - CARLOS. Taxa: 10,00MT. O teu novo saldo M-Pesa e 2.740,00MT. Ref: DA12ABC345\n\ne-Mola: Transferiu 350.00 MT para 861122334 (MARIA). Taxa: 0 MT. Saldo actual: 1895.00 MT. ID da transacao: PP250514.1919.a07573',
  },
  {
    id: 'transacoes',
    badge: 'Capítulo 5',
    title: 'Transações, Categorias & Extrato',
    subtitle: 'Domine todos os campos do formulário de lançamento, crie categorias próprias e use todos os filtros.',
    icon: 'receipt_long',
    keywords: ['transacoes', 'extrato', 'receita', 'despesa', 'pendente', 'filtro', 'data', 'mes', 'ano', 'categoria', 'nova', 'recorrencia'],
    steps: [
      {
        title: 'Formulário Completo de Lançamento (Botões & Campos)',
        detail:
          'Ao clicar em "Nova Transação", "+ Receita" ou "- Despesa", preencha:\n• Tipo: Despesa (vermelho), Receita (verde) ou Transferir (azul, para mover dinheiro entre Banco, M-Pesa, e-Mola ou Numerário sem distorcer receitas/despesas).\n• Modelos Rápidos: botões de preenchimento automático (Credelec, Combustível, Renda, Salário, Freelance, Venda M-Pesa, Banco → M-Pesa, M-Pesa → e-Mola).\n• Valor: teclado monetário com conversão informativa (e taxa opcional em transferências).\n• Descrição, Data e Hora.\n• Categoria + botão "+ Nova": escolha uma categoria existente ou clique em "+ Nova", escreva o nome (ex.: Dízimo, Oficina) e clique em "Guardar" para ficar gravada para sempre na sua conta.\n• Conta / Carteira, Método de Pagamento, Recorrência (Única, Semanal, Mensal, Anual), Referência e Notas.',
      },
      {
        title: 'Estado Concluído vs Pendente (Impacto no Saldo)',
        detail:
          '• Concluído (Recebido / Pago): entra imediatamente no Saldo Disponível e nos orçamentos.\n• Pendente (A Receber / A Pagar): permite definir Data de Vencimento e fica visível no extrato sem alterar o Saldo Disponível até que clique no selo "Pendente" para confirmar o recebimento/pagamento.',
      },
      {
        title: 'Filtros do Extrato, Edição e Exclusão',
        detail:
          'No ecrã Transações, filtre por Dia, Mês e Ano (ou "Todo o Histórico"), além dos menus de Tipo/Estado, Categoria, Conta e caixa de pesquisa por descrição, referência ou notas. Cada cartão permite editar (clique no texto/ícone), alternar estado em 1 toque ou excluir com confirmação.',
      },
    ],
    screenshot: {
      src: '/manual/04-transacoes.png',
      alt: 'Extrato de Transações com filtro Data, Mês e Ano',
      caption: 'Extrato de Transações em 2 colunas no Desktop com filtros combinados por Data, Mês, Ano, Categoria e Conta.',
    },
  },
  {
    id: 'orcamentos',
    badge: 'Capítulo 6',
    title: 'Orçamentos & Metas Financeiras',
    subtitle: 'Defina tetos de gasto mensais com categorias personalizadas e acompanhe as suas metas de poupança.',
    icon: 'savings',
    keywords: ['orcamento', 'limite', 'meta', 'poupanca', 'alerta', 'categoria', 'ciclo mensal', 'aportar'],
    steps: [
      {
        title: 'Criar Orçamento & "+ Nova Categoria"',
        detail:
          'Clique em "+ Novo Orçamento", escolha uma categoria da lista ou clique em "+ Nova Categoria" para criar a sua (ela fica guardada na nuvem), defina o Limite Mensal desejado e guarde. Pode também editar o limite ou remover qualquer orçamento a qualquer momento.',
      },
      {
        title: 'Consumo em Tempo Real & Cores de Alerta',
        detail:
          'Cada despesa concluída da categoria soma automaticamente na barra do orçamento no ciclo mensal escolhido (pode filtrar por Data, Mês e Ano):\n• Verde (< 80%): dentro do planeado.\n• Amarelo (80% a 99%): atenção, próximo do limite.\n• Vermelho (≥ 100%): orçamento ultrapassado.',
      },
      {
        title: 'Metas Financeiras & Botão "+ Aportar"',
        detail:
          'Clique em "+ Nova Meta" para criar objetivos (ex.: Fundo de Emergência, Compra de Equipamento, Viagem) com valor inicial e valor alvo. Sempre que poupar dinheiro, clique em "+ Aportar" no cartão da meta para registar o reforço e acompanhar a barra de progresso até 100%.',
      },
      {
        title: 'Dívidas & Empréstimos ("Quem me deve / A quem devo")',
        detail:
          'No separador "Dívidas & Empréstimos" no topo da tela Metas, registe valores que lhe devem (A Receber) ou que deve (A Pagar) com prazo e contacto. Clique em "Amortizar" para registar pagamentos parciais ou totais — com opção de lançar automaticamente no Extrato e atualizar o Saldo Disponível.',
      },
    ],
    screenshot: {
      src: '/manual/05-orcamentos.png',
      alt: 'Orçamentos por categoria e metas financeiras',
      caption: 'Controlo de Orçamentos por categoria com barras de consumo e secção de Metas de Poupança.',
    },
  },
  {
    id: 'relatorios',
    badge: 'Capítulo 7',
    title: 'Relatórios Profissionais (PDF & CSV)',
    subtitle: 'Analise entradas e saídas por período e exporte documentos prontos para partilha ou contabilidade.',
    icon: 'bar_chart',
    keywords: ['relatorio', 'pdf', 'csv', 'excel', 'exportar', 'extrato', 'contabilista', 'data', 'trimestre'],
    steps: [
      {
        title: 'Seleção de Período e Filtros',
        detail:
          'No ecrã Relatórios, escolha entre Mês (com seletores de Dia, Mês e Ano), Trimestre, Ano completo ou Intervalo Personalizado (Data Inicial → Data Final). Pode ainda filtrar por tipo, estado, categoria ou conta.',
      },
      {
        title: 'Exportar PDF Profissional vs Exportar CSV',
        detail:
          '• Exportar PDF: gera um relatório visual com cabeçalho institucional FinTrack, resumo de Entradas, Saídas, Saldo Líquido, tabela detalhada e carimbo de emissão.\n• Exportar CSV: gera folha de cálculo estruturada pronta para abrir no Microsoft Excel ou Google Sheets.',
      },
      {
        title: 'Bloco de Notas & Listas de Compras',
        detail:
          'No menu Notas & Listas (ou no botão rápido Notas do Painel Geral), crie checklists de compras com preço estimado por item, marque o que já colocou no carrinho e clique em "Lançar como Despesa" para registar o total diretamente na sua carteira. Também pode guardar notas rápidas fixadas no topo.',
      },
    ],
    screenshot: {
      src: '/manual/06-relatorios.png',
      alt: 'Ecrã de Relatórios Financeiros PDF e CSV',
      caption: 'Ecrã de Relatórios com filtros por período e botões de exportação imediata para PDF e CSV.',
    },
  },
  {
    id: 'planos',
    badge: 'Capítulo 8',
    title: 'Planos, Multimoeda & Ativação',
    subtitle: 'Compare o plano Gratuito e o FinPro Pessoal, veja como pagar via M-Pesa/e-Mola e como funciona a validação.',
    icon: 'workspace_premium',
    keywords: ['plano', 'preco', 'pro', 'business', '199', '2149', 'pagar', 'aprovar', 'ativar', 'multimoeda', 'usd'],
    steps: [
      {
        title: 'Planos Disponíveis no MVP',
        detail:
          '• Gratuito (0 MT / 7 dias): teste único por utilizador/telemóvel, até 25 lançamentos, 3 orçamentos, 2 metas e moeda MZN.\n• FinPro Pessoal (199 MT/mês ou 2.149 MT/ano com -10% OFF): tudo ilimitado — lançamentos, orçamentos e metas ilimitados, Multimoeda em tempo real (MZN & USD), relatórios PDF/CSV, Backups na nuvem e restauro em 1 clique (.json), Acesso Web e App instalável no Android e suporte prioritário.\n• Plano Business (Em breve): edição empresarial em preparação, com lançamento previsto após atingirmos 100 utilizadores ativos recorrentes.',
      },
      {
        title: 'Multimoeda (MZN & USD)',
        detail:
          'A conversão em tempo real para Dólares (USD) é exclusiva do plano FinPro Pessoal. Caso tente mudar para USD no plano Gratuito, o sistema exibe um popup informativo com o botão "Ir para Planos".',
      },
      {
        title: 'Ativar, Renovar ou Cancelar via EscalePay (Ativação Imediata)',
        detail:
          'No modal de Planos, alterne entre Mensal (199 MT) ou Anual (2.149 MT, -10% OFF) e clique diretamente em "Ativar Plano Pro" no cartão do FinPro Pessoal. O checkout seguro da EscalePay (M-Pesa) abre de imediato e, assim que concluir o pagamento com o mesmo e-mail ou telefone da sua conta FinTrack, o plano é ativado automaticamente em segundos. Quando já estiver ativo, o próprio cartão permite Renovar (somando +30 ou +365 dias) ou Cancelar Plano a qualquer momento.',
      },
    ],
    screenshot: {
      src: '/manual/07-planos.png',
      alt: 'Modal de Planos Gratuito e FinPro Pessoal',
      caption: 'Comparação dos planos MVP: Gratuito (7 dias) e FinPro Pessoal (tudo ilimitado) + aviso Business em breve.',
    },
  },
  {
    id: 'suporte',
    badge: 'Capítulo 9',
    title: 'Meu Perfil, Segurança, Dicas & Suporte',
    subtitle: 'Gerencie os seus dados, alertas de saldo, senha, suporte técnico, dicas e instalação no telemóvel.',
    icon: 'support_agent',
    keywords: ['suporte', 'ajuda', 'senha', 'chamado', 'whatsapp', 'dicas', 'tips', 'popup', 'alerta', 'perfil', 'instalar'],
    steps: [
      {
        title: 'Cartão do Plano & Dados Pessoais',
        detail:
          'No topo do Perfil vê o estado real do seu plano (Teste 7 Dias, Em Análise, Expirado ou Ativo) com botão "Fazer Upgrade PRO" / "Gerir Plano". Abaixo pode atualizar a sua foto de perfil (com ecrã de recorte e zoom + / - para centrar antes de guardar), nome, e-mail e endereço.',
      },
      {
        title: 'Segurança (Alterar Senha) & Alertas Personalizados',
        detail:
          '• Alterar Senha: ao definir uma nova senha, todas as outras sessões antigas noutros dispositivos são revogadas automaticamente para sua proteção.\n• Alertas de Saldo: na Central de Alertas (Sino), defina o valor mínimo para o aviso de "Saldo Baixo" e o limite negativo para o "Alerta Crítico", ou clique em "Limpar Alertas" para desativar e limpar os avisos ativos.',
      },
      {
        title: 'Suporte FinTrack, Backups (Pro), Zerar Dados, Dicas & Instalar App',
        detail:
          '• Backups de Dados (Exclusivo FinPro Pessoal): crie snapshots na nuvem com 1 clique, descarregue cópias locais em .json e restaure a sua conta a qualquer momento.\n• Zerar Todos os Dados (Gratuito e Pro): permite limpar todas as transações, orçamentos, metas e carteiras mediante confirmação com a sua senha atual.\n• Contactar Suporte: envie um chamado escolhendo categoria, assunto e canal (WhatsApp ou E-mail).\n• Instalar App no Telemóvel: botão rápido para instalar o aplicativo PWA.\n• Reativar Dicas Contextuais (Tips): volta a mostrar os popups discretos de ajuda em todos os ecrãs.\n• Gestão de Sessão: botão para terminar a sessão com segurança.',
      },
    ],
    screenshot: {
      src: '/manual/08-perfil-suporte.png',
      alt: 'Ecrã Meu Perfil, Segurança e Suporte',
      caption: 'Ecrã Meu Perfil com gestão de subscrição, dados pessoais, segurança, instalação e suporte.',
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
          role="dialog"
        >
          <div
            className="max-w-5xl w-full bg-surface-container-lowest rounded-[10px] overflow-hidden shadow-2xl border border-surface-container"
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
