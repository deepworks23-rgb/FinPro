import { useMemo, useState, type FormEvent } from 'react';
import { AppIcon } from './AppIcon';
import type {
  CurrencyCode,
  MobileWallet,
  MobileWalletProvider,
  Transaction,
} from '../types/finance';
import { formatMoney } from '../utils/finance';

function makeWalletEntityId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}
import {
  parseMobileMoneySmsBatch,
  type ParsedMobileMoneySms,
} from '../utils/mobileMoneyParser';

interface WalletSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  wallets: MobileWallet[];
  existingTransactions: Transaction[];
  currency: CurrencyCode;
  now?: Date;
  onSaveWallets: (nextWallets: MobileWallet[]) => void;
  onSyncTransactions: (
    newTransactions: Transaction[],
    updatedWallets: MobileWallet[]
  ) => void;
  onNotify: (msg: string) => void;
}

const PROVIDERS: Array<{ id: MobileWalletProvider; label: string; hint: string }> = [
  { id: 'M-Pesa', label: 'M-Pesa (Vodacom)', hint: 'Ex: 84 / 85 123 4567' },
  { id: 'e-Mola', label: 'e-Mola (Movitel)', hint: 'Ex: 86 / 87 123 4567' },
  { id: 'mKesh', label: 'mKesh (Tmcel)', hint: 'Ex: 82 / 83 123 4567' },
];

