import { AppIcon } from './AppIcon';
import { useState } from 'react';
import type { UserSubscription } from '../types/finance';
import { computeTrialDaysRemaining } from '../utils/finance';

const TRIAL_BANNER_DISMISSED_KEY = 'fintrack_trial_banner_dismissed';

interface TrialCountdownBannerProps {
  subscription: UserSubscription | null;
  isAdmin?: boolean;
  onOpenPricing: () => void;
}

export function TrialCountdownBanner({
  subscription,
  isAdmin = false,
  onOpenPricing,
}: TrialCountdownBannerProps) {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && window.sessionStorage.getItem(TRIAL_BANNER_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });

  if (isAdmin || !subscription) {
    return null;
  }

  // Active paid plan - no trial banner needed
  if (subscription.plan !== 'free' && subscription.status === 'active') {
    return null;
  }

  // 1. Pending Approval Banner
  if (subscription.status === 'pending_approval') {
    return (
      <div className="w-full mb-3 rounded-[10px] bg-amber-50 border border-amber-300 p-3 sm:p-3.5 shadow-xs flex items-center justify-between gap-3 text-amber-950 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-[10px] bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
            <AppIcon name="pending_actions" className="text-[18px]" />
          </div>
          <div className="min-w-0 text-[12.5px] sm:text-[13px]">
            <span className="font-bold block sm:inline">Aprovação em Análise: </span>
            <span className="text-amber-900">
              O seu pedido de ativação ({subscription.paymentMethod.toUpperCase()} Ref:{' '}
              <strong className="font-mono text-amber-950">{subscription.paymentReference}</strong>) está a aguardar validação do administrador.
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenPricing}
          className="px-3 py-1.5 rounded-[10px] bg-amber-200 hover:bg-amber-300 text-amber-950 text-[11.5px] font-bold shrink-0 transition-colors cursor-pointer shadow-xs"
        >
          Ver Detalhes
        </button>
      </div>
    );
  }

  // Calculate days remaining strictly from server clock when available
  const serverNowMs = subscription.serverNow
    ? new Date(subscription.serverNow).getTime()
    : Date.now();
  const expireTime = subscription.expiresAt ? new Date(subscription.expiresAt).getTime() : 0;
  const isExpired =
    subscription.status === 'past_due' ||
    subscription.status === 'canceled' ||
    Boolean(subscription.isTrialExpired) ||
    (subscription.plan === 'free' && expireTime > 0 && expireTime <= serverNowMs);

  const daysLeft =
    typeof subscription.daysRemaining === 'number'
      ? Math.max(0, subscription.daysRemaining)
      : computeTrialDaysRemaining(subscription.expiresAt, serverNowMs);

  // 2. Expired Trial Banner
  if (isExpired) {
    return (
      <div className="w-full mb-3 rounded-[10px] bg-rose-50 border border-rose-300 p-3.5 sm:p-4 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-rose-950 shrink-0">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-[10px] bg-rose-100 text-rose-700 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
            <AppIcon name="lock" className="text-[20px]" />
          </div>
          <div className="min-w-0 text-[12.5px] sm:text-[13px] leading-snug">
            <div className="flex items-center gap-1.5 font-black uppercase text-[11px] tracking-wider text-rose-700">
              <span className="w-2 h-2 rounded-full bg-rose-600 animate-pulse" />
              Período de Teste de 7 Dias Expirado
            </div>
            <p className="mt-0.5 opacity-90">
              O seu período gratuito terminou e as ações do sistema foram bloqueadas. Ative o <strong>Plano Pro</strong> para continuar utilizando.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenPricing}
          className="w-full sm:w-auto px-4 py-2 rounded-[10px] bg-rose-600 hover:bg-rose-700 text-white text-[12px] font-bold shrink-0 transition-colors cursor-pointer shadow-md flex items-center justify-center gap-1.5"
        >
          <AppIcon name="verified" className="text-[15px]" />
          <span>Ativar Plano Pro Agora</span>
        </button>
      </div>
    );
  }

  // 3. Active 7-day Trial Countdown Banner (dismissible)
  if (dismissed) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(TRIAL_BANNER_DISMISSED_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  return (
    <div className="w-full mb-3 rounded-[10px] bg-primary-fixed/25 border border-primary/20 p-2.5 sm:p-3 shadow-xs flex items-center justify-between gap-2.5 text-on-surface shrink-0">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-7 h-7 rounded-[10px] bg-primary-fixed text-primary flex items-center justify-center shrink-0">
          <AppIcon name="timer" className="text-[16px]" />
        </div>
        <div className="min-w-0 text-[12px] sm:text-[12.5px] leading-tight">
          <span className="font-bold text-primary">Teste Grátis: </span>
          <span className="opacity-90">
            {daysLeft === 1 ? 'Resta 1 dia de teste gratuito.' : `Restam ${daysLeft} dias de teste gratuito.`}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenPricing}
          className="px-2.5 py-1 rounded-[10px] bg-primary text-on-primary hover:bg-primary-container text-[11px] font-bold transition-colors cursor-pointer shadow-xs flex items-center gap-1"
        >
          <span>Fazer Upgrade</span>
        </button>
        <button
          aria-label="Fechar aviso de teste gratuito"
          type="button"
          onClick={handleDismiss}
          className="w-7 h-7 rounded-[10px] bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-colors cursor-pointer"
          title="Fechar aviso"
        >
          <AppIcon name="close" className="text-[15px]" />
        </button>
      </div>
    </div>
  );
}
