import { AdminScreen } from './components/AdminScreen';
import { AnnouncementBanner } from './components/AnnouncementBanner';
import { AppIcon } from './components/AppIcon';
import { MotionConfig } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { BudgetsScreen } from './components/BudgetsScreen';
import { ConfirmDialog, type ConfirmDialogRequest } from './components/ConfirmDialog';
import { DashboardScreen } from './components/DashboardScreen';
import { FestiveEffects } from './components/FestiveEffects';
import { Header } from './components/Header';
import { LandingPage } from './components/LandingPage';
import { LoginScreen } from './components/LoginScreen';
import { NotificationsModal } from './components/Overlays';
import { PricingModal } from './components/PricingModal';
import { ProfileScreen } from './components/ProfileScreen';
import { ReportsScreen } from './components/ReportsScreen';
import { Sidebar } from './components/Sidebar';
import { SupportInboxModal } from './components/SupportInboxModal';
import { TransactionModal } from './components/TransactionModal';
import { TransactionsScreen } from './components/TransactionsScreen';
import { TrialCountdownBanner } from './components/TrialCountdownBanner';
import { WalletSyncModal } from './components/WalletSyncModal';
import { ManualScreen } from './components/ManualScreen';
import { NotesScreen } from './components/NotesScreen';
import { formatStructuredAddress, isValidAddressText, MOZAMBIQUE_PROVINCES } from './utils/address';
import {
  ContextualTipCard,
  DISMISSED_TIPS_KEY,
  readDismissedTips,
  resetAllTips,
} from './components/ContextualTipCard';
import { DEFAULT_ALERT_SETTINGS } from './data/seed';
import { adminApi, authApi, messagesApi, publicApi, subscriptionApi, type AuthResponse } from './services/api';
import type {
  AdminAnnouncement,
  AlertSettings,
  AppScreen,
  BudgetCategory,
  CurrencyCode,
  CustomCategories,
  DebtItem,
  FinancialGoal,
  MobileWallet,
  PlatformSettings,
  SubscriptionPlan,
  SupportMessageItem,
  Transaction,
  TransactionStatus,
  TransactionType,
  UserNoteItem,
  UserProfile,
  UserSubscription,
  UserWorkspacePayload,
} from './types/finance';
import {
  buildStyledReportCSV,
  canAddBudgetUnderPlan,
  canAddTransactionUnderPlan,
  computeNextRecurrenceDate,
  computeRealMonthExpenseByBudgetCategory,
  computeRealTimeAlerts,
  computeTransactionSummary,
  formatMoney,
  SAAS_PLAN_LIMITS,
  syncBudgetsWithTransactions,
  toLocalISODate,
} from './utils/finance';
import { pathToScreen, syncBrowserPath } from './utils/router';

function makeEntityId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

const AUTH_TOKEN_STORAGE_KEY = 'fintrack_auth_token';

