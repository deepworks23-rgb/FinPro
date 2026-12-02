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
    title: 'Dica: Sincronize M-Pesa e e-Mola por SMS',
    description:
      'Use "Sincronizar SMS" em Carteiras MÃƒÂ³veis para colar os SMS de confirmaÃƒÂ§ÃƒÂ£o. O FinTrack cria o lanÃƒÂ§amento e atualiza o saldo real automaticamente.',
    manualSection: 'carteiras',
  },
  transacoes: {
    id: 'tip_transactions_filters',
    screen: 'transacoes',
    title: 'Dica: Filtre por Data, MÃƒÂªs, Ano ou Estado',
    description:
      'Toque no estado de qualquer lanÃƒÂ§amento para alternar entre ConcluÃƒÂ­do e Pendente, ou filtre por dia especÃƒÂ­fico, mÃƒÂªs e ano.',
    manualSection: 'transacoes',
  },
  orcamentos: {
    id: 'tip_budgets_limits',
    screen: 'orcamentos',
    title: 'Dica: Tetos por categoria e metas de poupanÃƒÂ§a',
    description:
      'Cada despesa concluÃƒÂ­da atualiza a barra de orÃƒÂ§amento do perÃƒÂ­odo selecionado e dispara alertas ao atingir 80% ou 100%.',
    manualSection: 'orcamentos',
  },
  relatorios: {
    id: 'tip_reports_export',
    screen: 'relatorios',
    title: 'Dica: Exporte relatÃƒÂ³rios profissionais em PDF ou CSV',
    description:
      'Selecione Data, MÃƒÂªs e Ano ou um perÃƒÂ­odo personalizado e gere um extrato PDF ou CSV pronto para Excel.',
    manualSection: 'relatorios',
  },
  perfil: {
    id: 'tip_profile_support',
    screen: 'perfil',
    title: 'Dica: Suporte direto e alertas personalizados',
    description:
      'Configure o limite de alerta de saldo baixo, gira o seu plano FinPro ou abra um chamado direto para a nossa equipa.',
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
    <aside
      aria-label="Dica rÃƒÂ¡pida"
      className="fixed bottom-22 right-3 sm:right-6 md:bottom-6 z-40 w-[calc(100vw-24px)] max-w-[350px] rounded-[10px] bg-surface-container-lowest/95 backdrop-blur-md border border-primary/25 p-3.5 shadow-2xl animate-fade-in"
      role="dialog"
    >
      <div className="flex items-start gap-2.5">
        <div className="w-8 h-8 rounded-[10px] bg-primary-fixed text-primary flex items-center justify-center shrink-0">
          <AppIcon name="lightbulb" className="text-[18px]" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h4 className="text-[12.5px] font-bold text-on-surface leading-snug">{tip.title}</h4>
            <button
              aria-label="Fechar dica"
              className="w-6 h-6 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer shrink-0"
              onClick={() => {
                setVisible(false);
                onDismissTip(tip.id);
              }}
              type="button"
            >
              <AppIcon name="close" className="text-[14px]" />
            </button>
          </div>
          <p className="text-[11.5px] text-on-surface-variant leading-relaxed mt-1">
            {tip.description}
          </p>
          <div className="flex items-center justify-end gap-2 mt-3">
            <button
              className="h-8 px-2.5 rounded-[10px] bg-primary-fixed/70 hover:bg-primary-fixed text-primary text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
              onClick={() => onOpenManualSection(tip.manualSection)}
              type="button"
            >
              Ver no Manual
            </button>
            <button
              className="h-8 px-3 rounded-[10px] bg-primary text-on-primary hover:bg-primary-container text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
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
      </div>
    </aside>
  );
}