export function WalletSyncModal({
  isOpen,
  onClose,
  wallets,
  existingTransactions,
  currency,
  now = new Date(),
  onSaveWallets,
  onSyncTransactions,
  onNotify,
}: WalletSyncModalProps) {
  const [activeTab, setActiveTab] = useState<'sms' | 'wallets'>('sms');
  const [smsText, setSmsText] = useState('');

  // Form para vincular / atualizar carteira
  const [provider, setProvider] = useState<MobileWalletProvider>('M-Pesa');
  const [phone, setPhone] = useState('');
  const [balanceInput, setBalanceInput] = useState('');

  const existingRefs = useMemo(() => {
    const refs = new Set<string>();
    for (const tx of existingTransactions) {
      if (tx.reference && tx.reference.trim()) {
        refs.add(tx.reference.trim().toUpperCase());
      }
    }
    return refs;
  }, [existingTransactions]);

  const parsedItems = useMemo(
    () => (smsText.trim() ? parseMobileMoneySmsBatch(smsText, now) : []),
    [smsText, now]
  );

  const itemsWithStatus = useMemo(() => {
    return parsedItems.map((item) => {
      const isDuplicate = Boolean(item.reference && existingRefs.has(item.reference.toUpperCase()));
      return { ...item, isDuplicate };
    });
  }, [parsedItems, existingRefs]);

  const newItemsCount = itemsWithStatus.filter((i) => !i.isDuplicate).length;

  if (!isOpen) return null;

  const handleConfirmSmsSync = () => {
    const fresh = itemsWithStatus.filter((i) => !i.isDuplicate);
    if (fresh.length === 0) {
      onNotify('Nenhum SMS novo vÃƒÂ¡lido encontrado para sincronizar.');
      return;
    }

    const createdTxs: Transaction[] = fresh.map((item: ParsedMobileMoneySms) => ({
      id: makeWalletEntityId('tx'),
      type: item.type,
      description: item.description,
      amount: item.fee > 0 && item.type === 'expense' ? item.amount + item.fee : item.amount,
      category: item.category,
      date: item.date,
      time: item.time,
      account: item.provider,
      status: 'completed',
      paymentMethod: item.provider,
      reference: item.reference || undefined,
      notes:
        item.fee > 0
          ? `Sincronizado via SMS ${item.provider} (Taxa: ${item.fee.toFixed(2)} MT)`
          : `Sincronizado via SMS ${item.provider}`,
    }));

    // Atualizar ou criar carteiras mÃƒÂ³veis com base nos SMS importados
    const nextWallets = [...wallets];
    const nowIso = now.toISOString();

    for (const item of fresh) {
      const idx = nextWallets.findIndex((w) => w.provider === item.provider);
      const delta = item.type === 'income' ? item.amount : -(item.amount + item.fee);

      if (idx >= 0) {
        const current = nextWallets[idx];
        nextWallets[idx] = {
          ...current,
          balance:
            item.walletBalanceAfter !== null
              ? item.walletBalanceAfter
              : Math.max(0, Math.round((current.balance + delta) * 100) / 100),
          lastSyncedAt: nowIso,
          lastSmsReference: item.reference || current.lastSmsReference,
        };
      } else {
        nextWallets.push({
          id: makeWalletEntityId('wal'),
          provider: item.provider,
          phone: '',
          balance:
            item.walletBalanceAfter !== null
              ? item.walletBalanceAfter
              : Math.max(0, item.type === 'income' ? item.amount : 0),
          lastSyncedAt: nowIso,
          lastSmsReference: item.reference || undefined,
        });
      }
    }

    onSyncTransactions(createdTxs, nextWallets);
    setSmsText('');
    onClose();
  };

  const handleSaveWalletSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numericBalance = Number.parseFloat(balanceInput.replace(',', '.'));
    if (!Number.isFinite(numericBalance) || numericBalance < 0) {
      onNotify('Informe um saldo inicial vÃƒÂ¡lido (ex: 2500.00).');
      return;
    }

    const nowIso = now.toISOString();
    const existingIdx = wallets.findIndex((w) => w.provider === provider);
    const nextWallets = [...wallets];

    if (existingIdx >= 0) {
      nextWallets[existingIdx] = {
        ...nextWallets[existingIdx],
        phone: phone.trim() || nextWallets[existingIdx].phone,
        balance: Math.round(numericBalance * 100) / 100,
        lastSyncedAt: nowIso,
      };
      onNotify(`Carteira ${provider} atualizada!`);
    } else {
      nextWallets.push({
        id: makeWalletEntityId('wal'),
        provider,
        phone: phone.trim(),
        balance: Math.round(numericBalance * 100) / 100,
        lastSyncedAt: nowIso,
      });
      onNotify(`Carteira ${provider} vinculada com sucesso!`);
    }

    onSaveWallets(nextWallets);
    setPhone('');
    setBalanceInput('');
  };

  const handleRemoveWallet = (id: string) => {
    onSaveWallets(wallets.filter((w) => w.id !== id));
    onNotify('Carteira removida.');
  };

  return (
    <div
      aria-labelledby="wallet-sync-modal-title"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-sm overflow-y-auto animate-fade-in"
      role="dialog"
    >
      <div className="w-full max-w-2xl bg-surface-container-lowest rounded-[10px] p-5 sm:p-6 shadow-2xl flex flex-col max-h-[92vh] overflow-y-auto space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-surface-container pb-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary-fixed text-primary text-[10.5px] font-bold uppercase tracking-wider mb-1">
              <AppIcon name="account_balance_wallet" className="text-[13px]" /> Carteiras MÃƒÂ³veis
            </div>
            <h2
              className="text-[18px] sm:text-[20px] font-bold text-on-surface tracking-tight"
              id="wallet-sync-modal-title"
            >
              Sincronizar M-Pesa & e-Mola
            </h2>
            <p className="text-[12px] text-on-surface-variant mt-0.5">
              Cole os SMS de confirmaÃƒÂ§ÃƒÂ£o recebidos para atualizar o saldo real e registar transaÃƒÂ§ÃƒÂµes automaticamente.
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

        {/* Tabs */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-[10px] bg-surface-container-low">
          <button
            className={`h-9 rounded-[10px] text-[12.5px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'sms'
                ? 'bg-primary text-on-primary shadow-xs'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
            onClick={() => setActiveTab('sms')}
            type="button"
          >
            <AppIcon name="sms" className="text-[16px]" />
            <span>Importar SMS</span>
          </button>
          <button
            className={`h-9 rounded-[10px] text-[12.5px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'wallets'
                ? 'bg-primary text-on-primary shadow-xs'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
            onClick={() => setActiveTab('wallets')}
            type="button"
          >
            <AppIcon name="wallet" className="text-[16px]" />
            <span>Minhas Carteiras ({wallets.length})</span>
          </button>
        </div>

        {activeTab === 'sms' ? (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label
                className="text-[12px] font-semibold text-on-surface block"
                htmlFor="sms-paste-input"
              >
                Cole 1 ou mais SMS do M-Pesa / e-Mola
              </label>
              <textarea
                className="w-full min-h-[115px] p-3 rounded-[10px] bg-surface-container-low border border-surface-container text-on-surface text-[12.5px] leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary/30 resize-y"
                id="sms-paste-input"
                onChange={(e) => setSmsText(e.target.value)}
                placeholder="Ex: Confirmado. Transferiste 500,00MT para 849876543 - CARLOS. Taxa: 10,00MT. O teu novo saldo M-Pesa e 2.740,00MT. Ref: DA12ABC345"
                value={smsText}
              />
            </div>

            {itemsWithStatus.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11.5px] font-bold text-on-surface-variant">
                  <span>PrÃƒÂ©-visualizaÃƒÂ§ÃƒÂ£o ({newItemsCount} novos)</span>
                  {itemsWithStatus.some((i) => i.isDuplicate) && (
                    <span className="text-amber-700">
                      Duplicados por referÃƒÂªncia serÃƒÂ£o ignorados
                    </span>
                  )}
                </div>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {itemsWithStatus.map((item) => (
                    <div
                      className={`p-3 rounded-[10px] border text-[12px] flex items-center justify-between gap-3 ${
                        item.isDuplicate
                          ? 'bg-surface-container/50 border-surface-container opacity-60'
                          : 'bg-surface-container-low border-primary/20'
                      }`}
                      key={item.id}
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              item.provider === 'e-Mola'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-rose-100 text-rose-900'
                            }`}
                          >
                            {item.provider}
                          </span>
                          <span className="font-bold text-on-surface truncate">
                            {item.description}
                          </span>
                          {item.isDuplicate && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 text-[10px] font-bold">
                              JÃƒÂ¡ registado
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-on-surface-variant flex items-center gap-2 flex-wrap">
                          <span>{item.category}</span>
                          {item.reference && <span className="font-mono">Ref: {item.reference}</span>}
                          {item.walletBalanceAfter !== null && (
                            <span className="text-primary font-semibold">
                              Saldo carteira: {formatMoney(item.walletBalanceAfter, currency)}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span
                          className={`font-bold tabular-nums ${
                            item.type === 'income' ? 'text-secondary' : 'text-tertiary'
                          }`}
                        >
                          {item.type === 'income' ? '+' : '-'}
                          {formatMoney(item.amount + (item.type === 'expense' ? item.fee : 0), currency)}
                        </span>
                        {item.fee > 0 && (
                          <span className="block text-[10px] text-on-surface-variant">
                            inclui taxa {formatMoney(item.fee, currency)}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-surface-container">
              <button
                className="h-10 px-4 rounded-[10px] bg-surface-container text-on-surface text-[12.5px] font-semibold hover:bg-surface-container-high cursor-pointer"
                onClick={onClose}
                type="button"
              >
                Cancelar
              </button>
              <button
                className="h-10 px-5 rounded-[10px] bg-primary text-on-primary text-[12.5px] font-bold hover:bg-primary-container disabled:opacity-40 cursor-pointer flex items-center gap-1.5 shadow-sm"
                disabled={newItemsCount === 0}
                onClick={handleConfirmSmsSync}
                type="button"
              >
                <AppIcon name="sync" className="text-[16px]" />
                <span>Confirmar e Sincronizar ({newItemsCount})</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Lista de carteiras vinculadas */}
            {wallets.length > 0 ? (
              <div className="space-y-2">
                {wallets.map((w) => (
                  <div
                    className="p-3 rounded-[10px] bg-surface-container-low border border-surface-container flex items-center justify-between gap-3"
                    key={w.id}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[10.5px] font-bold ${
                            w.provider === 'e-Mola'
                              ? 'bg-amber-100 text-amber-900'
                              : w.provider === 'mKesh'
                                ? 'bg-emerald-100 text-emerald-900'
                                : 'bg-rose-100 text-rose-900'
                          }`}
                        >
                          {w.provider}
                        </span>
                        {w.phone && (
                          <span className="text-[12px] text-on-surface-variant font-mono">
                            {w.phone}
                          </span>
                        )}
                      </div>
                      <p className="text-[15px] font-extrabold text-on-surface tabular-nums mt-1">
                        {formatMoney(w.balance, currency)}
                      </p>
                    </div>
                    <button
                      aria-label={`Remover carteira ${w.provider}`}
                      className="w-8 h-8 rounded-[10px] bg-error-container/60 text-on-error-container hover:bg-error-container flex items-center justify-center cursor-pointer"
                      onClick={() => handleRemoveWallet(w.id)}
                      type="button"
                    >
                      <AppIcon name="delete" className="text-[17px]" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-[10px] bg-surface-container-low text-center text-[12px] text-on-surface-variant">
                Nenhuma carteira mÃƒÂ³vel vinculada ainda. Adicione abaixo ou importe um SMS.
              </div>
            )}

            {/* FormulÃƒÂ¡rio para vincular / atualizar saldo */}
            <form
              className="p-3.5 rounded-[10px] bg-surface-container-low/70 border border-surface-container space-y-3"
              onSubmit={handleSaveWalletSubmit}
            >
              <h3 className="text-[13px] font-bold text-on-surface">
                Vincular ou Ajustar Saldo da Carteira
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="text-[11px] font-semibold text-on-surface-variant block mb-1">
                    Operadora
                  </label>
                  <select
                    className="w-full h-10 px-2.5 rounded-[10px] bg-surface-container-lowest border border-surface-container text-on-surface text-[12.5px] focus:outline-none focus:ring-2 focus:ring-primary/25"
                    onChange={(e) => setProvider(e.target.value as MobileWalletProvider)}
                    value={provider}
                  >
                    {PROVIDERS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-on-surface-variant block mb-1">
                    NÃ‚Âº TelemÃƒÂ³vel (opcional)
                  </label>
                  <input
                    className="w-full h-10 px-2.5 rounded-[10px] bg-surface-container-lowest border border-surface-container text-on-surface text-[12.5px] focus:outline-none focus:ring-2 focus:ring-primary/25"
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={PROVIDERS.find((p) => p.id === provider)?.hint}
                    type="tel"
                    value={phone}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-on-surface-variant block mb-1">
                    Saldo Atual (MT)
                  </label>
                  <input
                    className="w-full h-10 px-2.5 rounded-[10px] bg-surface-container-lowest border border-surface-container text-on-surface text-[12.5px] focus:outline-none focus:ring-2 focus:ring-primary/25"
                    min="0"
                    onChange={(e) => setBalanceInput(e.target.value)}
                    placeholder="Ex: 2500.00"
                    required
                    step="0.01"
                    type="number"
                    value={balanceInput}
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  className="h-9 px-4 rounded-[10px] bg-primary text-on-primary text-[12px] font-bold hover:bg-primary-container cursor-pointer"
                  type="submit"
                >
                  Guardar Carteira
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