function readStoredToken(): string | null {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredToken(token: string): void {
  try {
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function clearStoredToken(): void {
  try {
    window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as { standalone?: boolean }).standalone === true
  );
}

export default function App() {
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [isRestoringSession, setIsRestoringSession] = useState<boolean>(() =>
    Boolean(readStoredToken())
  );

  const [screen, setScreen] = useState<AppScreen>(() => {
    if (typeof window === 'undefined') return 'landing';
    const initial = pathToScreen(window.location.pathname);
    if (initial === 'landing' && isStandalonePwa()) {
      return readStoredToken() ? 'dashboard-inicio' : 'login';
    }
    return initial;
  });
  const [previousScreen, setPreviousScreen] = useState<AppScreen>('dashboard-inicio');
  const [nowTick, setNowTick] = useState<Date>(() => new Date());

  // Listen to browser Back / Forward buttons and sync screen state
  useEffect(() => {
    if (isStandalonePwa() && pathToScreen(window.location.pathname) === 'landing') {
      syncBrowserPath(readStoredToken() ? 'dashboard-inicio' : 'login', true);
    }
    const handlePopState = () => {
      const nextScreen = pathToScreen(window.location.pathname);
      if (nextScreen === 'landing' && isStandalonePwa()) {
        const fallback: AppScreen = readStoredToken() ? 'dashboard-inicio' : 'login';
        setScreen(fallback);
        syncBrowserPath(fallback, true);
        return;
      }
      setScreen(nextScreen);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Authenticated workspace state
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<BudgetCategory[]>([]);
  const [goals, setGoals] = useState<FinancialGoal[]>([]);
  const [wallets, setWallets] = useState<MobileWallet[]>([]);
  const [debts, setDebts] = useState<DebtItem[]>([]);
  const [notes, setNotes] = useState<UserNoteItem[]>([]);
  const [customCategories, setCustomCategories] = useState<CustomCategories>({
    income: [],
    expense: [],
  });
  const [currency, setCurrency] = useState<CurrencyCode>('MZN');
  const [isBalanceHidden, setIsBalanceHidden] = useState<boolean>(false);
  const [alertSettings, setAlertSettings] = useState<AlertSettings>(DEFAULT_ALERT_SETTINGS);
  const [readAlertSignatures, setReadAlertSignatures] = useState<string[]>([]);

  // Skip immediate PUT right after hydrating from login/register
  const skipNextWorkspaceSyncRef = useRef(false);

  // Modals & Overlays
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalType, setTxModalType] = useState<TransactionType>('expense');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [walletSyncModalOpen, setWalletSyncModalOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmDialogRequest | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // SaaS Subscription State
  const [subscription, setSubscription] = useState<UserSubscription | null>(null);
  const [serverClockOffsetMs, setServerClockOffsetMs] = useState<number>(0);
  const [pricingModalOpen, setPricingModalOpen] = useState(false);
  const [requiredAddressProvince, setRequiredAddressProvince] = useState('');
  const [requiredAddressDetail, setRequiredAddressDetail] = useState('');
  const [requiredAddressError, setRequiredAddressError] = useState<string | null>(null);
  const [isSavingRequiredAddress, setIsSavingRequiredAddress] = useState(false);
  const [pendingCheckoutCycle, setPendingCheckoutCycle] = useState<'monthly' | 'yearly' | null>(() => {
    try {
      const saved = window.sessionStorage.getItem('fintrack_pending_checkout_cycle');
      return saved === 'monthly' || saved === 'yearly' ? saved : null;
    } catch {
      return null;
    }
  });

  // Manual & Contextual Tips State
  const [manualSectionId, setManualSectionId] = useState<string | null>(null);
  const [dismissedTipIds, setDismissedTipIds] = useState<string[]>(() => readDismissedTips());
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  } | null>(null);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(
        e as unknown as {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
        }
      );
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  }, []);

  // Real-time clock tick (every 30s)
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setNowTick(new Date());
    }, 30000);
    return () => window.clearInterval(intervalId);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((current) => (current === msg ? null : current));
    }, 2800);
  }, []);

  const handleInstallApp = useCallback(async () => {
    if (deferredInstallPrompt) {
      await deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      setDeferredInstallPrompt(null);
      if (choice.outcome === 'accepted') {
        showToast('FinTrack instalado com sucesso!');
      }
      return;
    }

    setConfirmRequest({
      title: 'Instalar App FinTrack',
      message:
        'Para instalar o aplicativo no seu telemóvel ou computador sem precisar da loja:',
      details:
        'Android (Chrome): toque no menu (⋮) e escolha "Instalar aplicativo". iPhone (Safari): toque em Partilhar e "Ecrã principal".',
      variant: 'primary',
      icon: 'download',
      confirmLabel: 'Entendido',
      cancelLabel: 'Fechar',
      onConfirm: () => {},
    });
  }, [deferredInstallPrompt, showToast]);

  const applyWorkspace = useCallback((ws?: UserWorkspacePayload | null) => {
    skipNextWorkspaceSyncRef.current = true;
    if (!ws) return;
    setTransactions(Array.isArray(ws.transactions) ? ws.transactions : []);
    setBudgets(Array.isArray(ws.budgets) ? ws.budgets : []);
    setGoals(Array.isArray(ws.goals) ? ws.goals : []);
    setWallets(Array.isArray(ws.wallets) ? ws.wallets : []);
    setDebts(Array.isArray(ws.debts) ? ws.debts : []);
    setNotes(Array.isArray(ws.notes) ? ws.notes : []);
    setCustomCategories({
      income: Array.isArray(ws.customCategories?.income) ? ws.customCategories.income : [],
      expense: Array.isArray(ws.customCategories?.expense) ? ws.customCategories.expense : [],
    });
    setCurrency(ws.currency === 'USD' ? 'USD' : 'MZN');
    setIsBalanceHidden(Boolean(ws.isBalanceHidden));
    setAlertSettings({
      ...DEFAULT_ALERT_SETTINGS,
      ...(ws.alertSettings ?? {}),
    });
    setReadAlertSignatures(Array.isArray(ws.readAlertSignatures) ? ws.readAlertSignatures : []);
  }, []);

  // Track unsaved workspace payload so page refresh/close flushes immediately
  const pendingWorkspaceFlushRef = useRef<UserWorkspacePayload | null>(null);

  // Persist workspace mutations to backend for authenticated user
  useEffect(() => {
    if (!authToken || !currentUser) return;
    if (skipNextWorkspaceSyncRef.current) {
      skipNextWorkspaceSyncRef.current = false;
      return;
    }

    const payload: UserWorkspacePayload = {
      transactions,
      budgets,
      goals,
      wallets,
      debts,
      notes,
      customCategories,
      currency,
      isBalanceHidden,
      alertSettings,
      readAlertSignatures,
    };
    pendingWorkspaceFlushRef.current = payload;

    const timer = window.setTimeout(() => {
      pendingWorkspaceFlushRef.current = null;
      void authApi.saveWorkspace(authToken, payload).catch(() => {
        showToast('Erro ao guardar dados no servidor. Verifique a ligação.');
      });
    }, 250);

    return () => window.clearTimeout(timer);
  }, [
    authToken,
    currentUser,
    transactions,
    budgets,
    goals,
    wallets,
    debts,
    notes,
    customCategories,
    currency,
    isBalanceHidden,
    alertSettings,
    readAlertSignatures,
    showToast,
  ]);

  // Flush any pending workspace write when tab hides or page unloads
  useEffect(() => {
    if (!authToken || !currentUser) return;

    const flushPending = () => {
      const pending = pendingWorkspaceFlushRef.current;
      if (!pending) return;
      pendingWorkspaceFlushRef.current = null;
      void authApi.saveWorkspace(authToken, pending, { keepalive: true }).catch(() => {});
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushPending();
      }
    };

    window.addEventListener('beforeunload', flushPending);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('beforeunload', flushPending);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [authToken, currentUser]);

  // Restore persisted session on page load via /api/auth/me
  useEffect(() => {
    const savedToken = readStoredToken();
    const initialPath = typeof window !== 'undefined' ? window.location.pathname : '/';
    const initialScreen = pathToScreen(initialPath);

    if (!savedToken) {
      setIsRestoringSession(false);
      if (
        initialScreen === 'landing' ||
        initialScreen === 'login' ||
        initialScreen === 'admin' ||
        initialScreen === 'manual'
      ) {
        setScreen(initialScreen);
        syncBrowserPath(initialScreen, true);
      } else {
        setScreen('login');
        syncBrowserPath('login', true);
      }
      return;
    }

    let cancelled = false;
    authApi
      .me(savedToken)
      .then((res) => {
        if (cancelled) return;
        setAuthToken(savedToken);
        setCurrentUser(res.user);
        applyWorkspace(res.workspace);
        if (res.subscription) {
          setSubscription(res.subscription);
          if (res.subscription.serverNow) {
            setServerClockOffsetMs(new Date(res.subscription.serverNow).getTime() - Date.now());
          }
        }
        setPreviousScreen('dashboard-inicio');

        if (res.user.isAdmin) {
          const targetScreen = initialScreen === 'landing' ? 'landing' : 'admin';
          setScreen(targetScreen);
          syncBrowserPath(targetScreen, true);
        } else if (initialScreen === 'login') {
          setScreen('dashboard-inicio');
          syncBrowserPath('dashboard-inicio', true);
        } else {
          setScreen(initialScreen);
          syncBrowserPath(initialScreen, true);
        }
      })
      .catch(() => {
        if (cancelled) return;
        clearStoredToken();
        setAuthToken(null);
        setCurrentUser(null);
        if (initialScreen !== 'landing') {
          setScreen('login');
          syncBrowserPath('login', true);
        } else {
          setScreen('landing');
          syncBrowserPath('landing', true);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsRestoringSession(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [applyWorkspace]);

  // Load & Sync SaaS Subscription in real time when authenticated
  useEffect(() => {
    if (!authToken || currentUser?.isAdmin) {
      setSubscription(null);
      return;
    }
    let cancelled = false;

    const checkSubscription = () => {
      subscriptionApi
        .getSubscription(authToken)
        .then((res) => {
          if (!cancelled && res.ok) {
            if (res.subscription?.serverNow) {
              setServerClockOffsetMs(
                new Date(res.subscription.serverNow).getTime() - Date.now()
              );
            }
            setSubscription((prev) => {
              if (prev && prev.status !== 'active' && res.subscription.status === 'active') {
                showToast(`Parabéns! O seu plano ${res.subscription.plan.toUpperCase()} foi ativado com sucesso!`);
              }
              return res.subscription;
            });
          }
        })
        .catch(() => {});
    };

    checkSubscription();
    const interval = window.setInterval(checkSubscription, 8000);
    const onFocus = () => checkSubscription();
    window.addEventListener('focus', onFocus);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [authToken, currentUser?.isAdmin, showToast]);

  // Global Platform Announcements & Settings + Real-Time Support Messages
  const [announcements, setAnnouncements] = useState<AdminAnnouncement[]>([]);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings | null>(null);
  const [supportMessages, setSupportMessages] = useState<SupportMessageItem[]>([]);
  const [supportUnreadCount, setSupportUnreadCount] = useState(0);
  const [supportInboxOpen, setSupportInboxOpen] = useState(false);
  const prevSupportUnreadRef = useRef(0);
  const [dismissedAnnouncements, setDismissedAnnouncements] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('fintrack_dismissed_announcements');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const handleDismissAnnouncement = useCallback((id: string) => {
    setDismissedAnnouncements((prev) => {
      const next = prev.includes(id) ? prev : [...prev, id];
      try {
        localStorage.setItem('fintrack_dismissed_announcements', JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  // Poll active announcements in real time
  useEffect(() => {
    let cancelled = false;

    const fetchAnnouncements = () => {
      adminApi
        .getClientAnnouncements()
        .then((res) => {
          if (!cancelled && res.ok && Array.isArray(res.announcements)) {
            setAnnouncements(res.announcements);
          }
        })
        .catch(() => {});
    };

    fetchAnnouncements();
    const interval = window.setInterval(fetchAnnouncements, 12000);
    const onFocus = () => fetchAnnouncements();
    window.addEventListener('focus', onFocus);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  // Poll public platform settings (Festive theme & Black Friday promo)
  useEffect(() => {
    let cancelled = false;
    const fetchSettings = () => {
      publicApi
        .getSettings()
        .then((res) => {
          if (!cancelled && res.ok && res.settings) {
            setPlatformSettings(res.settings);
          }
        })
        .catch(() => {});
    };
    fetchSettings();
    const timer = window.setInterval(fetchSettings, 20000);
    window.addEventListener('focus', fetchSettings);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', fetchSettings);
    };
  }, []);

  // Poll real-time support messages for authenticated non-admin clients
  useEffect(() => {
    if (!authToken || !currentUser || currentUser.isAdmin) {
      setSupportMessages([]);
      setSupportUnreadCount(0);
      prevSupportUnreadRef.current = 0;
      return;
    }
    let cancelled = false;
    const fetchMessages = () => {
      messagesApi
        .list(authToken)
        .then((res) => {
          if (cancelled || !res.ok) return;
          setSupportMessages(res.messages);
          setSupportUnreadCount(res.unreadCount);
          if (res.unreadCount > prevSupportUnreadRef.current) {
            showToast('Nova mensagem do Suporte FinTrack! Abra o chat para ler.');
          }
          prevSupportUnreadRef.current = res.unreadCount;
        })
        .catch(() => {});
    };
    fetchMessages();
    const timer = window.setInterval(fetchMessages, 8000);
    window.addEventListener('focus', fetchMessages);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', fetchMessages);
    };
  }, [authToken, currentUser, showToast]);

  // Estados para Primeiro Arranque e Login Administrativo
  const [adminNeedsSetup, setAdminNeedsSetup] = useState<boolean | null>(null);
  const [adminSetupLoading, setAdminSetupLoading] = useState(false);
  const [setupName, setSetupName] = useState('');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupPhone, setSetupPhone] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirmPassword, setSetupConfirmPassword] = useState('');
  const [isSubmittingSetup, setIsSubmittingSetup] = useState(false);

  const [adminLoginPhone, setAdminLoginPhone] = useState('');
  const [adminLoginPassword, setAdminLoginPassword] = useState('');
  const [isSubmittingAdminLogin, setIsSubmittingAdminLogin] = useState(false);

  // Verifica o estado de setup ao aceder ao ecrã de admin se não autenticado como admin
  useEffect(() => {
    if (screen === 'admin' && (!authToken || !currentUser?.isAdmin)) {
      setAdminSetupLoading(true);
      adminApi
        .getSetupStatus()
        .then((res) => {
          setAdminNeedsSetup(res.needsSetup);
        })
        .catch(() => {
          setAdminNeedsSetup(false);
        })
        .finally(() => {
          setAdminSetupLoading(false);
        });
    }
  }, [screen, authToken, currentUser?.isAdmin]);

  const handleAdminSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!setupName.trim() || !setupPhone.trim() || !setupPassword) {
      showToast('Por favor, preencha todos os campos obrigatórios.');
      return;
    }
    if (setupPassword !== setupConfirmPassword) {
      showToast('A senha e a confirmação de senha não coincidem.');
      return;
    }
    if (setupPassword.length < 6) {
      showToast('A senha deve ter pelo menos 6 caracteres.');
      return;
    }
    setIsSubmittingSetup(true);
    try {
      const res = await adminApi.setupAdmin({
        name: setupName.trim(),
        email: setupEmail.trim(),
        phone: setupPhone.trim(),
        password: setupPassword,
        confirmPassword: setupConfirmPassword,
      });
      handleAuthenticated(res, 'register');
      setAdminNeedsSetup(false);
      showToast('Administrador padrão configurado com sucesso!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao configurar administrador.');
    } finally {
      setIsSubmittingSetup(false);
    }
  };

  const handleAdminDirectLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminLoginPhone.trim() || !adminLoginPassword) {
      showToast('Informe o seu número de telefone e senha.');
      return;
    }
    setIsSubmittingAdminLogin(true);
    try {
      const res = await authApi.login(adminLoginPhone.trim(), adminLoginPassword);
      if (!res.user.isAdmin) {
        showToast('Acesso negado: esta conta não possui privilégios de administrador.');
        return;
      }
      handleAuthenticated(res, 'login');
      showToast('Bem-vindo ao Painel de Administração SaaS!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Falha ao autenticar administrador.');
    } finally {
      setIsSubmittingAdminLogin(false);
    }
  };

  const handleAuthenticated = useCallback(
    (auth: AuthResponse, mode: 'login' | 'register') => {
      writeStoredToken(auth.token);
      setAuthToken(auth.token);
      setCurrentUser(auth.user);
      applyWorkspace(auth.workspace);
      if (auth.subscription) {
        setSubscription(auth.subscription);
        if (auth.subscription.serverNow) {
          setServerClockOffsetMs(new Date(auth.subscription.serverNow).getTime() - Date.now());
        }
      }
      setPreviousScreen('dashboard-inicio');
      window.scrollTo({ top: 0, behavior: 'instant' });

      // When admin logs in, open DIRECTLY on the admin page!
      const targetScreen = auth.user.isAdmin ? 'admin' : 'dashboard-inicio';

      setScreen(targetScreen);
      syncBrowserPath(targetScreen, true);

      let queuedCycle: 'monthly' | 'yearly' | null = pendingCheckoutCycle;
      if (!queuedCycle) {
        try {
          const saved = window.sessionStorage.getItem('fintrack_pending_checkout_cycle');
          if (saved === 'monthly' || saved === 'yearly') {
            queuedCycle = saved;
          }
        } catch {
          // Ignore storage errors
        }
      }

      if (!auth.user.isAdmin && queuedCycle) {
        try {
          window.sessionStorage.removeItem('fintrack_pending_checkout_cycle');
        } catch {
          // Ignore storage errors
        }
        setPendingCheckoutCycle(queuedCycle);
        setPricingModalOpen(true);
        showToast('Conta pronta! Conclua a ativação do plano FinPro Pessoal.');
      } else if (mode === 'register') {
        showToast(`Bem-vindo(a), ${auth.user.name.split(' ')[0]}!`);
      } else if (auth.user.isAdmin) {
        showToast('Bem-vindo ao Painel de Administração SaaS!');
      } else {
        showToast('Sessão iniciada com sucesso!');
      }
    },
    [applyWorkspace, pendingCheckoutCycle, showToast]
  );

  const handleLogout = useCallback(async () => {
    if (authToken) {
      const pending = pendingWorkspaceFlushRef.current;
      if (pending) {
        pendingWorkspaceFlushRef.current = null;
        await authApi.saveWorkspace(authToken, pending, { keepalive: true }).catch(() => {});
      }
      await authApi.logout(authToken).catch(() => {});
    }
    clearStoredToken();
    skipNextWorkspaceSyncRef.current = true;
    setTransactions([]);
    setBudgets([]);
    setGoals([]);
    setWallets([]);
    setDebts([]);
    setNotes([]);
    setCustomCategories({ income: [], expense: [] });
    setCurrency('MZN');
    setIsBalanceHidden(false);
    setAlertSettings(DEFAULT_ALERT_SETTINGS);
    setReadAlertSignatures([]);
    setAuthToken(null);
    setCurrentUser(null);
    setNotificationsOpen(false);
    setTxModalOpen(false);
    setEditingTx(null);
    setScreen('login');
    syncBrowserPath('login', true);
    window.scrollTo({ top: 0, behavior: 'instant' });
    showToast('Sessão terminada.');
  }, [authToken, showToast]);

  const handleUpdateProfile = useCallback(
    async (updates: {
      name?: string;
      phone?: string;
      email?: string;
      address?: string;
      avatarDataUrl?: string;
      currency?: CurrencyCode;
    }) => {
      if (!authToken) return;
      const res = await authApi.updateProfile(authToken, updates);
      setCurrentUser(res.user);
      if (updates.currency) {
        setCurrency(updates.currency);
      }
    },
    [authToken]
  );

  const handleChangePassword = useCallback(
    async (payload: {
      currentPassword: string;
      newPassword: string;
      confirmPassword: string;
    }) => {
      if (!authToken) return;
      const res = await authApi.changePassword(authToken, payload);
      setCurrentUser(res.user);
    },
    [authToken]
  );

  // Real-time budgets derived dynamically from transactions of the current month
  const liveBudgets = useMemo(
    () => syncBudgetsWithTransactions(budgets, transactions, nowTick),
    [budgets, transactions, nowTick]
  );

  const summary = useMemo(() => computeTransactionSummary(transactions), [transactions]);

  const realTimeAlerts = useMemo(
    () =>
      computeRealTimeAlerts({
        transactions,
        budgets: liveBudgets,
        goals,
        settings: alertSettings,
        currency,
        now: nowTick,
      }),
    [transactions, liveBudgets, goals, alertSettings, currency, nowTick]
  );

  const navigateTo = useCallback(
    (next: AppScreen, replace = false) => {
      // Isolamento total do admin: admin só acessa /admin, /landing ou /login
      const target =
        currentUser?.isAdmin && next !== 'admin' && next !== 'landing' && next !== 'login'
          ? 'admin'
          : next;

      if (target !== screen) {
        if (target === 'perfil' && screen !== 'login') {
          setPreviousScreen(screen);
        }
        setScreen(target);
        syncBrowserPath(target, replace);
        window.scrollTo({ top: 0, behavior: 'instant' });
      } else {
        syncBrowserPath(target, true);
      }
    },
    [currentUser?.isAdmin, screen]
  );

  const isTrialExpired = useMemo(() => {
    if (!currentUser || currentUser.isAdmin) return false;
    if (!subscription) return false;
    if (subscription.status === 'past_due' || subscription.status === 'canceled') return true;
    if (subscription.isTrialExpired) return true;
    if (subscription.plan === 'free' && subscription.expiresAt) {
      const estimatedServerNow = Date.now() + serverClockOffsetMs;
      return new Date(subscription.expiresAt).getTime() <= estimatedServerNow;
    }
    return false;
  }, [currentUser, subscription, serverClockOffsetMs, nowTick]);

  const requireActiveSubscription = useCallback(() => {
    if (isTrialExpired) {
      setPricingModalOpen(true);
      showToast('O seu período de teste de 7 dias terminou. Ative o Plano Pro para continuar.');
      return true;
    }
    return false;
  }, [isTrialExpired, showToast]);

  const currentPlan: SubscriptionPlan = useMemo(() => {
    if (currentUser?.isAdmin) return 'business';
    if (
      !isTrialExpired &&
      subscription?.status === 'active' &&
      (subscription.plan === 'pro' || subscription.plan === 'business')
    ) {
      return subscription.plan;
    }
    return 'free';
  }, [currentUser?.isAdmin, isTrialExpired, subscription?.status, subscription?.plan]);

  const handleChangeCurrency = useCallback(
    (next: CurrencyCode) => {
      if (next === 'USD' && !currentUser?.isAdmin && !SAAS_PLAN_LIMITS[currentPlan].multiCurrency) {
        setConfirmRequest({
          title: 'Recurso do FinPro Pessoal',
          message: 'A função Multimoeda (USD) está disponível apenas no plano FinPro Pessoal.',
          details: 'Atualize para o FinPro Pessoal para usar Meticais (MZN) e Dólares (USD) em tempo real.',
          variant: 'primary',
          icon: 'currency_exchange',
          confirmLabel: 'Ir para Planos',
          cancelLabel: 'Fechar',
          onConfirm: () => setPricingModalOpen(true),
        });
        return;
      }
      setCurrency(next);
      showToast(`Moeda alterada para ${next}`);
    },
    [currentUser?.isAdmin, currentPlan, showToast]
  );

  const requireTransactionQuota = useCallback(
    (incomingCount = 1) => {
      if (requireActiveSubscription()) return true;
      if (currentUser?.isAdmin) return false;
      if (currentPlan === 'free') {
        const limit = SAAS_PLAN_LIMITS.free.maxTransactionsPerMonth;
        if (!canAddTransactionUnderPlan(transactions.length + incomingCount - 1, 'free')) {
          setPricingModalOpen(true);
          showToast(
            `Limite de ${limit} lançamentos do período de teste atingido. Ative o FinPro Pessoal ou Negócios para continuar.`
          );
          return true;
        }
      }
      return false;
    },
    [requireActiveSubscription, currentUser?.isAdmin, currentPlan, transactions.length, showToast]
  );

  const handleOpenNewTransaction = useCallback((type: TransactionType = 'expense') => {
    if (requireTransactionQuota(1)) return;
    setEditingTx(null);
    setTxModalType(type);
    setTxModalOpen(true);
  }, [requireTransactionQuota]);

  const handleOpenWalletSync = useCallback(() => {
    if (requireActiveSubscription()) return;
    setWalletSyncModalOpen(true);
  }, [requireActiveSubscription]);

  const handleSaveWallets = useCallback(
    (nextWallets: MobileWallet[]) => {
      if (requireActiveSubscription()) return;
      setWallets(nextWallets);
    },
    [requireActiveSubscription]
  );

  const handleSyncWalletTransactions = useCallback(
    (newTransactions: Transaction[], updatedWallets: MobileWallet[]) => {
      if (requireTransactionQuota(newTransactions.length)) return;
      setNowTick(new Date());
      setTransactions((prev) => [...newTransactions, ...prev]);
      setWallets(updatedWallets);
      showToast(`${newTransactions.length} lançamento(s) sincronizado(s) via SMS!`);
    },
    [requireTransactionQuota, showToast]
  );

  const handleEditTransaction = useCallback((tx: Transaction) => {
    if (requireActiveSubscription()) return;
    setEditingTx(tx);
    setTxModalType(tx.type);
    setTxModalOpen(true);
  }, [requireActiveSubscription]);

  const handleSaveTransaction = useCallback(
    (payload: Omit<Transaction, 'id'> & { id?: string }) => {
      if (payload.id) {
        if (requireActiveSubscription()) return;
      } else {
        if (requireTransactionQuota(1)) return;
      }
      setNowTick(new Date());
      if (payload.id) {
        setTransactions((prev) =>
          prev.map((t) => (t.id === payload.id ? { ...payload, id: payload.id } : t))
        );
        showToast('Transação atualizada em tempo real!');
      } else {
        const newTx: Transaction = {
          ...payload,
          id: makeEntityId('tx'),
        };
        setTransactions((prev) => [newTx, ...prev]);

        // If completed transfer between mobile wallets, update matching wallet balances
        if (newTx.type === 'transfer' && newTx.status === 'completed') {
          const fee = Number(newTx.transferFee || 0);
          setWallets((prevWallets) =>
            prevWallets.map((w) => {
              if (w.provider === newTx.account) {
                return { ...w, balance: Math.max(0, w.balance - newTx.amount - fee) };
              }
              if (newTx.toAccount && w.provider === newTx.toAccount) {
                return { ...w, balance: w.balance + newTx.amount };
              }
              return w;
            })
          );
        }

        showToast(
          newTx.type === 'transfer'
            ? 'Transferência entre contas registada!'
            : 'Transação registada com sucesso!'
        );
      }
    },
    [requireActiveSubscription, requireTransactionQuota, showToast]
  );

  const requestConfirm = useCallback((req: ConfirmDialogRequest) => {
    setConfirmRequest(req);
  }, []);

  const handleAddCustomCategory = useCallback(
    (type: TransactionType, rawName: string) => {
      if (type !== 'income' && type !== 'expense') return;
      const name = rawName.trim();
      if (!name) return;
      setCustomCategories((prev) => {
        const list = prev[type] ?? [];
        if (list.some((c) => c.toLowerCase() === name.toLowerCase())) {
          return prev;
        }
        return {
          ...prev,
          [type]: [...list, name],
        };
      });
      showToast(`Categoria "${name}" guardada!`);
    },
    [showToast]
  );

  const handleToggleTransactionStatus = useCallback(
    (id: string) => {
      if (requireActiveSubscription()) return;
      const target = transactions.find((t) => t.id === id);
      if (!target) return;

      const nextStatus: TransactionStatus = target.status === 'completed' ? 'pending' : 'completed';
      const nextLabel =
        nextStatus === 'completed'
          ? target.type === 'income'
            ? 'Recebido'
            : 'Pago'
          : 'Pendente';
      const toastText =
        nextStatus === 'completed'
          ? target.type === 'income'
            ? 'Marcada como Recebida!'
            : 'Marcada como Paga!'
          : 'Alterada para Pendente!';

      requestConfirm({
        variant: 'primary',
        icon: nextStatus === 'completed' ? 'check_circle' : 'schedule',
        title: `Marcar como ${nextLabel}?`,
        message: `Deseja alterar o estado desta transação para "${nextLabel}"?`,
        details: `${target.description} · ${target.type === 'income' ? '+' : '-'}${formatMoney(target.amount, currency)}`,
        confirmLabel: `Sim, ${nextLabel}`,
        cancelLabel: 'Voltar',
        onConfirm: () => {
          setNowTick(new Date());
          let scheduledNextDate: string | null = null;
          setTransactions((prev) => {
            const updated = prev.map((t) => (t.id === id ? { ...t, status: nextStatus } : t));
            if (
              nextStatus === 'completed' &&
              target.recurrence &&
              target.recurrence !== 'none'
            ) {
              const nextDate = computeNextRecurrenceDate(
                target.dueDate || target.date,
                target.recurrence
              );
              if (nextDate) {
                const alreadyScheduled = updated.some(
                  (t) =>
                    t.id !== target.id &&
                    t.description === target.description &&
                    t.type === target.type &&
                    (t.dueDate || t.date) === nextDate
                );
                if (!alreadyScheduled) {
                  scheduledNextDate = nextDate;
                  return [
                    {
                      ...target,
                      id: makeEntityId('tx'),
                      date: nextDate,
                      dueDate: nextDate,
                      status: 'pending' as const,
                    },
                    ...updated,
                  ];
                }
              }
            }
            return updated;
          });
          showToast(
            scheduledNextDate
              ? `${toastText} Próximo vencimento agendado para ${scheduledNextDate}.`
              : toastText
          );
        },
      });
    },
    [requireActiveSubscription, transactions, currency, requestConfirm, showToast]
  );

  const handleDeleteTransaction = useCallback(
    (id: string) => {
      if (requireActiveSubscription()) return;
      setNowTick(new Date());
      setTransactions((prev) => prev.filter((t) => t.id !== id));
      showToast('Transação excluída.');
    },
    [requireActiveSubscription, showToast]
  );

  const handleAddBudget = useCallback(
    (budget: Omit<BudgetCategory, 'id'>) => {
      if (requireActiveSubscription()) return;
      if (!currentUser?.isAdmin && !canAddBudgetUnderPlan(budgets.length, currentPlan)) {
        setPricingModalOpen(true);
        showToast(
          `Limite de ${SAAS_PLAN_LIMITS.free.maxBudgets} categorias de orçamento do teste atingido. Ative um plano pago para continuar.`
        );
        return;
      }
      const realMap = computeRealMonthExpenseByBudgetCategory(transactions, nowTick);
      const realSpent = realMap.get(budget.category) ?? 0;
      const newBudget: BudgetCategory = {
        ...budget,
        manualSpentOffset: Math.round((budget.spent - realSpent) * 100) / 100,
        id: makeEntityId('cat'),
      };
      setBudgets((prev) => [newBudget, ...prev]);
    },
    [requireActiveSubscription, currentUser?.isAdmin, budgets.length, currentPlan, transactions, nowTick, showToast]
  );

  const handleUpdateBudget = useCallback(
    (id: string, updates: Pick<BudgetCategory, 'limit' | 'spent'>) => {
      if (requireActiveSubscription()) return;
      const realMap = computeRealMonthExpenseByBudgetCategory(transactions, nowTick);
      setBudgets((prev) =>
        prev.map((b) => {
          if (b.id !== id) return b;
          const realSpent = realMap.get(b.category) ?? 0;
          return {
            ...b,
            limit: updates.limit,
            spent: updates.spent,
            manualSpentOffset: Math.round((updates.spent - realSpent) * 100) / 100,
          };
        })
      );
      showToast('Orçamento atualizado!');
    },
    [requireActiveSubscription, transactions, nowTick, showToast]
  );

  const handleDeleteBudget = useCallback(
    (id: string) => {
      if (requireActiveSubscription()) return;
      setBudgets((prev) => prev.filter((b) => b.id !== id));
      showToast('Orçamento removido.');
    },
    [requireActiveSubscription, showToast]
  );

  const handleAddGoal = useCallback(
    (goal: Omit<FinancialGoal, 'id'>) => {
      if (requireActiveSubscription()) return;
      if (!currentUser?.isAdmin && currentPlan === 'free' && goals.length >= SAAS_PLAN_LIMITS.free.maxGoals) {
        setPricingModalOpen(true);
        showToast(
          `Limite de ${SAAS_PLAN_LIMITS.free.maxGoals} metas financeiras do teste atingido. Ative um plano pago para continuar.`
        );
        return;
      }
      const newGoal: FinancialGoal = {
        ...goal,
        id: makeEntityId('goal'),
      };
      setGoals((prev) => [...prev, newGoal]);
    },
    [requireActiveSubscription, currentUser?.isAdmin, currentPlan, goals.length, showToast]
  );

  const handleContributeGoal = useCallback(
    (id: string, addedAmountBase: number) => {
      if (requireActiveSubscription()) return;
      setGoals((prev) =>
        prev.map((g) => (g.id === id ? { ...g, current: Math.max(0, g.current + addedAmountBase) } : g))
      );
      showToast('Reforço registado na meta!');
    },
    [requireActiveSubscription, showToast]
  );

  const handleDeleteGoal = useCallback(
    (id: string) => {
      if (requireActiveSubscription()) return;
      setGoals((prev) => prev.filter((g) => g.id !== id));
      showToast('Meta financeira removida.');
    },
    [requireActiveSubscription, showToast]
  );

  const handleAddDebt = useCallback(
    (debt: Omit<DebtItem, 'id' | 'paidAmount' | 'status' | 'payments' | 'createdAt'>) => {
      if (requireActiveSubscription()) return;
      const newDebt: DebtItem = {
        ...debt,
        id: makeEntityId('debt'),
        paidAmount: 0,
        status: 'open',
        payments: [],
        createdAt: new Date().toISOString(),
      };
      setDebts((prev) => [newDebt, ...prev]);
      showToast('Registo de dívida/empréstimo adicionado!');
    },
    [requireActiveSubscription, showToast]
  );

  const handlePayDebtInstallment = useCallback(
    (debtId: string, amountBase: number, recordTransaction: boolean, account: string) => {
      if (requireActiveSubscription()) return;
      const targetDebt = debts.find((d) => d.id === debtId);
      if (!targetDebt || amountBase <= 0) return;
      const todayIso = toLocalISODate(nowTick);

      setDebts((prev) =>
        prev.map((d) => {
          if (d.id !== debtId) return d;
          const nextPaid = Math.min(d.totalAmount, Math.round((d.paidAmount + amountBase) * 100) / 100);
          return {
            ...d,
            paidAmount: nextPaid,
            status: nextPaid >= d.totalAmount ? 'settled' : 'open',
            payments: [
              ...d.payments,
              {
                id: makeEntityId('dp'),
                amount: amountBase,
                date: todayIso,
              },
            ],
          };
        })
      );

      if (recordTransaction) {
        const txType: TransactionType =
          targetDebt.direction === 'receivable' ? 'income' : 'expense';
        const tx: Transaction = {
          id: makeEntityId('tx'),
          type: txType,
          description:
            targetDebt.direction === 'receivable'
              ? `Recebimento dívida: ${targetDebt.personName}`
              : `Pagamento dívida: ${targetDebt.personName}`,
          amount: amountBase,
          category: targetDebt.direction === 'receivable' ? 'Outras Receitas' : 'Outros',
          date: todayIso,
          account: account || 'Numerário',
          status: 'completed',
          paymentMethod: account || 'Numerário',
        };
        setTransactions((prev) => [tx, ...prev]);
      }

      showToast('Amortização registada com sucesso!');
    },
    [requireActiveSubscription, debts, nowTick, showToast]
  );

  const handleDeleteDebt = useCallback(
    (debtId: string) => {
      if (requireActiveSubscription()) return;
      setDebts((prev) => prev.filter((d) => d.id !== debtId));
      showToast('Registo removido.');
    },
    [requireActiveSubscription, showToast]
  );

  const handleExportCSV = useCallback(() => {
    if (requireActiveSubscription()) return;
    const csv = buildStyledReportCSV({
      transactions,
      currency,
      periodLabel: 'Extrato Completo',
      userName: currentUser?.name ?? 'Utilizador FinTrack',
      userPhone: currentUser?.phone ?? '',
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `FinTrack_Extrato_${toLocalISODate()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Extrato CSV baixado com sucesso!');
  }, [requireActiveSubscription, transactions, currency, currentUser, showToast]);

  const handleUpdateAlertSettings = useCallback(
    (next: AlertSettings) => {
      setAlertSettings(next);
      showToast('Limites de alerta atualizados!');
    },
    [showToast]
  );

  const handleMarkAlertRead = useCallback((signature: string) => {
    setReadAlertSignatures((prev) => (prev.includes(signature) ? prev : [...prev, signature]));
  }, []);

  const handleMarkAllAlertsRead = useCallback(() => {
    setReadAlertSignatures((prev) => {
      const merged = new Set([...prev, ...realTimeAlerts.map((a) => a.signature)]);
      return Array.from(merged);
    });
    showToast('Alertas marcados como lidos.');
  }, [realTimeAlerts, showToast]);

  const unreadAlertsCount = useMemo(
    () => realTimeAlerts.filter((a) => !readAlertSignatures.includes(a.signature)).length,
    [realTimeAlerts, readAlertSignatures]
  );

  const unreadAnnouncementsCount = useMemo(
    () => announcements.filter((a) => !dismissedAnnouncements.includes(a.id)).length,
    [announcements, dismissedAnnouncements]
  );

  const totalUnreadNotifications = unreadAlertsCount + unreadAnnouncementsCount;

  const hasCriticalAlert = useMemo(
    () =>
      realTimeAlerts.some(
        (a) => a.severity === 'critical' && !readAlertSignatures.includes(a.signature)
      ) ||
      announcements.some(
        (a) => a.severity === 'critical' && !dismissedAnnouncements.includes(a.id)
      ),
    [realTimeAlerts, readAlertSignatures, announcements, dismissedAnnouncements]
  );

  const balanceAlertStatus: 'critical' | 'warning' | null = useMemo(() => {
    if (transactions.length === 0 || !alertSettings.enableLowBalanceAlerts) return null;
    if (summary.netBalance <= alertSettings.negativeAlertThreshold) return 'critical';
    if (summary.netBalance <= alertSettings.lowBalanceThreshold) return 'warning';
    return null;
  }, [transactions.length, alertSettings, summary.netBalance]);

  const isAuthenticated = Boolean(authToken && currentUser);
  const activeScreen: AppScreen = screen;

  // IMPORTANT: all hooks must run before any early return (Rules of Hooks)
  const handleDismissTip = useCallback((tipId: string) => {
    setDismissedTipIds((prev) => {
      if (prev.includes(tipId)) return prev;
      const next = [...prev, tipId];
      try {
        window.localStorage.setItem(DISMISSED_TIPS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const handleResetTips = useCallback(() => {
    resetAllTips();
    setDismissedTipIds([]);
    showToast('Dicas contextuais reativadas em todos os ecrãs!');
  }, [showToast]);

  const handleOpenManualSection = useCallback(
    (sectionId: string) => {
      setManualSectionId(sectionId);
      navigateTo('manual');
    },
    [navigateTo]
  );

  // 0. Loading Screen while restoring session token
  if (isRestoringSession) {
    return (
      <div className="min-h-screen w-full bg-surface flex flex-col items-center justify-center gap-3 p-6 text-center text-on-surface">
        <div className="w-12 h-12 rounded-[10px] bg-primary text-on-primary flex items-center justify-center shadow-lg shadow-primary/25 animate-pulse">
          <AppIcon name="account_balance_wallet" className="text-[26px]" filled />
        </div>
        <div className="w-8 h-8 rounded-full border-3 border-primary/20 border-t-primary animate-spin mt-2" />
        <p className="text-[13px] font-medium text-on-surface-variant">A carregar o FinTrack...</p>
      </div>
    );
  }

  // 1. ÁREA PÚBLICA: Manual Interativo Navegável (/manual)
  if (activeScreen === 'manual') {
    return (
      <>
        <ManualScreen
          initialSectionId={manualSectionId}
          isAuthenticated={isAuthenticated}
          onBackToApp={() => navigateTo('dashboard-inicio')}
          onGoToLogin={() => navigateTo('login')}
          onNotify={showToast}
        />
        {toastMsg && (
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-inverse-surface text-inverse-on-surface px-4 py-2.5 rounded-[10px] shadow-lg text-[13px] font-medium flex items-center gap-2 animate-fade-in pointer-events-none">
            <AppIcon name="info" className="text-[17px] text-primary" />
            <span>{toastMsg}</span>
          </div>
        )}
      </>
    );
  }

  // 1. ÁREA PÚBLICA: Landing Page de Marketing & Vendas
  if (activeScreen === 'landing') {
    return (
      <>
        <FestiveEffects enabled={Boolean(platformSettings?.festiveThemeEnabled)} />
        <LandingPage
          isAuthenticated={isAuthenticated}
          onGoToDashboard={() => navigateTo('dashboard-inicio')}
          onGoToLogin={() => navigateTo('login')}
          onGoToManual={() => navigateTo('manual')}
          onGoToRegister={() => navigateTo('login')}
          onSelectPlan={(_plan, cycle) => {
            const chosenCycle = cycle ?? 'monthly';
            setPendingCheckoutCycle(chosenCycle);
            if (isAuthenticated) {
              setPricingModalOpen(true);
            } else {
              try {
                window.sessionStorage.setItem('fintrack_pending_checkout_cycle', chosenCycle);
              } catch {
                // Ignore storage errors
              }
              showToast('Crie ou entre na sua conta primeiro para associarmos o pagamento ao seu perfil.');
              navigateTo('login');
            }
          }}
          platformSettings={platformSettings}
        />
        <PricingModal
          authToken={authToken}
          currency={currency}
          currentSubscription={subscription}
          hasUsedTrial={isTrialExpired}
          initialBillingCycle={pendingCheckoutCycle ?? 'monthly'}
          isOpen={pricingModalOpen}
          onClose={() => {
            setPricingModalOpen(false);
            setPendingCheckoutCycle(null);
          }}
          onNotify={showToast}
          platformSettings={platformSettings}
        />
        {toastMsg && (
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-inverse-surface text-inverse-on-surface px-4 py-2.5 rounded-[10px] shadow-lg text-[13px] font-medium flex items-center gap-2 animate-fade-in pointer-events-none">
            <AppIcon name="info" className="text-[17px] text-primary" />
            <span>{toastMsg}</span>
          </div>
        )}
      </>
    );
  }

  // 2. ÁREA DE AUTENTICAÇÃO: Login & Cadastro
  if (activeScreen === 'login') {
    if (isAuthenticated) {
      navigateTo('dashboard-inicio', true);
      return null;
    }
    return (
      <div className="min-h-screen w-full bg-surface-container-low/40 flex items-center justify-center p-3 sm:p-6 text-on-surface">
        <LoginScreen
          onAuthenticated={handleAuthenticated}
          onGoToLanding={() => navigateTo('landing')}
          onOpenPricing={() => setPricingModalOpen(true)}
        />
        {toastMsg && (
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-inverse-surface text-inverse-on-surface px-4 py-2.5 rounded-[10px] shadow-lg text-[13px] font-medium flex items-center gap-2 animate-fade-in pointer-events-none">
            <AppIcon name="info" className="text-[17px] text-primary" />
            <span>{toastMsg}</span>
          </div>
        )}
      </div>
    );
  }

  // 3. ÁREA ADMINISTRATIVA: Painel Backoffice SaaS
  if (activeScreen === 'admin') {
    // 3.1. Estado de carregamento do setup
    if (adminSetupLoading && adminNeedsSetup === null) {
      return (
        <div className="min-h-screen w-full bg-surface-container-low/40 flex items-center justify-center p-4 text-on-surface">
          <div className="max-w-md w-full bg-surface-container-lowest p-6 rounded-[10px] shadow-xl border border-surface-container text-center space-y-4">
            <div className="w-12 h-12 rounded-[10px] bg-primary-fixed text-primary mx-auto flex items-center justify-center animate-pulse">
              <AppIcon name="admin_panel_settings" className="text-[28px]" />
            </div>
            <p className="text-[13px] text-on-surface-variant font-medium">
              A verificar configuração do sistema...
            </p>
          </div>
        </div>
      );
    }

    // 3.2. Primeiro Arranque: Nenhum administrador existe -> Formulário de Setup
    if (adminNeedsSetup === true) {
      return (
        <div className="min-h-screen w-full bg-surface-container-low/40 flex items-center justify-center p-4 text-on-surface">
          <div className="max-w-md w-full bg-surface-container-lowest p-6 rounded-[10px] shadow-2xl border border-surface-container space-y-4 animate-fade-in">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-[10px] bg-primary text-on-primary mx-auto flex items-center justify-center shadow-lg shadow-primary/25">
                <AppIcon name="admin_panel_settings" className="text-[32px]" />
              </div>
              <span className="inline-block px-3 py-1 rounded-full bg-primary-fixed text-primary font-bold text-[10.5px] uppercase tracking-wider">
                Primeiro Arranque · Configuração Inicial
              </span>
              <h2 className="text-[20px] font-black text-on-surface tracking-tight">
                Criar Administrador Padrão
              </h2>
              <p className="text-[12px] text-on-surface-variant leading-relaxed">
                Nenhum administrador detectado na base de dados. Crie a conta principal com acesso total ao painel de gestão do FinTrack.
              </p>
            </div>

            <form onSubmit={handleAdminSetupSubmit} className="space-y-3 pt-1">
              <div>
                <label className="text-[11px] font-bold text-on-surface block mb-1">
                  Nome Completo
                </label>
                <input
                  className="w-full h-10 px-3 rounded-[10px] bg-surface-container text-on-surface text-[12px] placeholder:text-outline focus:outline-none focus:ring-1 focus:ring-primary/40"
                  onChange={(e) => setSetupName(e.target.value)}
                  placeholder="ex: Joswil Admin"
                  required
                  type="text"
                  value={setupName}
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-on-surface block mb-1">
                  E-mail
                </label>
                <input
                  className="w-full h-10 px-3 rounded-[10px] bg-surface-container text-on-surface text-[12px] placeholder:text-outline focus:outline-none focus:ring-1 focus:ring-primary/40"
                  onChange={(e) => setSetupEmail(e.target.value)}
                  placeholder="admin@fintrack.co.mz"
                  required
                  type="email"
                  value={setupEmail}
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-on-surface block mb-1">
                  Número de Telefone (Moçambique)
                </label>
                <input
                  className="w-full h-10 px-3 rounded-[10px] bg-surface-container text-on-surface text-[12px] placeholder:text-outline focus:outline-none focus:ring-1 focus:ring-primary/40"
                  onChange={(e) => setSetupPhone(e.target.value)}
                  placeholder="+258 84 936 2797"
                  required
                  type="text"
                  value={setupPhone}
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-on-surface block mb-1">
                  Senha (mínimo 6 caracteres)
                </label>
                <input
                  className="w-full h-10 px-3 rounded-[10px] bg-surface-container text-on-surface text-[12px] placeholder:text-outline focus:outline-none focus:ring-1 focus:ring-primary/40"
                  minLength={6}
                  onChange={(e) => setSetupPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  type="password"
                  value={setupPassword}
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-on-surface block mb-1">
                  Confirmar Senha
                </label>
                <input
                  className="w-full h-10 px-3 rounded-[10px] bg-surface-container text-on-surface text-[12px] placeholder:text-outline focus:outline-none focus:ring-1 focus:ring-primary/40"
                  minLength={6}
                  onChange={(e) => setSetupConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  type="password"
                  value={setupConfirmPassword}
                />
              </div>

              <div className="space-y-2 pt-2">
                <button
                  className="w-full h-11 rounded-[10px] bg-primary text-on-primary font-bold text-[13px] flex items-center justify-center gap-2 cursor-pointer shadow-sm hover:bg-primary-container disabled:opacity-60"
                  disabled={isSubmittingSetup}
                  type="submit"
                >
                  <AppIcon name="security" className="text-[18px]" />
                  <span>{isSubmittingSetup ? 'A configurar...' : 'Criar Administrador & Aceder'}</span>
                </button>
                <button
                  className="w-full h-9 rounded-[10px] bg-surface-container hover:bg-surface-container-high text-on-surface font-semibold text-[12px] flex items-center justify-center gap-1.5 cursor-pointer"
                  onClick={() => navigateTo('landing')}
                  type="button"
                >
                  <AppIcon name="public" className="text-[16px] text-primary" />
                  <span>Voltar à Página Pública</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      );
    }

    // 3.3. Não autenticado como Administrador -> Formulário Direto de Login com Número e Senha
    if (!isAuthenticated || !authToken || !currentUser) {
      return (
        <div className="min-h-screen w-full bg-surface-container-low/40 flex items-center justify-center p-4 text-on-surface">
          <div className="max-w-md w-full bg-surface-container-lowest p-6 rounded-[10px] shadow-2xl border border-surface-container text-center space-y-4 animate-fade-in">
            <div className="w-14 h-14 rounded-[10px] bg-primary text-on-primary mx-auto flex items-center justify-center shadow-lg shadow-primary/25">
              <AppIcon name="admin_panel_settings" className="text-[32px]" />
            </div>
            <div className="space-y-1">
              <span className="inline-block px-3 py-1 rounded-full bg-primary-fixed text-primary font-bold text-[10.5px] uppercase tracking-wider">
                Painel Administrativo SaaS
              </span>
              <h2 className="text-[20px] font-black text-on-surface tracking-tight">
                Iniciar Sessão Admin
              </h2>
              <p className="text-[12px] text-on-surface-variant leading-relaxed">
                Inicie sessão com o seu número de telefone e senha para aceder à gestão do FinTrack.
              </p>
            </div>

            <form onSubmit={handleAdminDirectLogin} className="space-y-3 pt-1 text-left">
              <div>
                <label className="text-[11px] font-bold text-on-surface block mb-1">
                  Número de Telefone (Moçambique)
                </label>
                <input
                  className="w-full h-10 px-3 rounded-[10px] bg-surface-container text-on-surface text-[12px] placeholder:text-outline focus:outline-none focus:ring-1 focus:ring-primary/40"
                  onChange={(e) => setAdminLoginPhone(e.target.value)}
                  placeholder="+258 84 000 0000"
                  required
                  type="text"
                  value={adminLoginPhone}
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-on-surface block mb-1">
                  Senha
                </label>
                <input
                  className="w-full h-10 px-3 rounded-[10px] bg-surface-container text-on-surface text-[12px] placeholder:text-outline focus:outline-none focus:ring-1 focus:ring-primary/40"
                  onChange={(e) => setAdminLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  type="password"
                  value={adminLoginPassword}
                />
              </div>

              <div className="space-y-2 pt-2">
                <button
                  className="w-full h-11 rounded-[10px] bg-primary text-on-primary font-bold text-[13px] flex items-center justify-center gap-2 cursor-pointer shadow-sm hover:bg-primary-container disabled:opacity-60"
                  disabled={isSubmittingAdminLogin}
                  type="submit"
                >
                  <AppIcon name="login" className="text-[18px]" />
                  <span>{isSubmittingAdminLogin ? 'A verificar...' : 'Entrar no Painel Admin'}</span>
                </button>
                <button
                  className="w-full h-9 rounded-[10px] bg-surface-container hover:bg-surface-container-high text-on-surface font-semibold text-[12px] flex items-center justify-center gap-1.5 cursor-pointer"
                  onClick={() => navigateTo('landing')}
                  type="button"
                >
                  <AppIcon name="public" className="text-[16px] text-primary" />
                  <span>Voltar à Página Pública</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      );
    }

    // 3.4. Autenticado mas sem perfil de administrador -> Erro 403
    if (!currentUser?.isAdmin && !currentUser?.isDemo) {
      return (
        <div className="min-h-screen w-full bg-surface-container-low/40 flex items-center justify-center p-4 text-on-surface">
          <div className="max-w-md w-full bg-surface-container-lowest p-6 rounded-[10px] shadow-xl border border-error/25 text-center space-y-4">
            <div className="w-14 h-14 rounded-[10px] bg-error-container text-on-error-container mx-auto flex items-center justify-center">
              <AppIcon name="lock" className="text-[30px]" />
            </div>
            <div className="space-y-1">
              <span className="px-2.5 py-0.5 rounded-full bg-error-container text-on-error-container font-mono text-[11px] font-bold">
                Erro 403 · Acesso Não Autorizado
              </span>
              <h2 className="text-[19px] font-bold text-on-surface pt-2">Área Administrativa Restrita</h2>
            </div>
            <p className="text-[13px] text-on-surface-variant leading-relaxed">
              A sua conta ({currentUser?.email || currentUser?.phone}) não possui permissões administrativas na plataforma FinTrack.
            </p>
            <div className="space-y-2 pt-2">
              <button
                className="w-full h-11 rounded-[10px] bg-primary text-on-primary font-bold text-[13.5px] flex items-center justify-center gap-2 cursor-pointer shadow-sm hover:bg-primary-container"
                onClick={() => navigateTo('dashboard-inicio')}
                type="button"
              >
                <AppIcon name="dashboard" className="text-[19px]" />
                <span>Voltar ao Meu Painel Financeiro (/app)</span>
              </button>
              <button
                className="w-full h-10 rounded-[10px] bg-surface-container hover:bg-surface-container-high text-on-surface font-semibold text-[12.5px] flex items-center justify-center gap-1.5 cursor-pointer"
                onClick={handleLogout}
                type="button"
              >
                <AppIcon name="logout" className="text-[17px] text-error" />
                <span>Terminar Sessão e Trocar de Conta</span>
              </button>
              <button
                className="w-full h-9 rounded-[10px] bg-surface-container hover:bg-surface-container-high text-on-surface font-semibold text-[12px] flex items-center justify-center gap-1.5 cursor-pointer"
                onClick={() => navigateTo('landing')}
                type="button"
              >
                <AppIcon name="public" className="text-[16px] text-primary" />
                <span>Voltar à Página Pública</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="h-screen w-full flex flex-col text-on-surface overflow-hidden">
        <AdminScreen
          authToken={authToken}
          currency={currency}
          currentUser={currentUser}
          onLogout={handleLogout}
          onNavigateToLanding={() => navigateTo('landing')}
          onNotify={showToast}
        />
        {toastMsg && (
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-inverse-surface text-inverse-on-surface px-4 py-2.5 rounded-[10px] shadow-lg text-[13px] font-medium flex items-center gap-2 animate-fade-in pointer-events-none">
            <AppIcon name="info" className="text-[17px] text-primary" />
            <span>{toastMsg}</span>
          </div>
        )}
      </div>
    );
  }

  // 4. ÁREA DO APLICATIVO DO CLIENTE (/app/*): Requer Login e Utilizador Não-Admin
  if (currentUser?.isAdmin) {
    navigateTo('admin', true);
    return null;
  }

  if (!isAuthenticated || !authToken || !currentUser) {
    navigateTo('login', true);
    return null;
  }

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen md:h-screen md:overflow-hidden w-full bg-surface-container-low/40 flex flex-col md:flex-row text-on-surface">
      {/* Desktop Permanent Sidebar */}
      {isAuthenticated && currentUser && (
        <Sidebar
          activeScreen={activeScreen}
          currency={currency}
          hasCriticalAlert={hasCriticalAlert}
          onChangeCurrency={handleChangeCurrency}
          onInstallApp={handleInstallApp}
          onLogout={handleLogout}
          onNavigate={navigateTo}
          onOpenNewTransaction={() => handleOpenNewTransaction('expense')}
          onOpenNotifications={() => setNotificationsOpen(true)}
          onOpenPricing={() => setPricingModalOpen(true)}
          subscriptionPlan={currentPlan}
          unreadNotificationsCount={totalUnreadNotifications}
          user={currentUser}
        />
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen md:min-h-0 md:h-screen md:overflow-hidden relative bg-surface">
        {/* Mobile Fixed Top Header */}
        {isAuthenticated && currentUser && (
          <Header
            avatarUrl={currentUser.avatarDataUrl}
            balanceAlertStatus={balanceAlertStatus}
            currency={currency}
            desktop={false}
            festiveThemeEnabled={Boolean(platformSettings?.festiveThemeEnabled)}
            hasCriticalAlert={hasCriticalAlert}
            now={nowTick}
            onBack={() =>
              navigateTo(
                previousScreen === 'login' || previousScreen === 'perfil'
                  ? 'dashboard-inicio'
                  : previousScreen
              )
            }
            onChangeCurrency={handleChangeCurrency}
            onOpenNotifications={() => setNotificationsOpen(true)}
            onOpenPricing={() => setPricingModalOpen(true)}
            onOpenProfile={() => navigateTo('perfil')}
            screen={activeScreen}
            subscriptionPlan={currentPlan}
            isAdmin={Boolean(currentUser.isAdmin)}
            unreadNotificationsCount={totalUnreadNotifications}
            userName={currentUser.name}
          />
        )}

        {/* Desktop Sticky Header */}
        {isAuthenticated && currentUser && (
          <Header
            avatarUrl={currentUser.avatarDataUrl}
            balanceAlertStatus={balanceAlertStatus}
            currency={currency}
            desktop={true}
            festiveThemeEnabled={Boolean(platformSettings?.festiveThemeEnabled)}
            hasCriticalAlert={hasCriticalAlert}
            isBalanceHidden={isBalanceHidden}
            now={nowTick}
            onBack={() => navigateTo('dashboard-inicio')}
            onChangeCurrency={handleChangeCurrency}
            onOpenManual={() => navigateTo('manual')}
            onOpenNotifications={() => setNotificationsOpen(true)}
            onOpenPricing={() => setPricingModalOpen(true)}
            onOpenProfile={() => navigateTo('perfil')}
            onOpenWalletSync={handleOpenWalletSync}
            onQuickIncome={() => handleOpenNewTransaction('income')}
            onToggleBalanceHidden={() => setIsBalanceHidden((v) => !v)}
            screen={activeScreen}
            subscriptionPlan={currentPlan}
            isAdmin={Boolean(currentUser.isAdmin)}
            unreadNotificationsCount={totalUnreadNotifications}
            userName={currentUser.name}
          />
        )}

        <main className="flex-1 w-full max-w-[440px] md:max-w-none mx-auto md:mx-0 flex flex-col md:overflow-y-auto pt-18 md:pt-6 px-3 md:px-6 lg:px-8 pb-24 md:pb-8">
          <div className="w-full flex flex-col">
          {/* Período de Teste de 7 Dias & Alerta de Expiração */}
          {isAuthenticated && (
            <TrialCountdownBanner
              subscription={subscription}
              isAdmin={Boolean(currentUser?.isAdmin)}
              onOpenPricing={() => setPricingModalOpen(true)}
            />
          )}

          {/* Comunicados Oficiais Globais em Tempo Real */}
          {isAuthenticated && (
            <AnnouncementBanner
              announcements={announcements}
              dismissedIds={dismissedAnnouncements}
              onDismiss={handleDismissAnnouncement}
              onOpenPricing={() => setPricingModalOpen(true)}
              onOpenSupport={() => navigateTo('perfil')}
            />
          )}

          {/* Dicas Contextuais (Tips) */}
          {isAuthenticated && (
            <ContextualTipCard
              dismissedTipIds={dismissedTipIds}
              onDismissTip={handleDismissTip}
              onOpenManualSection={handleOpenManualSection}
              screen={activeScreen}
            />
          )}

          {isAuthenticated && activeScreen === 'dashboard-inicio' && (
            <DashboardScreen
              alertSettings={alertSettings}
              currency={currency}
              isBalanceHidden={isBalanceHidden}
              now={nowTick}
              onEditTransaction={handleEditTransaction}
              onExportCSV={handleExportCSV}
              onNavigate={navigateTo}
              onNotify={showToast}
              onOpenNewTransaction={handleOpenNewTransaction}
              onOpenNotifications={() => setNotificationsOpen(true)}
              onOpenWalletSync={handleOpenWalletSync}
              onToggleHideBalance={() => setIsBalanceHidden((v) => !v)}
              onToggleStatus={handleToggleTransactionStatus}
              transactions={transactions}
              wallets={wallets}
            />
          )}

          {isAuthenticated && activeScreen === 'transacoes' && (
            <TransactionsScreen
              currency={currency}
              customCategories={customCategories}
              isBalanceHidden={isBalanceHidden}
              onDeleteTransaction={handleDeleteTransaction}
              onEditTransaction={handleEditTransaction}
              onOpenNew={() => handleOpenNewTransaction('expense')}
              onRequestConfirm={requestConfirm}
              onToggleStatus={handleToggleTransactionStatus}
              transactions={transactions}
            />
          )}

          {isAuthenticated && activeScreen === 'orcamentos' && (
            <BudgetsScreen
              budgets={liveBudgets}
              currency={currency}
              customCategories={customCategories.expense}
              debts={debts}
              goals={goals}
              isBalanceHidden={isBalanceHidden}
              onAddBudget={handleAddBudget}
              onAddCustomCategory={(name) => handleAddCustomCategory('expense', name)}
              onAddDebt={handleAddDebt}
              onAddGoal={handleAddGoal}
              onContributeGoal={handleContributeGoal}
              onDeleteBudget={handleDeleteBudget}
              onDeleteDebt={handleDeleteDebt}
              onDeleteGoal={handleDeleteGoal}
              onNotify={showToast}
              onPayDebtInstallment={handlePayDebtInstallment}
              onRequestConfirm={requestConfirm}
              onUpdateBudget={handleUpdateBudget}
            />
          )}

          {isAuthenticated && activeScreen === 'notas' && (
            <NotesScreen
              currency={currency}
              expenseCategories={customCategories.expense}
              notes={notes}
              onAddNote={(draft) => {
                const nowIso = new Date().toISOString();
                const created: UserNoteItem = {
                  ...draft,
                  id: makeEntityId('note'),
                  createdAt: nowIso,
                  updatedAt: nowIso,
                };
                setNotes((prev) => [created, ...prev]);
                showToast(
                  draft.kind === 'shopping'
                    ? 'Lista de compras criada!'
                    : 'Nota guardada!'
                );
              }}
              onConvertListToExpense={(note, amount, account, category) => {
                const txId = makeEntityId('tx');
                const newTx: Transaction = {
                  id: txId,
                  type: 'expense',
                  description: `Compras: ${note.title}`,
                  amount,
                  category,
                  date: toLocalISODate(new Date()),
                  account,
                  status: 'completed',
                  notes: `Gerado a partir da lista (${note.items.length} itens)`,
                };
                setTransactions((prev) => [newTx, ...prev]);
                setNotes((prev) =>
                  prev.map((n) =>
                    n.id === note.id
                      ? { ...n, convertedTxId: txId, updatedAt: new Date().toISOString() }
                      : n
                  )
                );
                showToast(`Despesa de ${formatMoney(amount, currency)} lançada em ${account}!`);
              }}
              onDeleteNote={(id) => {
                setNotes((prev) => prev.filter((n) => n.id !== id));
                showToast('Registo removido.');
              }}
              onUpdateNote={(id, patch) => {
                setNotes((prev) =>
                  prev.map((n) =>
                    n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n
                  )
                );
              }}
              wallets={wallets}
            />
          )}

          {isAuthenticated && activeScreen === 'relatorios' && currentUser && (
            <ReportsScreen
              currency={currency}
              isBalanceHidden={isBalanceHidden}
              onNavigate={navigateTo}
              onNotify={showToast}
              transactions={transactions}
              userName={currentUser.name}
              userPhone={currentUser.phone}
            />
          )}

          {isAuthenticated && activeScreen === 'perfil' && currentUser && authToken && (
            <ProfileScreen
              authToken={authToken}
              currency={currency}
              onChangeCurrency={handleChangeCurrency}
              onInstallApp={handleInstallApp}
              onChangePassword={handleChangePassword}
              onLogout={handleLogout}
              onNavigate={navigateTo}
              onNotify={showToast}
              onOpenPricing={() => setPricingModalOpen(true)}
              onRequestConfirm={requestConfirm}
              onResetTips={handleResetTips}
              onUpdateProfile={handleUpdateProfile}
              onWorkspaceRestored={applyWorkspace}
              subscription={subscription}
              user={currentUser}
            />
          )}
          </div>
        </main>

        {isAuthenticated && currentUser && (
          <BottomNav
            activeScreen={activeScreen}
            avatarUrl={currentUser.avatarDataUrl}
            onNavigate={navigateTo}
            onOpenNewTransaction={() => handleOpenNewTransaction('expense')}
            userName={currentUser.name}
          />
        )}

        {isAuthenticated && (
          <>
            <TransactionModal
              budgets={liveBudgets}
              currency={currency}
              customCategories={customCategories}
              editingTransaction={editingTx}
              initialType={txModalType}
              isOpen={txModalOpen}
              onAddCustomCategory={handleAddCustomCategory}
              onClose={() => {
                setTxModalOpen(false);
                setEditingTx(null);
              }}
              onRequestConfirm={requestConfirm}
              onSave={handleSaveTransaction}
            />

            <NotificationsModal
              alertSettings={alertSettings}
              alerts={realTimeAlerts}
              announcements={announcements}
              currency={currency}
              isBalanceHidden={isBalanceHidden}
              isOpen={notificationsOpen}
              netBalanceBase={summary.netBalance}
              onClose={() => setNotificationsOpen(false)}
              onMarkAlertRead={handleMarkAlertRead}
              onMarkAllRead={handleMarkAllAlertsRead}
              onNavigate={navigateTo}
              onRequestConfirm={requestConfirm}
              onUpdateAlertSettings={handleUpdateAlertSettings}
              readSignatures={readAlertSignatures}
            />

            <WalletSyncModal
              currency={currency}
              existingTransactions={transactions}
              isOpen={walletSyncModalOpen}
              now={nowTick}
              onClose={() => setWalletSyncModalOpen(false)}
              onNotify={showToast}
              onSaveWallets={handleSaveWallets}
              onSyncTransactions={handleSyncWalletTransactions}
              wallets={wallets}
            />
          </>
        )}

        <ConfirmDialog request={confirmRequest} onClose={() => setConfirmRequest(null)} />

        {/* Mandatory Alert Modal for Incomplete/Invalid Address (e.g. legacy "134d") */}
        {isAuthenticated && currentUser && !currentUser.isAdmin && !isValidAddressText(currentUser.address || '') && (
          <div
            aria-labelledby="mandatory-address-title"
            aria-modal="true"
            className="fixed inset-0 z-[65] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
            role="dialog"
          >
            <div className="w-full max-w-md bg-surface-container-lowest rounded-[10px] p-5 sm:p-6 shadow-2xl border border-amber-300 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-[10px] bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                  <AppIcon name="warning" className="text-[22px]" />
                </div>
                <div className="min-w-0">
                  <h3
                    className="text-[16px] font-black text-on-surface"
                    id="mandatory-address-title"
                  >
                    Atualização Obrigatória do Cadastro
                  </h3>
                  <p className="text-[12px] text-on-surface-variant mt-0.5 leading-relaxed">
                    Para continuar a utilizar a sua conta com segurança, preencha os novos campos de localização abaixo.
                  </p>
                </div>
              </div>

              <form
                className="space-y-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const prov = requiredAddressProvince.trim();
                  const detail = requiredAddressDetail.trim();
                  if (!prov) {
                    setRequiredAddressError('Selecione a sua Província ou Cidade.');
                    return;
                  }
                  if (!isValidAddressText(detail)) {
                    setRequiredAddressError(
                      'Informe um Bairro ou Rua válido (ex: Bairro Polana, Av. 24 de Julho — mínimo 5 caracteres e letras reais).'
                    );
                    return;
                  }
                  setRequiredAddressError(null);
                  setIsSavingRequiredAddress(true);
                  try {
                    await handleUpdateProfile({
                      address: formatStructuredAddress(detail, prov),
                    });
                    setRequiredAddressProvince('');
                    setRequiredAddressDetail('');
                    showToast('Endereço atualizado com sucesso!');
                  } catch (err) {
                    setRequiredAddressError(
                      err instanceof Error ? err.message : 'Não foi possível guardar o endereço.'
                    );
                  } finally {
                    setIsSavingRequiredAddress(false);
                  }
                }}
              >
                <div className="space-y-1">
                  <label
                    className="text-[12px] font-semibold text-on-surface-variant block"
                    htmlFor="mandatoryProvince"
                  >
                    Província / Cidade *
                  </label>
                  <select
                    className="w-full h-11 px-3 rounded-[10px] bg-surface-container-low text-on-surface text-[13px] border border-surface-container focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer"
                    id="mandatoryProvince"
                    onChange={(e) => setRequiredAddressProvince(e.target.value)}
                    required
                    value={requiredAddressProvince}
                  >
                    <option value="">Selecione a província...</option>
                    {MOZAMBIQUE_PROVINCES.map((prov) => (
                      <option key={prov} value={prov}>
                        {prov}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label
                    className="text-[12px] font-semibold text-on-surface-variant block"
                    htmlFor="mandatoryAddressDetail"
                  >
                    Bairro / Rua *
                  </label>
                  <div className="relative flex items-center">
                    <AppIcon name="location_on" className="absolute left-3 text-outline text-[18px] pointer-events-none" />
                    <input
                      autoComplete="street-address"
                      className="w-full h-11 pl-10 pr-3 rounded-[10px] bg-surface-container-low text-on-surface text-[13px] border border-surface-container placeholder:text-outline focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary/30"
                      id="mandatoryAddressDetail"
                      onChange={(e) => setRequiredAddressDetail(e.target.value)}
                      placeholder="Ex: Bairro Polana, Av. 24 de Julho"
                      required
                      type="text"
                      value={requiredAddressDetail}
                    />
                  </div>
                </div>

                {requiredAddressError && (
                  <div className="p-2.5 rounded-[10px] bg-error-container text-on-error-container text-[11.5px] font-semibold break-words">
                    {requiredAddressError}
                  </div>
                )}

                <button
                  className="w-full h-11 rounded-[10px] bg-primary hover:bg-primary-container text-on-primary text-[13px] font-bold transition-all shadow-md cursor-pointer disabled:opacity-60"
                  disabled={isSavingRequiredAddress}
                  type="submit"
                >
                  {isSavingRequiredAddress ? 'A guardar...' : 'Guardar Endereço e Continuar'}
                </button>
              </form>
            </div>
          </div>
        )}

        <PricingModal
          authToken={authToken}
          currentSubscription={subscription}
          currency={currency}
          hasUsedTrial={isTrialExpired}
          initialBillingCycle={pendingCheckoutCycle ?? 'monthly'}
          isOpen={pricingModalOpen}
          onClose={() => {
            setPricingModalOpen(false);
            setPendingCheckoutCycle(null);
          }}
          onNotify={showToast}
          onSubscriptionUpdated={(updated) => setSubscription(updated)}
          platformSettings={platformSettings}
        />

        <FestiveEffects enabled={Boolean(platformSettings?.festiveThemeEnabled)} />

        {isAuthenticated && currentUser && !currentUser.isAdmin && (
          <>
            <button
              aria-label="Abrir mensagens e suporte FinTrack"
              className="fixed bottom-20 md:bottom-6 right-4 z-40 h-11 px-4 rounded-full bg-primary hover:bg-primary-container text-on-primary shadow-xl flex items-center gap-2 text-[12.5px] font-bold cursor-pointer transition-transform active:scale-95"
              onClick={() => setSupportInboxOpen(true)}
              type="button"
            >
              <AppIcon name="chat" className="text-[18px]" />
              <span>Suporte</span>
              {supportUnreadCount > 0 && (
                <span className="min-w-5 h-5 px-1.5 rounded-full bg-rose-600 text-white text-[10.5px] font-black flex items-center justify-center">
                  {supportUnreadCount}
                </span>
              )}
            </button>

            <SupportInboxModal
              isOpen={supportInboxOpen}
              messages={supportMessages}
              onClose={() => setSupportInboxOpen(false)}
              onMarkRead={() => {
                if (!authToken) return;
                setSupportUnreadCount(0);
                prevSupportUnreadRef.current = 0;
                messagesApi.markRead(authToken).catch(() => {});
              }}
              onSendMessage={async (text) => {
                if (!authToken) return;
                const res = await messagesApi.send(authToken, { body: text });
                if (res.ok && res.message) {
                  setSupportMessages((prev) => [...prev, res.message]);
                }
              }}
            />
          </>
        )}

        {/* Toast Notification Box */}
        {toastMsg && (
          <div
            aria-live="polite"
            className="fixed bottom-24 left-1/2 -translate-x-1/2 w-max max-w-[calc(100vw-2rem)] sm:max-w-lg bg-inverse-surface text-inverse-on-surface px-4 py-2.5 rounded-[10px] font-label-sm text-label-sm shadow-xl flex items-center gap-2.5 z-[70] text-center leading-snug animate-toast-enter"
            role="status"
          >
            <AppIcon name="verified" className="text-secondary text-[18px] shrink-0" />
            <span>{toastMsg}</span>
          </div>
        )}
      </div>
    </div>
    </MotionConfig>
  );
}
