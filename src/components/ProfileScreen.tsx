import { AppIcon } from './AppIcon';
import { AvatarCropModal } from './AvatarCropModal';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { authApi, backupsApi } from '../services/api';
import { isValidAddressText } from '../utils/address';
import type {
  AppScreen,
  CurrencyCode,
  SupportTicket,
  UserProfile,
  UserSubscription,
  UserWorkspacePayload,
  WorkspaceBackupItem,
} from '../types/finance';
import {
  getEffectivePlan,
  getUserInitials,
  isValidEmail,
  isValidPhoneMZ,
  SAAS_PLAN_LIMITS,
} from '../utils/finance';
import type { ConfirmDialogRequest } from './ConfirmDialog';

interface ProfileScreenProps {
  user: UserProfile;
  authToken: string;
  currency: CurrencyCode;
  onChangeCurrency: (next: CurrencyCode) => void;
  onUpdateProfile: (updates: {
    name?: string;
    phone?: string;
    email?: string;
    address?: string;
    avatarDataUrl?: string;
    currency?: CurrencyCode;
  }) => Promise<void>;
  onChangePassword: (payload: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) => Promise<void>;
  onLogout: () => Promise<void>;
  onRequestConfirm: (req: ConfirmDialogRequest) => void;
  onNotify: (msg: string) => void;
  subscription?: UserSubscription | null;
  onOpenPricing?: () => void;
  onInstallApp?: () => void;
  onNavigate?: (screen: AppScreen) => void;
  onResetTips?: () => void;
  onWorkspaceRestored?: (ws: UserWorkspacePayload) => void;
}

