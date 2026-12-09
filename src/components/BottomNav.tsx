import { AppIcon } from './AppIcon';
import { motion } from 'motion/react';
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

const SPRING_TAB = {
  type: 'spring' as const,
  stiffness: 440,
  damping: 32,
  mass: 0.8,
};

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

  const renderTab = (target: AppScreen, label: string, icon: string, isNew = false) => {
    const isActive = activeScreen === target;
    return (
      <button
        key={target}
        aria-current={isActive ? 'page' : undefined}
        className={`group relative flex-1 flex flex-col items-center justify-center h-16 select-none transition-colors duration-150 active:scale-[0.92] cursor-pointer ${
          isActive ? 'text-primary font-bold' : 'text-on-surface-variant hover:text-on-surface'
        }`}
        onClick={() => onNavigate(target)}
        type="button"
      >
        {isActive && (
          <motion.span
            layoutId="mobile-nav-topbar"
            transition={SPRING_TAB}
            className="absolute top-0 h-[3px] w-7 rounded-full bg-primary"
          />
        )}
        <span className="relative flex items-center justify-center w-11 h-7 rounded-full">
          {isActive && (
            <motion.span
              layoutId="mobile-nav-pill"
              transition={SPRING_TAB}
              className="absolute inset-0 rounded-full bg-primary/12"
            />
          )}
          <motion.span
            animate={{ y: isActive ? -1 : 0, scale: isActive ? 1.06 : 1 }}
            transition={SPRING_TAB}
            className="relative z-10 flex items-center justify-center"
          >
            <AppIcon name={icon} className="text-[22px]" filled={isActive} />
          </motion.span>
          {isNew && (
            <span className="absolute -top-1 -right-2 px-1 py-[1px] rounded-full bg-emerald-600 text-white text-[7.5px] font-black uppercase leading-none tracking-tight shadow-xs z-20">
              Novo
            </span>
          )}
        </span>
        <span
          className={`font-label-sm text-[9.5px] leading-tight mt-0.5 truncate max-w-full transition-colors duration-150 ${
            isActive ? 'text-primary font-bold' : 'text-on-surface-variant'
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
      className="fixed bottom-0 left-0 right-0 md:hidden w-full z-40 pb-safe bg-surface-container-lowest border-t border-surface-container shadow-[0_-4px_20px_rgba(15,23,42,0.06)]"
    >
      <div className="flex items-center justify-between h-16 w-full max-w-[440px] mx-auto px-1 relative">
        {renderTab('dashboard-inicio', 'Início', 'dashboard')}
        {renderTab('transacoes', 'Extrato', 'receipt_long')}
        {renderTab('orcamentos', 'Metas', 'pie_chart')}

        <div className="relative flex-1 flex items-center justify-center h-16 -mt-4">
          <button
            aria-label="Nova Transação"
            className="w-11 h-11 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-lg shadow-primary/25 hover:bg-primary-container transition-[transform,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.92] cursor-pointer"
            onClick={onOpenNewTransaction}
            type="button"
          >
            <AppIcon name="add" className="text-[24px]" />
          </button>
        </div>

        {renderTab('notas', 'Notas', 'sticky_note', true)}
        {renderTab('relatorios', 'Relatórios', 'analytics')}

        <button
          aria-current={isProfileActive ? 'page' : undefined}
          aria-label="Abrir Página de Perfil"
          className={`group relative flex-1 flex flex-col items-center justify-center h-16 select-none transition-colors duration-150 active:scale-[0.92] cursor-pointer ${
            isProfileActive ? 'text-primary font-bold' : 'text-on-surface-variant hover:text-on-surface'
          }`}
          onClick={() => onNavigate('perfil')}
          type="button"
        >
          {isProfileActive && (
            <motion.span
              layoutId="mobile-nav-topbar"
              transition={SPRING_TAB}
              className="absolute top-0 h-[3px] w-7 rounded-full bg-primary"
            />
          )}
          <motion.span
            animate={{ y: isProfileActive ? -1 : 0, scale: isProfileActive ? 1.08 : 1 }}
            transition={SPRING_TAB}
            className={`w-7 h-7 rounded-full overflow-hidden ring-2 flex items-center justify-center bg-primary-fixed text-primary font-bold text-[10px] transition-shadow duration-150 ${
              isProfileActive
                ? 'ring-primary shadow-sm'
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
          </motion.span>
          <span
            className={`font-label-sm text-[9.5px] leading-tight mt-0.5 transition-colors duration-150 ${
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
