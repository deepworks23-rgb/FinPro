import { AppIcon } from './AppIcon';
import { useEffect, useState } from 'react';
import type { AppScreen } from '../types/finance';
import { getUserInitials } from '../utils/finance';

interface BottomNavProps {
  activeScreen: AppScreen;
  userName?: string;
  avatarUrl?: string;
  onNavigate: (screen: AppScreen) => void;
  onOpenNewTransaction: () => void;
}

export function BottomNav({
  activeScreen,
  userName = 'Utilizador',
  avatarUrl = '',
  onNavigate,
  onOpenNewTransaction,
}: BottomNavProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [avatarUrl]);

  if (activeScreen === 'login') return null;

  const initials = getUserInitials(userName);
  const showAvatarImg = Boolean(avatarUrl) && !imgError;

  const renderTab = (target: AppScreen, label: string, icon: string) => {
    const isActive = activeScreen === target;
    return (
      <button
        key={target}
        aria-current={isActive ? 'page' : undefined}
        className={`group relative flex-1 flex flex-col items-center justify-center h-16 transition-all duration-300 ease-out active:scale-90 cursor-pointer ${
          isActive ? 'text-primary font-bold' : 'text-on-surface-variant hover:text-on-surface'
        }`}
        onClick={() => onNavigate(target)}
        type="button"
      >
        <span
          className={`absolute top-0 h-[3px] w-6 rounded-full bg-primary transition-all duration-300 ease-out ${
            isActive ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-0'
          }`}
        />
        <span
          className={`flex items-center justify-center w-10 h-7 rounded-full transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
            isActive
              ? 'bg-primary/12 -translate-y-0.5 scale-105'
              : 'group-hover:bg-surface-container-low'
          }`}
        >
          <AppIcon name={icon} className="text-[22px]" filled={isActive} />
        </span>
        <span
          className={`font-label-sm text-[10px] leading-tight mt-0.5 transition-all duration-300 ${
            isActive ? 'text-primary font-bold translate-y-0' : 'text-on-surface-variant'
          }`}
        >
          {label}
        </span>
      </button>
    );
  };

  const isProfileActive = activeScreen === 'perfil';

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed bottom-0 left-0 right-0 md:hidden w-full z-40 pb-safe bg-surface-container-lowest border-t border-surface-container shadow-[0_-4px_16px_rgba(15,23,42,0.06)]"
    >
      <div className="flex items-center justify-between h-16 w-full max-w-[440px] mx-auto px-1.5 relative">
        {renderTab('dashboard-inicio', 'Início', 'dashboard')}
        {renderTab('transacoes', 'Extrato', 'receipt_long')}

        <div className="relative flex-1 flex items-center justify-center h-16 -mt-4">
          <button
            aria-label="Nova Transação"
            className="w-12 h-12 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-lg shadow-primary/25 hover:bg-primary-container transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
            onClick={onOpenNewTransaction}
            type="button"
          >
            <AppIcon name="add" className="text-[26px]" />
          </button>
        </div>

        {renderTab('orcamentos', 'Metas', 'pie_chart')}
        {renderTab('relatorios', 'Relatórios', 'analytics')}

        <button
          aria-current={isProfileActive ? 'page' : undefined}
          aria-label="Abrir Página de Perfil"
          className={`group relative flex-1 flex flex-col items-center justify-center h-16 transition-all duration-300 ease-out active:scale-90 cursor-pointer ${
            isProfileActive ? 'text-primary font-bold' : 'text-on-surface-variant hover:text-on-surface'
          }`}
          onClick={() => onNavigate('perfil')}
          type="button"
        >
          <span
            className={`absolute top-0 h-[3px] w-6 rounded-full bg-primary transition-all duration-300 ease-out ${
              isProfileActive ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-0'
            }`}
          />
          <span
            className={`w-7 h-7 rounded-full overflow-hidden ring-2 flex items-center justify-center bg-primary-fixed text-primary font-bold text-[10px] transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
              isProfileActive
                ? 'ring-primary -translate-y-0.5 scale-110 shadow-sm'
                : 'ring-primary/20 group-hover:ring-primary/45'
            }`}
          >
            {showAvatarImg ? (
              <img
                alt="Foto de perfil"
                className="w-full h-full object-cover"
                onError={() => setImgError(true)}
                referrerPolicy="no-referrer"
                src={avatarUrl}
              />
            ) : (
              <span>{initials}</span>
            )}
          </span>
          <span
            className={`font-label-sm text-[10px] leading-tight mt-0.5 transition-all duration-300 ${
              isProfileActive ? 'text-primary font-bold' : 'text-on-surface-variant'
            }`}
          >
            Perfil
          </span>
        </button>
      </div>
    </nav>
  );
}