export function ProfileScreen({
  user,
  authToken,
  currency,
  subscription,
  onOpenPricing,
  onInstallApp,
  onChangeCurrency,
  onUpdateProfile,
  onChangePassword,
  onLogout,
  onRequestConfirm,
  onNotify,
  onNavigate,
  onResetTips,
  onWorkspaceRestored,
}: ProfileScreenProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const backupFileInputRef = useRef<HTMLInputElement>(null);

  // Profile fields
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone);
  const [email, setEmail] = useState(user.email);
  const [address, setAddress] = useState(user.address);
  const [avatarPreview, setAvatarPreview] = useState(user.avatarDataUrl);
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);
  const [savingCrop, setSavingCrop] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Pro-Only Backups State
  const effectivePlan = getEffectivePlan(subscription, Boolean(user.isAdmin));
  const canUseBackups = Boolean(user.isAdmin || SAAS_PLAN_LIMITS[effectivePlan].canUseBackups);
  const [backups, setBackups] = useState<WorkspaceBackupItem[]>([]);
  const [loadingBackups, setLoadingBackups] = useState(false);
  const [creatingBackup, setCreatingBackup] = useState(false);

  // Reset All Data Modal State (Free & Pro, password required)
  const [resetDataModalOpen, setResetDataModalOpen] = useState(false);
  const [resetPassword, setResetPassword] = useState('');
  const [resetDataError, setResetDataError] = useState<string | null>(null);
  const [resettingData, setResettingData] = useState(false);

  const handleResetWorkspaceSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setResetDataError(null);
    if (!resetPassword.trim()) {
      setResetDataError('Informe a sua senha atual para confirmar.');
      return;
    }
    setResettingData(true);
    try {
      const res = await authApi.resetWorkspace(authToken, resetPassword);
      onWorkspaceRestored?.(res.workspace);
      setResetDataModalOpen(false);
      setResetPassword('');
      onNotify(res.message || 'Todos os dados foram zerados com sucesso.');
    } catch (err) {
      setResetDataError(
        err instanceof Error ? err.message : 'Senha incorreta ou erro ao zerar os dados.'
      );
    } finally {
      setResettingData(false);
    }
  };

  useEffect(() => {
    if (!canUseBackups || !authToken) return;
    let active = true;
    setLoadingBackups(true);
    backupsApi
      .list(authToken)
      .then((res) => {
        if (active) setBackups(res.backups ?? []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingBackups(false);
      });
    return () => {
      active = false;
    };
  }, [canUseBackups, authToken]);

  const handleCreateBackup = async () => {
    setCreatingBackup(true);
    try {
      const res = await backupsApi.create(authToken, 'Backup Manual');
      setBackups((prev) => [res.backup, ...prev].slice(0, 15));
      onNotify('Backup na nuvem criado com sucesso!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao criar backup.');
    } finally {
      setCreatingBackup(false);
    }
  };

  const handleDownloadBackup = async (backupId: string) => {
    try {
      const res = await backupsApi.download(authToken, backupId);
      const exportPayload =
        res.export ??
        (res.snapshot
          ? {
              version: 1,
              app: 'FinTrack',
              exportedAt: new Date().toISOString(),
              label: res.backup?.label ?? 'Backup FinTrack',
              workspace: res.snapshot,
            }
          : null);
      if (!exportPayload || !exportPayload.workspace) {
        onNotify('Não foi possível gerar o ficheiro de backup.');
        return;
      }
      const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fintrack-backup-${backupId}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotify('Ficheiro de backup (.json) descarregado!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao descarregar backup.');
    }
  };

  const handleRestoreCloudBackup = (bkp: WorkspaceBackupItem) => {
    onRequestConfirm({
      variant: 'warning',
      icon: 'restore',
      title: 'Restaurar Backup na Nuvem?',
      message: 'Os dados atuais serão substituídos exatamente pelo conteúdo deste backup.',
      details: `${bkp.label} · ${bkp.transactionsCount} transações · ${bkp.budgetsCount} orçamentos`,
      confirmLabel: 'Sim, Restaurar',
      cancelLabel: 'Cancelar',
      onConfirm: async () => {
        try {
          const res = await backupsApi.restoreCloud(authToken, bkp.id);
          onWorkspaceRestored?.(res.workspace);
          onNotify(res.message || 'Backup restaurado com sucesso!');
        } catch (err) {
          onNotify(err instanceof Error ? err.message : 'Erro ao restaurar backup.');
        }
      },
    });
  };

  const handleDeleteCloudBackup = (bkp: WorkspaceBackupItem) => {
    onRequestConfirm({
      variant: 'danger',
      icon: 'delete_forever',
      title: 'Apagar Backup?',
      message: 'Deseja eliminar este snapshot da nuvem?',
      details: bkp.label,
      confirmLabel: 'Apagar',
      cancelLabel: 'Cancelar',
      onConfirm: async () => {
        try {
          await backupsApi.remove(authToken, bkp.id);
          setBackups((prev) => prev.filter((item) => item.id !== bkp.id));
          onNotify('Backup removido.');
        } catch {
          onNotify('Erro ao remover backup.');
        }
      },
    });
  };

  const handleImportBackupFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = (await file.text()).trim();
      if (!text || text === 'undefined') {
        onNotify('Ficheiro de backup vazio ou corrompido. Descarregue um novo ficheiro .json.');
        return;
      }
      const parsed = JSON.parse(text) as {
        workspace?: UserWorkspacePayload;
        snapshot?: UserWorkspacePayload;
      } & Partial<UserWorkspacePayload>;
      const wsPayload =
        parsed.workspace ??
        parsed.snapshot ??
        (Array.isArray(parsed.transactions) ? (parsed as UserWorkspacePayload) : null);
      if (!wsPayload || !Array.isArray(wsPayload.transactions)) {
        onNotify('Ficheiro de backup inválido.');
        return;
      }
      const res = await backupsApi.restoreFile(authToken, wsPayload);
      onWorkspaceRestored?.(res.workspace);
      onNotify(res.message || 'Backup restaurado a partir do ficheiro!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Não foi possível ler o ficheiro .json.');
    }
  };

  // Password fields
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  // Support modal
  const [supportOpen, setSupportOpen] = useState(false);
  const [supportSubject, setSupportSubject] = useState('');
  const [supportCategory, setSupportCategory] = useState('Conta e Acesso');
  const [supportChannel, setSupportChannel] = useState('WhatsApp');
  const [supportMessage, setSupportMessage] = useState('');
  const [supportError, setSupportError] = useState<string | null>(null);
  const [sendingSupport, setSendingSupport] = useState(false);
  const [recentTickets, setRecentTickets] = useState<SupportTicket[]>([]);

  useEffect(() => {
    setName(user.name);
    setPhone(user.phone);
    setEmail(user.email);
    setAddress(user.address);
    setAvatarPreview(user.avatarDataUrl);
    setAvatarLoadError(false);
  }, [user]);

  useEffect(() => {
    if (!supportOpen) return;
    authApi
      .listSupportTickets(authToken)
      .then((res) => setRecentTickets(res.tickets))
      .catch(() => {});
  }, [supportOpen, authToken]);

  const handlePhotoSelected = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type)) {
      onNotify('Escolha uma foto PNG, JPG ou WebP.');
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => onNotify('Não foi possível ler o ficheiro selecionado.');
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCropImageSrc(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCroppedPhoto = async (croppedDataUrl: string) => {
    setSavingCrop(true);
    try {
      await onUpdateProfile({ avatarDataUrl: croppedDataUrl });
      setAvatarLoadError(false);
      setAvatarPreview(croppedDataUrl);
      setCropImageSrc(null);
      onNotify('Foto de perfil atualizada!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao guardar foto.');
    } finally {
      setSavingCrop(false);
    }
  };

  const handleRemovePhoto = () => {
    onRequestConfirm({
      variant: 'warning',
      icon: 'no_photography',
      title: 'Remover Foto de Perfil?',
      message: 'A foto atual será removida e substituída pelas suas iniciais.',
      confirmLabel: 'Sim, Remover',
      cancelLabel: 'Voltar',
      onConfirm: async () => {
        try {
          await onUpdateProfile({ avatarDataUrl: '' });
          setAvatarPreview('');
          onNotify('Foto de perfil removida.');
        } catch (err) {
          onNotify(err instanceof Error ? err.message : 'Erro ao remover foto.');
        }
      },
    });
  };

  const handleSaveProfileSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const trimmedEmail = email.trim();
    const trimmedAddress = address.trim();

    if (trimmedName.length < 2) {
      setProfileError('Informe o seu nome completo (mínimo 2 caracteres).');
      return;
    }
    if (!isValidPhoneMZ(trimmedPhone)) {
      setProfileError('Informe um número de telemóvel válido (mínimo 9 dígitos).');
      return;
    }
    if (trimmedEmail && !isValidEmail(trimmedEmail)) {
      setProfileError('O e-mail informado não é válido.');
      return;
    }
    if (!isValidAddressText(trimmedAddress)) {
      setProfileError('Informe um endereço válido (ex: Bairro Polana, Maputo Cidade), com pelo menos 5 caracteres e letras reais.');
      return;
    }

    setProfileError(null);
    onRequestConfirm({
      variant: 'primary',
      icon: 'person',
      title: 'Guardar Dados do Perfil?',
      message: 'Deseja atualizar as suas informações pessoais e preferências?',
      details: `${trimmedName} · ${trimmedPhone}`,
      confirmLabel: 'Sim, Guardar',
      cancelLabel: 'Voltar',
      onConfirm: async () => {
        setSavingProfile(true);
        try {
          await onUpdateProfile({
            name: trimmedName,
            phone: trimmedPhone,
            email: trimmedEmail,
            address: trimmedAddress,
            currency,
          });
          onNotify('Dados do perfil atualizados!');
        } catch (err) {
          setProfileError(err instanceof Error ? err.message : 'Erro ao atualizar perfil.');
        } finally {
          setSavingProfile(false);
        }
      },
    });
  };

  const handlePasswordSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (user.hasPassword && !currentPassword) {
      setPasswordError('Informe a sua senha atual.');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError('A nova senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('A nova senha e a confirmação não coincidem.');
      return;
    }

    setPasswordError(null);
    onRequestConfirm({
      variant: 'warning',
      icon: 'lock_reset',
      title: 'Alterar Senha de Acesso?',
      message: 'Passará a utilizar a nova senha nos próximos inícios de sessão.',
      confirmLabel: 'Sim, Alterar',
      cancelLabel: 'Voltar',
      onConfirm: async () => {
        setSavingPassword(true);
        try {
          await onChangePassword({
            currentPassword,
            newPassword,
            confirmPassword,
          });
          setCurrentPassword('');
          setNewPassword('');
          setConfirmPassword('');
          onNotify('Senha alterada com sucesso!');
        } catch (err) {
          setPasswordError(err instanceof Error ? err.message : 'Erro ao alterar senha.');
        } finally {
          setSavingPassword(false);
        }
      },
    });
  };

  const handleSupportSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (supportSubject.trim().length < 3) {
      setSupportError('Informe um assunto com pelo menos 3 caracteres.');
      return;
    }
    if (supportMessage.trim().length < 8) {
      setSupportError('Escreva a sua mensagem com pelo menos 8 caracteres.');
      return;
    }

    setSupportError(null);
    onRequestConfirm({
      variant: 'primary',
      icon: 'support_agent',
      title: 'Enviar Pedido ao Suporte?',
      message: 'A nossa equipa de Moçambique receberá a sua solicitação.',
      details: `${supportCategory} · Via ${supportChannel}`,
      confirmLabel: 'Sim, Enviar',
      cancelLabel: 'Voltar',
      onConfirm: async () => {
        setSendingSupport(true);
        try {
          const res = await authApi.submitSupportTicket(authToken, {
            subject: supportSubject.trim(),
            category: supportCategory,
            contactChannel: supportChannel,
            message: supportMessage.trim(),
          });
          setRecentTickets((prev) => [res.ticket, ...prev]);
          setSupportSubject('');
          setSupportMessage('');
          onNotify(`Pedido enviado! Protocolo ${res.ticket.code}`);
        } catch (err) {
          setSupportError(err instanceof Error ? err.message : 'Erro ao enviar pedido.');
        } finally {
          setSendingSupport(false);
        }
      },
    });
  };

  const initials = getUserInitials(user.name);
  const showPhoto = Boolean(avatarPreview) && !avatarLoadError;

  return (
    <div className="flex flex-col w-full space-y-4 pb-4">
      {/* Top Profile Identity & Photo Upload Card */}
      <section className="p-3.5 rounded-[10px] bg-surface-container-lowest shadow-sm flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <div className="relative shrink-0">
            <div className="w-16 h-16 rounded-full overflow-hidden ring-2 ring-primary/20 bg-primary-fixed text-primary flex items-center justify-center font-bold text-[20px]">
              {showPhoto ? (
                <img
                  alt={user.name}
                  className="w-full h-full object-cover"
                  onError={() => setAvatarLoadError(true)}
                  referrerPolicy="no-referrer"
                  src={avatarPreview}
                />
              ) : (
                <span>{initials}</span>
              )}
            </div>
            <button
              aria-label="Carregar foto de perfil"
              className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-md hover:bg-primary-container cursor-pointer"
              onClick={() => fileInputRef.current?.click()}
              type="button"
            >
              <AppIcon name="photo_camera" className="text-[15px]" />
            </button>
          </div>

          <div className="min-w-0 flex-1 space-y-0.5">
            <h2 className="text-[16px] font-bold text-on-surface leading-snug break-words">
              {user.name}
            </h2>
            <p className="text-[12px] text-on-surface-variant break-words">
              {user.phone}
              {user.email ? ` · ${user.email}` : ''}
            </p>
            <p className="text-[11px] text-primary font-semibold">
              Conta Pessoal Verificada
            </p>
          </div>
        </div>

        <input
          ref={fileInputRef}
          accept="image/png,image/jpeg,image/webp"
          aria-label="Selecionar ficheiro de foto de perfil"
          className="hidden"
          id="profilePhotoInput"
          onChange={handlePhotoSelected}
          type="file"
        />

        <div className="flex items-center gap-2 pt-0.5">
          <button
            className="flex-1 h-10 rounded-[10px] bg-primary-fixed text-primary text-[12.5px] font-semibold flex items-center justify-center gap-1.5 hover:bg-primary-fixed-dim/50 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
            onClick={() => fileInputRef.current?.click()}
            type="button"
          >
            <AppIcon name="upload" className="text-[18px]" />
            <span>Carregar Foto</span>
          </button>
          {showPhoto && (
            <button
              className="h-10 px-3 rounded-[10px] bg-surface-container text-on-surface-variant text-[12.5px] font-semibold flex items-center justify-center gap-1 hover:bg-error-container hover:text-tertiary transition-colors cursor-pointer whitespace-nowrap"
              onClick={handleRemovePhoto}
              type="button"
            >
              <AppIcon name="delete" className="text-[17px]" />
              <span>Remover</span>
            </button>
          )}
        </div>
      </section>

      {/* SaaS Subscription Card */}
      <section className="p-3.5 rounded-[10px] bg-surface-container-lowest shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border border-primary/20">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-[10px] bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <AppIcon name="workspace_premium" className="text-[26px]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[14.5px] font-bold text-on-surface">
                Plano{' '}
                {subscription?.status === 'active' && subscription.plan === 'business'
                  ? 'FinPro Negócios'
                  : subscription?.status === 'active' && subscription.plan === 'pro'
                    ? 'FinPro Pessoal'
                    : 'Gratuito'}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                  subscription?.status === 'past_due' || subscription?.isTrialExpired
                    ? 'bg-error-container text-on-error-container'
                    : subscription?.status === 'pending_approval'
                      ? 'bg-amber-100 text-amber-900'
                      : subscription?.status === 'active' && subscription?.plan === 'business'
                        ? 'bg-amber-100 text-amber-900'
                        : subscription?.status === 'active' && subscription?.plan === 'pro'
                          ? 'bg-primary-fixed text-primary'
                          : 'bg-primary-fixed/60 text-primary'
                }`}
              >
                {subscription?.status === 'past_due' || subscription?.isTrialExpired
                  ? 'Expirado'
                  : subscription?.status === 'pending_approval'
                    ? 'Em Análise'
                    : subscription?.status === 'active' && (subscription.plan === 'pro' || subscription.plan === 'business')
                      ? 'Ativo'
                      : 'Teste 7 Dias'}
              </span>
            </div>
            <p className="text-[11.5px] text-on-surface-variant mt-0.5">
              {subscription?.status === 'pending_approval'
                ? `Pedido para ${
                    (subscription.pendingPlan ?? subscription.plan) === 'business'
                      ? 'FinPro Negócios'
                      : 'FinPro Pessoal'
                  } (${subscription.paymentMethod?.toUpperCase()} Ref: ${subscription.paymentReference}) aguarda aprovação do administrador.`
                : subscription?.status === 'past_due' || subscription?.isTrialExpired
                  ? 'Período de teste de 7 dias expirado. Ative um plano pago para continuar.'
                  : subscription?.status !== 'active' || subscription?.plan === 'free'
                    ? 'Período de teste único de 7 dias (até 25 lançamentos). Faça upgrade para lançamentos ilimitados.'
                    : `Cobrança ${subscription?.billingCycle === 'yearly' ? 'Anual (-10% OFF)' : 'Mensal'} via ${subscription?.paymentMethod?.toUpperCase() ?? 'M-Pesa'}.`}
            </p>
          </div>
        </div>

        <button
          className="h-10 px-4 rounded-[10px] bg-primary hover:bg-primary-container text-on-primary text-[12.5px] font-semibold transition-all cursor-pointer shadow-sm shrink-0 whitespace-nowrap self-stretch sm:self-auto flex items-center justify-center gap-1.5"
          onClick={onOpenPricing}
          type="button"
        >
          <AppIcon name="stars" className="text-[17px]" />
          <span>{subscription?.plan === 'free' ? 'Fazer Upgrade PRO' : 'Gerir Plano'}</span>
        </button>
      </section>

      {/* Linha Responsiva: Dados do Perfil & Segurança */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Dados Pessoais & Configurações */}
        <section className="p-3.5 rounded-[10px] bg-surface-container-lowest shadow-sm space-y-3">
        <div className="flex items-center gap-2 border-b border-surface-container pb-2">
          <AppIcon name="manage_accounts" className="text-primary text-[20px]" />
          <h3 className="text-[14.5px] font-bold text-on-surface">Dados do Perfil</h3>
        </div>

        {profileError && (
          <div
            className="p-2.5 rounded-[10px] bg-error-container text-on-error-container text-[12px] font-medium flex items-center gap-2"
            role="alert"
          >
            <AppIcon name="error" className="text-[17px] shrink-0" />
            <span>{profileError}</span>
          </div>
        )}

        <form className="space-y-2.5" onSubmit={handleSaveProfileSubmit}>
          <div className="space-y-1">
            <label className="text-[12px] font-semibold text-on-surface-variant block" htmlFor="pfName">
              Nome Completo *
            </label>
            <input
              className="w-full h-10 px-3 rounded-[10px] bg-surface-container-low text-on-surface text-[13.5px] focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary/30"
              id="pfName"
              onChange={(e) => setName(e.target.value)}
              required
              type="text"
              value={name}
            />
          </div>

          <div className="space-y-1">
            <label className="text-[12px] font-semibold text-on-surface-variant block" htmlFor="pfPhone">
              Número de Telemóvel *
            </label>
            <input
              className="w-full h-10 px-3 rounded-[10px] bg-surface-container-low text-on-surface text-[13.5px] focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary/30"
              id="pfPhone"
              onChange={(e) => setPhone(e.target.value)}
              required
              type="tel"
              value={phone}
            />
          </div>

          <div className="space-y-1">
            <label
              className="text-[12px] font-semibold text-on-surface-variant flex items-center justify-between"
              htmlFor="pfEmail"
            >
              <span>E-mail</span>
              <span className="text-[11px] font-normal text-outline">Opcional</span>
            </label>
            <input
              className="w-full h-10 px-3 rounded-[10px] bg-surface-container-low text-on-surface text-[13.5px] placeholder:text-outline focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary/30"
              id="pfEmail"
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Opcional"
              type="email"
              value={email}
            />
          </div>

          <div className="space-y-1">
            <label
              className="text-[12px] font-semibold text-on-surface-variant block"
              htmlFor="pfAddress"
            >
              Endereço *
            </label>
            <input
              className="w-full h-10 px-3 rounded-[10px] bg-surface-container-low text-on-surface text-[13.5px] focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary/30"
              id="pfAddress"
              onChange={(e) => setAddress(e.target.value)}
              required
              type="text"
              value={address}
            />
          </div>

          <div className="space-y-1">
            <label
              className="text-[12px] font-semibold text-on-surface-variant block"
              htmlFor="pfCurrency"
            >
              Moeda Padrão
            </label>
            <select
              className="w-full h-10 px-3 rounded-[10px] bg-surface-container-low text-on-surface text-[13.5px] focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer"
              id="pfCurrency"
              onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
              value={currency}
            >
              <option value="MZN">MZN — Metical Moçambicano</option>
              <option value="USD">USD — Dólar Americano</option>
            </select>
          </div>

          <button
            className="w-full h-11 rounded-[10px] bg-primary text-on-primary text-[13.5px] font-semibold flex items-center justify-center gap-2 shadow-md shadow-primary/20 hover:bg-primary-container active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
            disabled={savingProfile}
            type="submit"
          >
            <AppIcon name="save" className="text-[19px]" />
            <span>{savingProfile ? 'A guardar...' : 'Guardar Dados do Perfil'}</span>
          </button>
        </form>
      </section>

      {/* Segurança & Alteração de Senha */}
      <section className="p-3.5 rounded-[10px] bg-surface-container-lowest shadow-sm space-y-3">
        <div className="flex items-center gap-2 border-b border-surface-container pb-2">
          <AppIcon name="lock" className="text-primary text-[20px]" />
          <h3 className="text-[14.5px] font-bold text-on-surface">Segurança e Senha</h3>
        </div>

        {passwordError && (
          <div
            className="p-2.5 rounded-[10px] bg-error-container text-on-error-container text-[12px] font-medium flex items-center gap-2"
            role="alert"
          >
            <AppIcon name="error" className="text-[17px] shrink-0" />
            <span>{passwordError}</span>
          </div>
        )}

        <form className="space-y-2.5" onSubmit={handlePasswordSubmit}>
          {user.hasPassword && (
            <div className="space-y-1">
              <label
                className="text-[12px] font-semibold text-on-surface-variant block"
                htmlFor="pfCurrentPassword"
              >
                Senha Atual
              </label>
              <div className="relative flex items-center">
                <input
                  autoComplete="current-password"
                  className="w-full h-10 pl-3 pr-10 rounded-[10px] bg-surface-container-low text-on-surface text-[13.5px] focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary/30"
                  id="pfCurrentPassword"
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Digite a senha atual"
                  type={showCurrentPwd ? 'text' : 'password'}
                  value={currentPassword}
                />
                <button
                  aria-label="Mostrar senha atual"
                  className="absolute right-1.5 w-8 h-8 flex items-center justify-center rounded-[10px] text-outline hover:text-on-surface cursor-pointer"
                  onClick={() => setShowCurrentPwd((v) => !v)}
                  type="button"
                >
                  <AppIcon name={showCurrentPwd ? 'visibility_off' : 'visibility'} className="text-[18px]" />
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label
                className="text-[12px] font-semibold text-on-surface-variant block"
                htmlFor="pfNewPassword"
              >
                Nova Senha
              </label>
              <div className="relative flex items-center">
                <input
                  autoComplete="new-password"
                  className="w-full h-10 pl-3 pr-10 rounded-[10px] bg-surface-container-low text-on-surface text-[13.5px] focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary/30"
                  id="pfNewPassword"
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mín. 6 caracteres"
                  type={showNewPwd ? 'text' : 'password'}
                  value={newPassword}
                />
                <button
                  aria-label="Mostrar nova senha"
                  className="absolute right-1.5 w-8 h-8 flex items-center justify-center rounded-[10px] text-outline hover:text-on-surface cursor-pointer"
                  onClick={() => setShowNewPwd((v) => !v)}
                  type="button"
                >
                  <AppIcon name={showNewPwd ? 'visibility_off' : 'visibility'} className="text-[18px]" />
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label
                className="text-[12px] font-semibold text-on-surface-variant block"
                htmlFor="pfConfirmNewPassword"
              >
                Confirmar Nova Senha
              </label>
              <input
                autoComplete="new-password"
                className="w-full h-10 px-3 rounded-[10px] bg-surface-container-low text-on-surface text-[13.5px] focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary/30"
                id="pfConfirmNewPassword"
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repita a nova senha"
                type={showNewPwd ? 'text' : 'password'}
                value={confirmPassword}
              />
            </div>
          </div>

          <button
            className="w-full h-10 rounded-[10px] bg-surface-container-high text-primary text-[13px] font-semibold flex items-center justify-center gap-2 hover:bg-primary-fixed active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
            disabled={savingPassword}
            type="submit"
          >
            <AppIcon name="key" className="text-[18px]" />
            <span>{savingPassword ? 'A alterar...' : 'Alterar Senha'}</span>
          </button>
        </form>
      </section>
    </div>

    {/* Linha Responsiva: Suporte & Sessão */}
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Suporte ao Cliente */}
      <section className="p-3.5 rounded-[10px] bg-surface-container-lowest shadow-sm space-y-2.5 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-[10px] bg-secondary-container/70 text-secondary flex items-center justify-center shrink-0">
              <AppIcon name="support_agent" className="text-[21px]" />
            </div>
            <div className="min-w-0">
              <h3 className="text-[14.5px] font-bold text-on-surface leading-tight">
                Suporte FinTrack
              </h3>
              <p className="text-[11.5px] text-on-surface-variant leading-snug">
                Precisa de ajuda com a sua conta ou registos?
              </p>
            </div>
          </div>
        </div>

        <button
          className="w-full h-11 rounded-[10px] bg-secondary text-on-secondary text-[13.5px] font-semibold flex items-center justify-center gap-2 shadow-sm hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer"
          onClick={() => setSupportOpen(true)}
          type="button"
        >
          <AppIcon name="headset_mic" className="text-[19px]" />
          <span>Contactar Suporte</span>
        </button>
      </section>

      {/* Atalhos Rápidos & Administração do SaaS */}
      <section className="p-3.5 rounded-[10px] bg-surface-container-lowest shadow-sm space-y-3">
        <div className="flex items-center gap-2 border-b border-surface-container pb-2">
          <AppIcon name="settings_suggest" className="text-primary text-[20px]" />
          <h3 className="text-[14.5px] font-bold text-on-surface">Plataforma & Navegação</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {(user.isAdmin || user.isDemo) && (
            <button
              className="w-full h-11 px-3 rounded-[10px] bg-primary-fixed/50 hover:bg-primary-fixed text-primary text-[13px] font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer border border-primary/20"
              onClick={() => onNavigate?.('admin')}
              type="button"
            >
              <AppIcon name="admin_panel_settings" className="text-[19px]" />
              <span>Painel Admin SaaS</span>
            </button>
          )}

          <button
            className="w-full h-11 px-3 rounded-[10px] bg-primary-fixed/40 hover:bg-primary-fixed text-primary text-[13px] font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            onClick={() => onNavigate?.('manual')}
            type="button"
          >
            <AppIcon name="menu_book" className="text-[19px]" />
            <span>Abrir Manual de Uso Interativo</span>
          </button>

          {onInstallApp && (
            <button
              className="w-full h-11 px-3 rounded-[10px] bg-secondary-container/70 hover:bg-secondary-container text-secondary text-[13px] font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              onClick={onInstallApp}
              type="button"
            >
              <AppIcon name="download" className="text-[19px]" />
              <span>Instalar App no Telemóvel</span>
            </button>
          )}

          {onResetTips && (
            <button
              className="w-full h-10 px-3 rounded-[10px] bg-surface-container-low hover:bg-surface-container text-on-surface text-[12.5px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              onClick={onResetTips}
              type="button"
            >
              <AppIcon name="lightbulb" className="text-[18px] text-primary" />
              <span>Reativar Dicas Contextuais (Tips)</span>
            </button>
          )}
        </div>
      </section>

      {/* Sessão & Manutenção */}
      <section className="p-3.5 rounded-[10px] bg-surface-container-lowest shadow-sm space-y-2.5 flex flex-col justify-between">
        <div>
          <h3 className="text-[14.5px] font-bold text-on-surface leading-tight mb-1">
            Gestão de Sessão & Dados
          </h3>
          <p className="text-[11.5px] text-on-surface-variant">
            Termine a sessão atual ou zere os seus lançamentos, orçamentos e metas (exige senha).
          </p>
        </div>
        <div className="space-y-2">
          <button
            className="w-full h-10 rounded-[10px] bg-surface-container-low hover:bg-error-container/60 text-on-surface hover:text-tertiary text-[12.5px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer border border-surface-container"
            onClick={() => {
              setResetPassword('');
              setResetDataError(null);
              setResetDataModalOpen(true);
            }}
            type="button"
          >
            <AppIcon name="delete_forever" className="text-[18px] text-tertiary" />
            <span>Zerar Todos os Dados</span>
          </button>
          <button
            className="w-full h-11 rounded-[10px] bg-error-container/70 text-tertiary text-[13.5px] font-semibold flex items-center justify-center gap-2 hover:bg-error-container transition-colors cursor-pointer"
            onClick={() =>
              onRequestConfirm({
                variant: 'danger',
                icon: 'logout',
                title: 'Terminar Sessão?',
                message: 'Deseja sair da sua conta FinTrack neste dispositivo?',
                details: `${user.name} · ${user.phone}`,
                confirmLabel: 'Sim, Sair',
                cancelLabel: 'Voltar',
                onConfirm: () => {
                  void onLogout();
                },
              })
            }
            type="button"
          >
            <AppIcon name="logout" className="text-[19px]" />
            <span>Terminar Sessão (Sair)</span>
          </button>
        </div>
      </section>
    </div>

      {/* Backups de Dados na Nuvem & JSON (Exclusivo FinPro Pessoal) */}
      <section className="p-3.5 rounded-[10px] bg-surface-container-lowest shadow-sm space-y-3 border border-surface-container/70">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-surface-container pb-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-[10px] bg-primary-fixed text-primary flex items-center justify-center shrink-0">
              <AppIcon name={canUseBackups ? 'cloud_done' : 'lock'} className="text-[20px]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-[14.5px] font-bold text-on-surface leading-tight">
                  Backups de Dados
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-primary-fixed text-primary text-[10px] font-bold uppercase">
                  FinPro Pessoal
                </span>
              </div>
              <p className="text-[11.5px] text-on-surface-variant">
                Guarde cópias de segurança na nuvem ou em ficheiro .json e restaure em 1 clique.
              </p>
            </div>
          </div>

          {canUseBackups ? (
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <input
                accept=".json,application/json"
                className="hidden"
                onChange={handleImportBackupFile}
                ref={backupFileInputRef}
                type="file"
              />
              <button
                className="h-9 px-3 rounded-[10px] bg-surface-container-low hover:bg-surface-container text-on-surface text-[12px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                onClick={() => backupFileInputRef.current?.click()}
                type="button"
              >
                <AppIcon name="upload" className="text-[16px] text-primary" />
                <span>Restaurar Ficheiro</span>
              </button>
              <button
                className="h-9 px-3.5 rounded-[10px] bg-primary hover:bg-primary-container text-on-primary text-[12px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs disabled:opacity-50"
                disabled={creatingBackup}
                onClick={() => void handleCreateBackup()}
                type="button"
              >
                <AppIcon name="save" className="text-[16px]" />
                <span>{creatingBackup ? 'A guardar...' : 'Criar Backup Agora'}</span>
              </button>
            </div>
          ) : (
            <button
              className="h-9 px-3.5 rounded-[10px] bg-primary hover:bg-primary-container text-on-primary text-[12px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              onClick={onOpenPricing}
              type="button"
            >
              <AppIcon name="stars" className="text-[16px]" />
              <span>Ir para Planos</span>
            </button>
          )}
        </div>

        {!canUseBackups ? (
          <div className="p-3 rounded-[10px] bg-surface-container-low/70 text-[12px] text-on-surface-variant flex items-center gap-2.5">
            <AppIcon name="info" className="text-[18px] text-primary shrink-0" />
            <span>
              Os backups automáticos na nuvem e o restauro por ficheiro .json estão disponíveis exclusivamente no plano{' '}
              <strong className="text-on-surface">FinPro Pessoal</strong>.
            </span>
          </div>
        ) : loadingBackups ? (
          <p className="text-[12px] text-on-surface-variant py-2">A carregar backups na nuvem...</p>
        ) : backups.length === 0 ? (
          <p className="text-[12px] text-on-surface-variant py-2">
            Ainda não criou nenhum backup na nuvem. Clique em &quot;Criar Backup Agora&quot; para guardar uma cópia segura.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {backups.map((bkp) => (
              <div
                className="p-2.5 rounded-[10px] bg-surface-container-low/70 border border-surface-container flex items-center justify-between gap-2"
                key={bkp.id}
              >
                <div className="min-w-0">
                  <div className="text-[12.5px] font-bold text-on-surface truncate">{bkp.label}</div>
                  <div className="text-[11px] text-on-surface-variant">
                    {new Date(bkp.createdAt).toLocaleString('pt-MZ')} · {bkp.transactionsCount} lançamentos · {bkp.budgetsCount} orçamentos
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    aria-label="Descarregar backup JSON"
                    className="w-8 h-8 rounded-[10px] bg-surface-container-lowest hover:bg-surface-container text-on-surface flex items-center justify-center cursor-pointer"
                    onClick={() => void handleDownloadBackup(bkp.id)}
                    title="Descarregar .json"
                    type="button"
                  >
                    <AppIcon name="download" className="text-[16px] text-primary" />
                  </button>
                  <button
                    aria-label="Restaurar backup"
                    className="h-8 px-2.5 rounded-[10px] bg-secondary-container/70 hover:bg-secondary-container text-secondary text-[11px] font-bold cursor-pointer"
                    onClick={() => handleRestoreCloudBackup(bkp)}
                    type="button"
                  >
                    Restaurar
                  </button>
                  <button
                    aria-label="Apagar backup"
                    className="w-8 h-8 rounded-[10px] bg-surface-container-lowest hover:bg-error-container text-on-surface-variant hover:text-tertiary flex items-center justify-center cursor-pointer"
                    onClick={() => handleDeleteCloudBackup(bkp)}
                    title="Apagar"
                    type="button"
                  >
                    <AppIcon name="delete" className="text-[16px]" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

    {/* Reset All Data Modal (requires password, cannot close by clicking outside) */}
      {resetDataModalOpen && (
        <div
          aria-labelledby="resetDataTitle"
          aria-modal="true"
          className="fixed inset-0 z-[70] bg-inverse-surface/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
        >
          <form
            className="w-full max-w-sm bg-surface-container-lowest rounded-[10px] p-4 sm:p-5 shadow-2xl space-y-3"
            onSubmit={handleResetWorkspaceSubmit}
          >
            <div className="flex items-center justify-between gap-2 border-b border-surface-container pb-2.5">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-[10px] bg-error-container text-tertiary flex items-center justify-center shrink-0">
                  <AppIcon name="warning" className="text-[20px]" />
                </div>
                <h3 className="text-[15px] font-bold text-on-surface" id="resetDataTitle">
                  Zerar Todos os Dados
                </h3>
              </div>
              <button
                aria-label="Fechar modal"
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer shrink-0"
                onClick={() => setResetDataModalOpen(false)}
                type="button"
              >
                <AppIcon name="close" className="text-[18px]" />
              </button>
            </div>

            <p className="text-[12px] text-on-surface-variant leading-relaxed">
              Esta ação apaga permanentemente todas as suas <strong>transações, orçamentos, metas, carteiras e categorias personalizadas</strong> no seu painel e no servidor. O seu plano atual e histórico de teste não são alterados.
            </p>

            {resetDataError && (
              <div className="p-2.5 rounded-[10px] bg-error-container text-on-error-container text-[12px] font-medium">
                {resetDataError}
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[12px] font-semibold text-on-surface" htmlFor="resetWorkspacePwd">
                Confirme com a sua senha atual
              </label>
              <input
                autoFocus
                className="w-full h-11 px-3 rounded-[10px] bg-surface-container-low text-on-surface text-[13px] focus:outline-none focus:ring-2 focus:ring-tertiary/30"
                id="resetWorkspacePwd"
                onChange={(e) => setResetPassword(e.target.value)}
                placeholder="Digite a sua senha"
                required
                type="password"
                value={resetPassword}
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                className="flex-1 h-10 rounded-[10px] bg-surface-container hover:bg-surface-container-high text-on-surface text-[12.5px] font-semibold cursor-pointer"
                onClick={() => setResetDataModalOpen(false)}
                type="button"
              >
                Cancelar
              </button>
              <button
                className="flex-1 h-10 rounded-[10px] bg-tertiary text-on-tertiary text-[12.5px] font-bold hover:opacity-90 cursor-pointer disabled:opacity-50"
                disabled={resettingData}
                type="submit"
              >
                {resettingData ? 'A zerar...' : 'Confirmar e Zerar'}
              </button>
            </div>
          </form>
        </div>
      )}

    {/* Support Modal */}
      {supportOpen && (
        <div
          aria-labelledby="supportModalTitle"
          aria-modal="true"
          className="fixed inset-0 z-[65] bg-inverse-surface/45 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
        >
          <div className="w-full max-w-md bg-surface-container-lowest rounded-t-[10px] sm:rounded-[10px] p-4 sm:p-5 shadow-2xl space-y-3 max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-surface-container pb-2.5 shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-[10px] bg-secondary-container text-on-secondary-container flex items-center justify-center">
                  <AppIcon name="support_agent" className="text-[20px]" />
                </div>
                <div>
                  <h3 className="text-[15.5px] font-bold text-on-surface" id="supportModalTitle">
                    Atendimento ao Cliente
                  </h3>
                  <p className="text-[11px] text-on-surface-variant">
                    Maputo · Seg–Sex, 08:00–17:00 CAT
                  </p>
                </div>
              </div>
              <button
                aria-label="Fechar suporte"
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant cursor-pointer"
                onClick={() => setSupportOpen(false)}
                type="button"
              >
                <AppIcon name="close" className="text-[19px]" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-3 pr-0.5 flex-1">
              <div className="grid grid-cols-2 gap-2 text-[11.5px]">
                <div className="p-2.5 rounded-[10px] bg-surface-container-low">
                  <span className="text-on-surface-variant block">WhatsApp Suporte</span>
                  <strong className="text-on-surface tabular-nums">+258 84 000 1234</strong>
                </div>
                <div className="p-2.5 rounded-[10px] bg-surface-container-low">
                  <span className="text-on-surface-variant block">E-mail Oficial</span>
                  <strong className="text-on-surface break-all">suporte@fintrack.co.mz</strong>
                </div>
              </div>

              {supportError && (
                <div
                  className="p-2.5 rounded-[10px] bg-error-container text-on-error-container text-[12px] font-medium"
                  role="alert"
                >
                  {supportError}
                </div>
              )}

              <form className="space-y-2.5" onSubmit={handleSupportSubmit}>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label
                      className="text-[11.5px] font-semibold text-on-surface-variant block"
                      htmlFor="supCat"
                    >
                      Categoria
                    </label>
                    <select
                      className="w-full h-9 px-2.5 rounded-[10px] bg-surface-container-low text-on-surface text-[12.5px] cursor-pointer"
                      id="supCat"
                      onChange={(e) => setSupportCategory(e.target.value)}
                      value={supportCategory}
                    >
                      <option value="Conta e Acesso">Conta e Acesso</option>
                      <option value="Transações & M-Pesa">Transações & M-Pesa</option>
                      <option value="Relatórios PDF/CSV">Relatórios PDF/CSV</option>
                      <option value="Sugestão ou Erro">Sugestão ou Erro</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label
                      className="text-[11.5px] font-semibold text-on-surface-variant block"
                      htmlFor="supChannel"
                    >
                      Responder via
                    </label>
                    <select
                      className="w-full h-9 px-2.5 rounded-[10px] bg-surface-container-low text-on-surface text-[12.5px] cursor-pointer"
                      id="supChannel"
                      onChange={(e) => setSupportChannel(e.target.value)}
                      value={supportChannel}
                    >
                      <option value="WhatsApp">WhatsApp</option>
                      <option value="Chamada Telefónica">Chamada</option>
                      <option value="E-mail">E-mail</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    className="text-[11.5px] font-semibold text-on-surface-variant block"
                    htmlFor="supSubject"
                  >
                    Assunto
                  </label>
                  <input
                    className="w-full h-10 px-3 rounded-[10px] bg-surface-container-low text-on-surface text-[13px] placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/30"
                    id="supSubject"
                    onChange={(e) => setSupportSubject(e.target.value)}
                    placeholder="Ex: Dúvida sobre sincronização de saldo"
                    required
                    type="text"
                    value={supportSubject}
                  />
                </div>

                <div className="space-y-1">
                  <label
                    className="text-[11.5px] font-semibold text-on-surface-variant block"
                    htmlFor="supMessage"
                  >
                    Mensagem
                  </label>
                  <textarea
                    className="w-full min-h-[84px] p-3 rounded-[10px] bg-surface-container-low text-on-surface text-[13px] placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
                    id="supMessage"
                    onChange={(e) => setSupportMessage(e.target.value)}
                    placeholder="Descreva como podemos ajudar..."
                    required
                    value={supportMessage}
                  />
                </div>

                <button
                  className="w-full h-10 rounded-[10px] bg-primary text-on-primary text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  disabled={sendingSupport}
                  type="submit"
                >
                  <AppIcon name="send" className="text-[18px]" />
                  <span>{sendingSupport ? 'A enviar...' : 'Enviar Pedido de Suporte'}</span>
                </button>
              </form>

              {recentTickets.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-surface-container">
                  <span className="text-[11.5px] font-bold text-on-surface block">
                    Pedidos Recentes
                  </span>
                  {recentTickets.slice(0, 3).map((t) => (
                    <div
                      key={t.id}
                      className="p-2 rounded-[10px] bg-surface-container-low flex items-center justify-between gap-2 text-[11.5px]"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-primary block">{t.code}</span>
                        <span className="text-on-surface break-words">{t.subject}</span>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-secondary-container text-on-secondary-container font-semibold text-[10.5px] shrink-0">
                        Aberto
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <AvatarCropModal
        imageSrc={cropImageSrc}
        onCancel={() => {
          if (!savingCrop) setCropImageSrc(null);
        }}
        onSave={handleSaveCroppedPhoto}
        saving={savingCrop}
      />
    </div>
  );
}
