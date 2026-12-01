import { useEffect, useState } from 'react';
import { AppIcon } from './AppIcon';
import type { AppScreen } from '../types/finance';

export const DISMISSED_TIPS_KEY = 'fintrack_dismissed_tips_v1';

interface ScreenTipDefinition {
  id: string;
  screen: AppScreen;
  title: string;
  description: string;
  manualSection: string;
}

const SCREEN_TIPS: Partial<Record<AppScreen, ScreenTipDefinition>> = {
  'dashboard-inicio': {
    id: 'tip_dashboard_wallets',
    screen: 'dashboard-inicio',
    title: 'Dica: Sincronize o M-Pesa e e-Mola por SMS',
    description:
      'Use o botão "Sincronizar SMS" em Carteiras Móveis para colar SMS de confirmação. O FinTrack lê o valor, cria a transação e atualiza o saldo real da sua carteira.',
    manualSection: 'carteiras',
  },
  transacoes: {
    id: 'tip_transactions_filters',
    screen: 'transacoes',
    title: 'Dica: Filtre e alterne Pendente/Concluído com 1 clique',
    description:
      'Toque no estado de qualquer lançamento para alternar entre Concluído e Pendente, ou use os filtros por conta (M-Pesa, e-Mola, Banco) e categoria.',
    manualSection: 'transacoes',
  },
  orcamentos: {
    id: 'tip_budgets_limits',
    screen: 'orcamentos',
    title: 'Dica: Defina tetos por categoria e metas de poupança',
    description:
      'Sempre que registar uma despesa na categoria correspondente, a barra de progresso do orçamento atualiza em tempo real e envia alerta se atingir 80% ou 100%.',
    manualSection: 'orcamentos',
  },
  relatorios: {
    id: 'tip_reports_export',
    screen: 'relatorios',
    title: 'Dica: Exporte relatórios profissionais em PDF ou CSV',
    description:
      'Escolha o período (Mês, Trimestre, Ano ou Personalizado) e gere um extrato PDF com carimbo profissional ou CSV compatível com Excel.',
    manualSection: 'relatorios',
  },
  perfil: {
    id: 'tip_profile_support',
    screen: 'perfil',
    title: 'Dica: Suporte direto, plano ativo e alertas personalizados',
    description:
      'Aqui pode ajustar o limite de alerta de saldo baixo, gerir o seu plano FinPro ou abrir um chamado de suporte diretamente com a equipa.',
    manualSection: 'suporte',
  },
};

export function readDismissedTips(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DISMISSED_TIPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function resetAllTips(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(DISMISSED_TIPS_KEY);
  } catch {
    // Ignore storage errors
  }
}

interface ContextualTipCardProps {
  screen: AppScreen;
  dismissedTipIds: string[];
  onDismissTip: (tipId: string) => void;
  onOpenManualSection: (sectionId: string) => void;
}

export function ContextualTipCard({
  screen,
  dismissedTipIds,
  onDismissTip,
  onOpenManualSection,
}: ContextualTipCardProps) {
  const [visible, setVisible] = useState(true);
  const tip = SCREEN_TIPS[screen];

  useEffect(() => {
    setVisible(true);
  }, [screen]);

  if (!tip || !visible || dismissedTipIds.includes(tip.id)) {
    return null;
  }

  return (
    <div className="w-full mb-3 rounded-[10px] bg-surface-container-lowest border border-primary/20 p-3 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 animate-fade-in">
      <div className="flex items-start gap-2.5 min-w-0">
        <div className="w-7 h-7 rounded-[8px] bg-primary-fixed text-primary flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
          <AppIcon name="lightbulb" className="text-[16px]" />
        </div>
        <div className="min-w-0">
          <h4 className="text-[12.5px] font-bold text-on-surface leading-snug">{tip.title}</h4>
          <p className="text-[11.5px] text-on-surface-variant leading-relaxed mt-0.5">
            {tip.description}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
        <button
          className="h-8 px-2.5 rounded-[8px] bg-primary-fixed/60 hover:bg-primary-fixed text-primary text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
          onClick={() => onOpenManualSection(tip.manualSection)}
          type="button"
        >
          Ver no Manual
        </button>
        <button
          className="h-8 px-2.5 rounded-[8px] bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
          onClick={() => {
            setVisible(false);
            onDismissTip(tip.id);
          }}
          type="button"
        >
          Entendi
        </button>
      </div>
    </div>
  );
}
