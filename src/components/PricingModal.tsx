import { AppIcon } from './AppIcon';
import { useEffect, useRef, useState } from 'react';
import type {
  CurrencyCode,
  PlatformSettings,
  SubscriptionPlan,
  UserSubscription,
} from '../types/finance';
import { subscriptionApi } from '../services/api';
import { computeTrialDaysRemaining } from '../utils/finance';

const ESCALEPAY_CHECKOUT_URLS = {
  monthly: import.meta.env?.VITE_ESCALEPAY_MONTHLY_URL || 'https://checkout.escalepay.com/1678466',
  yearly: import.meta.env?.VITE_ESCALEPAY_YEARLY_URL || 'https://checkout.escalepay.com/2239201',
} as const;

interface PricingModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentSubscription?: UserSubscription | null;
  authToken?: string | null;
  currency: CurrencyCode;
  initialBillingCycle?: 'monthly' | 'yearly';
  platformSettings?: PlatformSettings | null;
  onSubscriptionUpdated?: (updated: UserSubscription) => void;
  onNotify?: (msg: string) => void;
  hasUsedTrial?: boolean;
}

export function PricingModal({
  isOpen,
  onClose,
  currentSubscription,
  authToken,
  currency: _currency,
  initialBillingCycle = 'monthly',
  platformSettings,
  onSubscriptionUpdated,
  onNotify,
  hasUsedTrial,
}: PricingModalProps) {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCanceling, setIsCanceling] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [awaitingEscalePay, setAwaitingEscalePay] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeCheckoutUrl, setActiveCheckoutUrl] = useState<string | null>(null);
  const renewalBaselineExpiryRef = useRef<string | null>(null);
  const wasRenewalRef = useRef(false);

  // Sync initial billing cycle when opened and reset transient state when closed
  useEffect(() => {
    if (isOpen) {
      setBillingCycle(initialBillingCycle);
    } else {
      setConfirmCancel(false);
      setErrorMsg(null);
      setAwaitingEscalePay(false);
      setActiveCheckoutUrl(null);
      renewalBaselineExpiryRef.current = null;
      wasRenewalRef.current = false;
    }
  }, [isOpen, initialBillingCycle]);

  // Poll subscription status while waiting for EscalePay webhook confirmation
  useEffect(() => {
    if (!isOpen || !authToken || !awaitingEscalePay) return;
    let cancelled = false;

    const checkStatus = async () => {
      try {
        const res = await subscriptionApi.getSubscription(authToken);
        if (cancelled) return;
        const sub = res.subscription;
        if (sub.plan === 'pro' && sub.status === 'active') {
          const isRenewalDone =
            wasRenewalRef.current &&
            sub.expiresAt &&
            sub.expiresAt !== renewalBaselineExpiryRef.current;
          const isActivationDone = !wasRenewalRef.current;

          if (isActivationDone || isRenewalDone) {
            setAwaitingEscalePay(false);
            setActiveCheckoutUrl(null);
            onSubscriptionUpdated?.(sub);
            onNotify?.(
              wasRenewalRef.current
                ? 'Pagamento confirmado! O seu plano FinPro Pessoal foi renovado automaticamente.'
                : 'Pagamento confirmado! O seu plano FinPro Pessoal foi ativado automaticamente.'
            );
            onClose();
          }
        }
      } catch {
        // Ignore transient network errors while polling
      }
    };

    const timer = window.setInterval(checkStatus, 4000);
    window.addEventListener('focus', checkStatus);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', checkStatus);
    };
  }, [isOpen, authToken, awaitingEscalePay, onSubscriptionUpdated, onNotify, onClose]);

  if (!isOpen) return null;

  const serverNowMs = currentSubscription?.serverNow
    ? new Date(currentSubscription.serverNow).getTime()
    : Date.now();
  const isTrialExpired =
    Boolean(hasUsedTrial) ||
    currentSubscription?.status === 'past_due' ||
    currentSubscription?.status === 'canceled' ||
    Boolean(currentSubscription?.isTrialExpired) ||
    (currentSubscription?.plan === 'free' &&
      Boolean(currentSubscription.expiresAt) &&
      new Date(currentSubscription.expiresAt!).getTime() <= serverNowMs);
  const isPendingApproval = currentSubscription?.status === 'pending_approval';
  const pendingPlan = isPendingApproval
    ? (currentSubscription?.pendingPlan ?? (currentSubscription?.plan !== 'free' ? currentSubscription?.plan : null))
    : null;
  const isProActive =
    !isTrialExpired && currentSubscription?.status === 'active' && currentSubscription?.plan === 'pro';
  const isBusinessActive =
    !isTrialExpired && currentSubscription?.status === 'active' && currentSubscription?.plan === 'business';
  const isProPending = isPendingApproval && pendingPlan === 'pro';
  const currentPlan: SubscriptionPlan = isBusinessActive ? 'business' : isProActive ? 'pro' : 'free';
  const daysRemaining = computeTrialDaysRemaining(currentSubscription?.expiresAt, serverNowMs);

  const isPromoActive = Boolean(platformSettings?.promoActive);
  const monthlyPrice = isPromoActive ? Number(platformSettings?.promoMonthlyPrice || 149) : 199;
  const yearlyPrice = isPromoActive ? Number(platformSettings?.promoYearlyPrice || 1599) : 2149;
  const yearlyMonthlyEquiv = Math.round(yearlyPrice / 12);
  const resolvedCheckoutUrls = {
    monthly:
      isPromoActive && platformSettings?.promoMonthlyUrl
        ? platformSettings.promoMonthlyUrl
        : ESCALEPAY_CHECKOUT_URLS.monthly,
    yearly:
      isPromoActive && platformSettings?.promoYearlyUrl
        ? platformSettings.promoYearlyUrl
        : ESCALEPAY_CHECKOUT_URLS.yearly,
  };

  const handleActivateOrRenew = async () => {
    if (!authToken) {
      setErrorMsg('Inicie sessão ou crie uma conta para ativar o plano.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    setConfirmCancel(false);

    const checkoutUrl = resolvedCheckoutUrls[billingCycle];
    wasRenewalRef.current = isProActive;
    renewalBaselineExpiryRef.current = currentSubscription?.expiresAt ?? null;

    try {
      const res = await subscriptionApi.upgradeSubscription(authToken, {
        plan: 'pro',
        paymentMethod: 'escalepay',
        phone: (currentSubscription?.paymentPhone ?? '').trim(),
        billingCycle,
      });

      onSubscriptionUpdated?.(res.subscription);
      setActiveCheckoutUrl(checkoutUrl);
      setAwaitingEscalePay(true);
      window.open(checkoutUrl, '_blank', 'noopener,noreferrer');
      onNotify?.(
        isProActive
          ? 'Checkout EscalePay aberto para renovação! A aguardar confirmação automática...'
          : 'Checkout EscalePay aberto! Conclua o pagamento para ativar o plano automaticamente.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao iniciar pagamento na EscalePay.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelPlan = async () => {
    if (!authToken) {
      setErrorMsg('Sessão expirada. Inicie sessão novamente.');
      return;
    }

    setIsCanceling(true);
    setErrorMsg(null);

    try {
      const res = await subscriptionApi.cancelSubscription(authToken);
      setConfirmCancel(false);
      setAwaitingEscalePay(false);
      setActiveCheckoutUrl(null);
      onSubscriptionUpdated?.(res.subscription);
      onNotify?.(res.message);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao cancelar o plano.');
    } finally {
      setIsCanceling(false);
    }
  };

  const cycleActionPrice =
    billingCycle === 'monthly'
      ? `${monthlyPrice.toLocaleString('pt-MZ')} MT`
      : `${yearlyPrice.toLocaleString('pt-MZ')} MT`;

  return (
    <div
      aria-labelledby="pricing-modal-title"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-sm overflow-y-auto animate-fade-in"
      role="dialog"
    >
      <div className="w-full max-w-4xl bg-surface-container-lowest rounded-[10px] p-5 sm:p-7 shadow-2xl flex flex-col max-h-[92vh] overflow-y-auto animate-modal-enter">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-surface-container pb-4">
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary-fixed text-primary text-[11px] font-bold uppercase tracking-wider mb-1.5">
              <AppIcon name="verified" className="text-[13px]" /> FinTrack SaaS Plans
            </div>
            <h2
              className="text-[20px] sm:text-[24px] font-bold text-on-surface tracking-tight"
              id="pricing-modal-title"
            >
              Escolha o Plano Ideal para o Seu Bolso
            </h2>
            <p className="text-[12.5px] text-on-surface-variant mt-0.5">
              Pagamento automático via EscalePay (M-Pesa) no ciclo mensal ou anual. Ative, renove ou cancele diretamente no cartão.
            </p>
          </div>
          <button
            aria-label="Fechar"
            className="w-9 h-9 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer shrink-0 transition-colors"
            onClick={onClose}
            type="button"
          >
            <AppIcon name="close" className="text-[20px]" />
          </button>
        </div>

        {/* Billing Cycle Toggle */}
        <div className="flex items-center justify-center gap-3 py-4">
          <button
            className={`text-[12.5px] font-semibold cursor-pointer px-2 py-1 rounded-[10px] transition-colors ${
              billingCycle === 'monthly' ? 'text-primary font-bold' : 'text-on-surface-variant'
            }`}
            onClick={() => setBillingCycle('monthly')}
            type="button"
          >
            Mensal ({monthlyPrice.toLocaleString('pt-MZ')} MT)
          </button>
          <button
            aria-label="Alternar ciclo de faturação entre mensal e anual"
            className={`w-12 h-6 rounded-full p-0.5 transition-colors cursor-pointer flex items-center ${
              billingCycle === 'yearly' ? 'bg-primary justify-end' : 'bg-surface-container-high justify-start'
            }`}
            onClick={() => setBillingCycle((c) => (c === 'monthly' ? 'yearly' : 'monthly'))}
            type="button"
          >
            <div className="w-5 h-5 rounded-full bg-white shadow-sm" />
          </button>
          <button
            className={`text-[12.5px] font-semibold cursor-pointer flex items-center gap-1.5 px-2 py-1 rounded-[10px] transition-colors ${
              billingCycle === 'yearly' ? 'text-primary font-bold' : 'text-on-surface-variant'
            }`}
            onClick={() => setBillingCycle('yearly')}
            type="button"
          >
            <span>Anual ({yearlyPrice.toLocaleString('pt-MZ')} MT)</span>
            <span className="px-2 py-0.5 rounded-full bg-secondary-container text-secondary text-[10px] font-bold">
              {isPromoActive ? platformSettings?.promoBadge || 'Promoção' : 'Poupe 10%'}
            </span>
          </button>
        </div>

        {/* Plans Grid (2 Plans) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl mx-auto w-full pb-2">
          {/* Plano 1: Grátis */}
          <div
            className={`p-4 rounded-[10px] border transition-all flex flex-col justify-between ${
              currentPlan === 'free' && !isTrialExpired
                ? 'border-secondary bg-secondary/5'
                : 'border-surface-container bg-surface-container-low/50'
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[14px] font-bold text-on-surface">Teste Grátis</span>
                {currentPlan === 'free' && !isTrialExpired ? (
                  <span className="px-2 py-0.5 rounded-full bg-secondary-container text-secondary text-[10px] font-bold">
                    Seu Plano Atual
                  </span>
                ) : isTrialExpired ? (
                  <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-bold">
                    Expirado
                  </span>
                ) : null}
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-[26px] font-extrabold text-on-surface">0</span>
                <span className="text-[12px] font-bold text-on-surface-variant">MT / 7 dias</span>
              </div>
              <p className="text-[11.5px] text-on-surface-variant">
                Para experimentar o FinTrack por 7 dias (uso único por utilizador).
              </p>
              <ul className="space-y-2 text-[12px] text-on-surface-variant pt-2 border-t border-surface-container/60">
                <li className="flex items-center gap-2">
                  <AppIcon name="check" className="text-secondary text-[16px] shrink-0" />
                  <span>Até 25 lançamentos no período de teste</span>
                </li>
                <li className="flex items-center gap-2">
                  <AppIcon name="check" className="text-secondary text-[16px] shrink-0" />
                  <span>3 categorias de orçamento</span>
                </li>
                <li className="flex items-center gap-2">
                  <AppIcon name="check" className="text-secondary text-[16px] shrink-0" />
                  <span>2 metas financeiras</span>
                </li>
                <li className="flex items-center gap-2 text-on-surface-variant/80">
                  <AppIcon name="info" className="text-[16px] shrink-0 text-primary" />
                  <span>Uso único de 7 dias por utilizador</span>
                </li>
              </ul>
            </div>

            <div className="pt-4">
              <button
                className={`w-full h-10 rounded-[10px] text-[12.5px] font-semibold transition-all ${
                  isTrialExpired
                    ? 'bg-rose-100 text-rose-800 border border-rose-300 cursor-not-allowed opacity-90'
                    : 'bg-surface-container-high text-on-surface cursor-default opacity-80'
                }`}
                disabled
                type="button"
              >
                {isTrialExpired
                  ? 'Período de Teste Esgotado'
                  : currentPlan === 'free'
                    ? daysRemaining === 1
                      ? 'Plano Ativo (Resta 1 dia)'
                      : `Plano Ativo (Restam ${daysRemaining} dias)`
                    : 'Plano Básico'}
              </button>
              {isTrialExpired && (
                <p className="text-[11px] text-rose-600 font-semibold mt-1.5 text-center">
                  O teste gratuito de 7 dias expirou. Ative o FinPro Pessoal ao lado para continuar.
                </p>
              )}
            </div>
          </div>

          {/* Plano 2: FinPro Pessoal (Destaque) */}
          <div
            className={`p-4 rounded-[10px] border-2 transition-all flex flex-col justify-between relative ${
              isProActive
                ? 'border-secondary bg-secondary/5 shadow-md'
                : isProPending
                  ? 'border-amber-400 bg-amber-50/40'
                  : 'border-primary/70 bg-surface-container-lowest shadow-md'
            }`}
          >
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-primary text-on-primary text-[10.5px] font-bold uppercase tracking-wider shadow-xs flex items-center gap-1">
              <AppIcon name="stars" className="text-[12px]" />
              <span>Mais Popular</span>
            </div>

            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[14px] font-bold text-primary">FinPro Pessoal</span>
                {isProActive ? (
                  <span className="px-2 py-0.5 rounded-full bg-secondary-container text-secondary text-[10px] font-bold">
                    Seu Plano Ativo
                  </span>
                ) : isProPending ? (
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold">
                    Aguardando Pagamento
                  </span>
                ) : null}
              </div>
              <div className="flex items-baseline gap-1.5 flex-wrap">
                {isPromoActive && (
                  <span className="text-[14px] font-bold text-on-surface-variant line-through">
                    {billingCycle === 'monthly' ? '199' : '2.149'} MT
                  </span>
                )}
                <span className="text-[26px] font-extrabold text-on-surface">
                  {billingCycle === 'monthly' ? monthlyPrice : yearlyMonthlyEquiv}
                </span>
                <span className="text-[12px] font-bold text-on-surface-variant">MT / mês</span>
                {billingCycle === 'yearly' && (
                  <span className="text-[10px] text-secondary font-bold block">
                    ({yearlyPrice.toLocaleString('pt-MZ')} MT / ano)
                  </span>
                )}
              </div>
              {isPromoActive && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[10px] bg-rose-100 text-rose-800 border border-rose-200 text-[10.5px] font-bold">
                  <AppIcon name="bolt" className="text-[12px]" />
                  <span>{platformSettings?.promoBadge || 'Black Friday'} · {platformSettings?.promoTitle || 'Oferta Especial'}</span>
                </div>
              )}
              <p className="text-[11.5px] text-on-surface-variant">
                Liberdade total para organizar todas as suas finanças pessoais e poupança.
              </p>
              <ul className="space-y-2 text-[12px] text-on-surface pt-2 border-t border-surface-container/60">
                <li className="flex items-center gap-2">
                  <AppIcon name="check" className="text-secondary text-[16px] shrink-0" />
                  <span className="font-semibold">Lançamentos ilimitados</span>
                </li>
                <li className="flex items-center gap-2">
                  <AppIcon name="check" className="text-secondary text-[16px] shrink-0" />
                  <span>Orçamentos e Metas ilimitados</span>
                </li>
                <li className="flex items-center gap-2">
                  <AppIcon name="check" className="text-secondary text-[16px] shrink-0" />
                  <span>Multimoeda em tempo real (MZN & USD)</span>
                </li>
                <li className="flex items-center gap-2">
                  <AppIcon name="check" className="text-secondary text-[16px] shrink-0" />
                  <span>Relatórios PDF/CSV com carimbo profissional</span>
                </li>
                <li className="flex items-center gap-2">
                  <AppIcon name="check" className="text-secondary text-[16px] shrink-0" />
                  <span>Backups na nuvem e restauro (.json)</span>
                </li>
                <li className="flex items-center gap-2">
                  <AppIcon name="check" className="text-secondary text-[16px] shrink-0" />
                  <span>Acesso Web e App instalável no Android</span>
                </li>
                <li className="flex items-center gap-2">
                  <AppIcon name="check" className="text-secondary text-[16px] shrink-0" />
                  <span>Suporte prioritário via WhatsApp</span>
                </li>
              </ul>
            </div>

            <div className="pt-4 space-y-2">
              {errorMsg && (
                <div className="p-2.5 rounded-[10px] bg-error-container text-on-error-container text-[11.5px] font-semibold break-words">
                  {errorMsg}
                </div>
              )}

              {awaitingEscalePay && activeCheckoutUrl && (
                <div className="p-2.5 rounded-[10px] bg-primary-fixed/40 border border-primary/25 text-[11.5px] text-on-surface space-y-1.5">
                  <div className="flex items-center gap-1.5 font-bold text-primary">
                    <div className="w-3.5 h-3.5 rounded-full border-2 border-primary/30 border-t-primary animate-spin shrink-0" />
                    <span>A aguardar confirmação da EscalePay...</span>
                  </div>
                  <p className="text-on-surface-variant leading-snug">
                    Se a janela não abriu automaticamente,{' '}
                    <a
                      className="text-primary font-bold underline"
                      href={activeCheckoutUrl}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      clique aqui para abrir o checkout ({cycleActionPrice})
                    </a>
                    .
                  </p>
                </div>
              )}

              {isProActive ? (
                <div className="space-y-2">
                  <button
                    className="w-full h-10 rounded-[10px] bg-primary hover:bg-primary-container text-on-primary text-[12.5px] font-bold transition-all shadow-sm cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-60"
                    disabled={isSubmitting || isCanceling}
                    onClick={handleActivateOrRenew}
                    type="button"
                  >
                    {isSubmitting ? (
                      <div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    ) : (
                      <>
                        <AppIcon name="bolt" className="text-[16px]" />
                        <span>
                          Renovar {billingCycle === 'monthly' ? 'Mensal' : 'Anual'} ({cycleActionPrice})
                        </span>
                      </>
                    )}
                  </button>

                  {confirmCancel ? (
                    <div className="p-2.5 rounded-[10px] bg-rose-50 border border-rose-200 space-y-2">
                      <p className="text-[11px] font-semibold text-rose-800 text-center">
                        Tem a certeza que deseja cancelar o plano Pro?
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          className="flex-1 h-9 rounded-[10px] bg-rose-600 hover:bg-rose-700 text-white text-[11.5px] font-bold cursor-pointer disabled:opacity-60"
                          disabled={isCanceling}
                          onClick={handleCancelPlan}
                          type="button"
                        >
                          {isCanceling ? 'A cancelar...' : 'Confirmar Cancelamento'}
                        </button>
                        <button
                          className="h-9 px-3 rounded-[10px] bg-surface-container text-on-surface text-[11.5px] font-semibold hover:bg-surface-container-high cursor-pointer"
                          disabled={isCanceling}
                          onClick={() => setConfirmCancel(false)}
                          type="button"
                        >
                          Voltar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      className="w-full h-9 rounded-[10px] bg-surface-container hover:bg-rose-50 hover:text-rose-700 border border-surface-container hover:border-rose-200 text-on-surface-variant text-[12px] font-semibold transition-colors cursor-pointer"
                      disabled={isSubmitting || isCanceling}
                      onClick={() => setConfirmCancel(true)}
                      type="button"
                    >
                      Cancelar Plano
                    </button>
                  )}
                </div>
              ) : (
                <button
                  className="w-full h-11 rounded-[10px] bg-primary hover:bg-primary-container text-on-primary text-[13px] font-bold transition-all shadow-md active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
                  disabled={isSubmitting}
                  onClick={handleActivateOrRenew}
                  type="button"
                >
                  {isSubmitting ? (
                    <div className="w-5 h-5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  ) : (
                    <>
                      <AppIcon name="bolt" className="text-[17px]" />
                      <span>
                        {isProPending
                          ? `Pagar Agora (${billingCycle === 'monthly' ? 'Mensal' : 'Anual'} — ${cycleActionPrice})`
                          : `Ativar Plano Pro (${billingCycle === 'monthly' ? 'Mensal' : 'Anual'} — ${cycleActionPrice})`}
                      </span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Aviso discreto Plano Business em breve */}
        <div className="max-w-3xl mx-auto mt-3 p-3.5 rounded-[10px] bg-surface-container-low/80 border border-surface-container text-center">
          <div className="inline-flex items-center gap-2 mb-1">
            <span className="text-[12.5px] font-bold text-on-surface">Plano Business</span>
            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold uppercase tracking-wider">
              Em breve
            </span>
          </div>
          <p className="text-[11.5px] text-on-surface-variant max-w-lg mx-auto">
            Edição dedicada a empresas em preparação — será lançada assim que o FinPro atingir 100 utilizadores ativos recorrentes.
          </p>
        </div>
      </div>
    </div>
  );
}
