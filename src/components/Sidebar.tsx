import { AppIcon } from './AppIcon';
import { motion } from 'motion/react';
import type {
  AppScreen,
  CurrencyCode,
  SubscriptionPlan,
  UserProfile,
} from '../types/finance';
import { getUserInitials } from '../utils/finance';

interface SidebarProps {
  activeScreen: AppScreen;
  currency: CurrencyCode;
  user: UserProfile;
  subscriptionPlan?: SubscriptionPlan;
  onOpenPricing?: () => void;
  unreadNotificationsCount?: number;
  hasCriticalAlert?: boolean;
  onNavigate: (screen: AppScreen) => void;
  onOpenNewTransaction: () => void;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onInstallApp?: () => void;
  onOpenNotifications: () => void;
  onLogout: () => void;
}

export function Sidebar({
  activeScreen,
  currency,
  user,
  subscriptionPlan = 'free',
  onOpenPricing,
  unreadNotificationsCount = 0,
  hasCriticalAlert = false,
  onNavigate,
  onOpenNewTransaction,
  onChangeCurrency,
  onInstallApp,
  onOpenNotifications,
  onLogout,
}: SidebarProps) {
  const navItems: Array<{
    screen: AppScreen;
    label: string;
    icon: string;
    isNew?: boolean;
  }> = [
    { screen: 'dashboard-inicio', label: 'Painel Geral', icon: 'dashboard' },
    { screen: 'transacoes', label: 'Extrato & Transações', icon: 'receipt_long' },
    { screen: 'orcamentos', label: 'Metas & Orçamentos', icon: 'pie_chart' },
    { screen: 'notas', label: 'Notas & Listas', icon: 'sticky_note', isNew: true },
    { screen: 'relatorios', label: 'Relatórios & Análise', icon: 'analytics' },
    { screen: 'perfil', label: 'Meu Perfil & Conta', icon: 'person' },
  ];

  if (user.isAdmin || user.isDemo) {
    navItems.push({
      screen: 'admin',
      label: 'Painel Admin SaaS',
      icon: 'admin_panel_settings',
    });
  }

  const initials = getUserInitials(user.name);

  return (
    <aside
      aria-label="Menu principal Desktop"
      className="hidden md:flex flex-col w-64 lg:w-72 bg-surface-container-lowest border-r border-surface-container/80 h-screen sticky top-0 shrink-0 select-none z-30 shadow-xs"
    >
      {/* 1. Brand Logo */}
      <div className="h-16 px-5 flex items-center border-b border-surface-container/60 shrink-0">
        <img
          alt="FinTrack — Gestão Financeira"
          className="h-9 w-auto object-contain"
          src="/logo-full.png"
        />
      </div>

      {/* 2. Primary CTA: Nova Transação */}
      <div className="p-4 pb-2 shrink-0">
        <button
          className="w-full h-11 rounded-[10px] bg-primary hover:bg-primary-container text-on-primary text-[13.5px] font-semibold flex items-center justify-center gap-2 shadow-md shadow-primary/20 hover:shadow-lg transition-[transform,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] cursor-pointer"
          onClick={onOpenNewTransaction}
          type="button"
        >
          <AppIcon name="add" className="text-[20px]" />
          <span>Nova Transação</span>
        </button>
      </div>

      {/* 3. Navigation Links */}
      <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto no-scrollbar">
        {navItems.map((item) => {
          const isActive = activeScreen === item.screen;
          return (
            <button
              key={item.screen}
              aria-current={isActive ? 'page' : undefined}
              className={`relative w-full h-11 px-3.5 rounded-[10px] flex items-center gap-3 text-[13.5px] font-medium transition-colors duration-150 active:scale-[0.98] text-left cursor-pointer ${
                isActive
                  ? 'text-primary font-bold'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container/70'
              }`}
              onClick={() => onNavigate(item.screen)}
              type="button"
            >
              {isActive && (
                <motion.span
                  layoutId="desktop-sidebar-active"
                  transition={{ type: 'spring', stiffness: 420, damping: 34, mass: 0.85 }}
                  className="absolute inset-0 rounded-[10px] bg-primary-fixed shadow-xs"
                />
              )}
              <span className="relative z-10 flex items-center gap-3 flex-1 min-w-0">
                <AppIcon
                  name={item.icon}
                  className="text-[20px] shrink-0"
                  filled={isActive}
                />
                <span className="truncate flex-1">{item.label}</span>
                {item.isNew && (
                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[9px] font-extrabold uppercase tracking-wider shrink-0">
                    Novo
                  </span>
                )}
                {item.screen === 'dashboard-inicio' && unreadNotificationsCount > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-tertiary-container text-on-tertiary text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadNotificationsCount}
                  </span>
                )}
              </span>
            </button>
          );
        })}

        <button
          className="w-full h-11 px-3.5 rounded-[10px] flex items-center gap-3 text-[13.5px] font-medium transition-[transform,background-color,color] duration-150 active:scale-[0.98] text-left cursor-pointer text-on-surface-variant hover:text-on-surface hover:bg-surface-container/70"
          onClick={() => onNavigate('manual')}
          type="button"
        >
          <AppIcon name="menu_book" className="text-[20px] shrink-0 text-primary" />
          <span className="truncate flex-1">Manual de Uso</span>
        </button>
      </nav>

      {/* 4. Bottom Controls: Currency, Notifications & User */}
      <div className="p-4 border-t border-surface-container/70 flex flex-col gap-3 shrink-0 bg-surface-container-low/30">
        {/* Currency Switcher & Notifications Row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 bg-surface-container-lowest px-2.5 py-1.5 rounded-[10px] border border-surface-container/80 text-[12px]">
            <span className="text-[11px] font-semibold text-on-surface-variant">Moeda:</span>
            <button
              className={`px-2 py-0.5 rounded-[10px] font-bold text-[11px] transition-colors cursor-pointer ${
                currency === 'MZN'
                  ? 'bg-primary text-on-primary shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
              onClick={() => onChangeCurrency('MZN')}
              type="button"
            >
              MZN
            </button>
            <button
              className={`px-2 py-0.5 rounded-[10px] font-bold text-[11px] transition-colors cursor-pointer ${
                currency === 'USD'
                  ? 'bg-primary text-on-primary shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
              onClick={() => onChangeCurrency('USD')}
              type="button"
            >
              USD
            </button>
          </div>

          <button
            aria-label="Abrir Notificações"
            className={`relative w-9 h-9 rounded-[10px] flex items-center justify-center transition-colors cursor-pointer border border-surface-container/80 ${
              hasCriticalAlert
                ? 'bg-error-container text-tertiary'
                : 'bg-surface-container-lowest text-on-surface-variant hover:text-on-surface hover:bg-surface-container'
            }`}
            onClick={onOpenNotifications}
            type="button"
          >
            <AppIcon name={hasCriticalAlert ? 'notifications_active' : 'notifications'} className="text-[18px]" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-tertiary-container text-on-tertiary text-[9.5px] font-bold flex items-center justify-center tabular-nums">
                {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
              </span>
            )}
          </button>
        </div>

        {/* SaaS Subscription Plan Indicator or Admin Role */}
        {user.isAdmin ? (
          <div className="p-2.5 rounded-[10px] bg-primary-fixed/30 border border-primary/20 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider block">
                Privilégio
              </span>
              <span className="text-[12px] font-black text-primary flex items-center gap-1 uppercase tracking-wide">
                <AppIcon name="verified_user" className="text-[14px]" />
                <span>Admin Master</span>
              </span>
            </div>
            <button
              className="px-2.5 py-1 rounded-[10px] bg-primary text-on-primary text-[11px] font-bold cursor-pointer transition-all whitespace-nowrap shadow-xs hover:bg-primary-container"
              onClick={() => onNavigate('admin')}
              type="button"
            >
              Painel Admin
            </button>
          </div>
        ) : (
          <div className="p-2.5 rounded-[10px] bg-surface-container-low border border-primary/15 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider block">
                Plano FinPro
              </span>
              <span className="text-[12px] font-extrabold text-primary flex items-center gap-1">
                {subscriptionPlan === 'business'
                  ? 'Empresas'
                  : subscriptionPlan === 'pro'
                    ? 'Pessoal PRO'
                    : 'Gratuito'}
              </span>
            </div>
            <button
              className="px-2.5 py-1 rounded-[10px] bg-primary-fixed hover:bg-primary-fixed-dim text-primary text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap"
              onClick={onOpenPricing}
              type="button"
            >
              {subscriptionPlan === 'free' ? 'Upgrade' : 'Planos'}
            </button>
          </div>
        )}

        {onInstallApp && (
          <button
            className="w-full py-2 px-3 rounded-[10px] bg-surface-container-lowest hover:bg-surface-container text-on-surface border border-surface-container/80 text-[12px] font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            onClick={onInstallApp}
            type="button"
          >
            <AppIcon name="download" className="text-[16px] text-primary" />
            <span>Instalar App</span>
          </button>
        )}

        {/* User Profile Card & Logout */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-surface-container/60">
          <button
            className="flex items-center gap-2.5 min-w-0 flex-1 text-left hover:opacity-85 transition-opacity cursor-pointer group"
            onClick={() => onNavigate('perfil')}
            type="button"
          >
            <div className="w-9 h-9 rounded-full bg-primary-fixed text-primary font-bold text-[12px] flex items-center justify-center overflow-hidden shrink-0 ring-1 ring-primary/20 group-hover:ring-primary/40">
              {user.avatarDataUrl ? (
                <img
                  alt="Avatar"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                  src={user.avatarDataUrl}
                />
              ) : (
                <span>{initials}</span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <span className="text-[13px] font-bold text-on-surface truncate block leading-tight">
                {user.name}
              </span>
              <span className="text-[11px] text-on-surface-variant truncate block leading-tight">
                {user.email || user.phone}
              </span>
            </div>
          </button>

          <button
            aria-label="Terminar Sessão"
            className="w-8 h-8 rounded-[10px] text-on-surface-variant hover:text-tertiary hover:bg-error-container/40 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            onClick={onLogout}
            title="Sair da conta"
            type="button"
          >
            <AppIcon name="logout" className="text-[18px]" />
          </button>
        </div>
      </div>
    </aside>
  );
}
