import { AppIcon } from './AppIcon';
import { DateFilterBar } from './DateFilterBar';
import { motion } from 'motion/react';
import { useMemo, useState, type FormEvent } from 'react';
import { CURRENCY_CONFIG, MOZAMBIQUE_ACCOUNTS } from '../data/seed';
import type {
  BudgetCategory,
  CurrencyCode,
  DebtDirection,
  DebtItem,
  FinancialGoal,
} from '../types/finance';
import {
  computeBudgetTotals,
  evaluateBudgetStatus,
  formatMoney,
  getMonthCycleInfo,
} from '../utils/finance';
import type { ConfirmDialogRequest } from './ConfirmDialog';

interface BudgetsScreenProps {
  budgets: BudgetCategory[];
  goals: FinancialGoal[];
  debts?: DebtItem[];
  customCategories?: string[];
  currency: CurrencyCode;
  isBalanceHidden?: boolean;
  onAddBudget: (budget: Omit<BudgetCategory, 'id'>) => void;
  onAddCustomCategory?: (name: string) => void;
  onUpdateBudget: (id: string, updates: Pick<BudgetCategory, 'limit' | 'spent'>) => void;
  onDeleteBudget: (id: string) => void;
  onAddGoal: (goal: Omit<FinancialGoal, 'id'>) => void;
  onContributeGoal: (id: string, addedAmountBase: number) => void;
  onDeleteGoal: (id: string) => void;
  onAddDebt?: (debt: Omit<DebtItem, 'id' | 'paidAmount' | 'status' | 'payments' | 'createdAt'>) => void;
  onPayDebtInstallment?: (
    debtId: string,
    amountBase: number,
    recordTransaction: boolean,
    account: string
  ) => void;
  onDeleteDebt?: (debtId: string) => void;
  onNotify: (msg: string) => void;
  onRequestConfirm: (req: ConfirmDialogRequest) => void;
}

const CUSTOM_CATEGORY_OPTIONS = [
  { value: 'Educação', label: 'Educação e Cursos', icon: 'school' },
  { value: 'Energia & Água', label: 'Energia & Água (EDM/FIPAG)', icon: 'bolt' },
  { value: 'Comunicação', label: 'Comunicação & Dados', icon: 'wifi' },
  { value: 'Vestuário', label: 'Vestuário e Compras', icon: 'checkroom' },
  { value: 'Assinaturas', label: 'Assinaturas e Streaming', icon: 'subscriptions' },
  { value: 'Pets', label: 'Cuidados com Pets', icon: 'pets' },
  { value: 'Alimentação', label: 'Alimentação', icon: 'restaurant' },
  { value: 'Transporte', label: 'Transporte', icon: 'directions_car' },
];

export function BudgetsScreen({
  budgets,
  goals,
  debts = [],
  customCategories = [],
  currency,
  isBalanceHidden = false,
  onAddBudget,
  onAddCustomCategory,
  onUpdateBudget,
  onDeleteBudget,
  onAddGoal,
  onContributeGoal,
  onDeleteGoal,
  onAddDebt,
  onPayDebtInstallment,
  onDeleteDebt,
  onNotify,
  onRequestConfirm,
}: BudgetsScreenProps) {
  const [activeSection, setActiveSection] = useState<'budgets' | 'debts'>('budgets');
  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<BudgetCategory | null>(null);
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [contributingGoal, setContributingGoal] = useState<FinancialGoal | null>(null);
  const [contributionInput, setContributionInput] = useState('');

  // Debts & Loans state
  const [isDebtModalOpen, setIsDebtModalOpen] = useState(false);
  const [debtDirection, setDebtDirection] = useState<DebtDirection>('receivable');
  const [debtPerson, setDebtPerson] = useState('');
  const [debtPhone, setDebtPhone] = useState('');
  const [debtAmount, setDebtAmount] = useState('');
  const [debtDueDate, setDebtDueDate] = useState('');
  const [debtNote, setDebtNote] = useState('');
  const [settlingDebt, setSettlingDebt] = useState<DebtItem | null>(null);
  const [settleAmountInput, setSettleAmountInput] = useState('');
  const [settleRecordTx, setSettleRecordTx] = useState(true);
  const [settleAccount, setSettleAccount] = useState('M-Pesa');

  // Budget form state
  const [selectedCategory, setSelectedCategory] = useState('Educação');
  const [limitInput, setLimitInput] = useState('');
  const [spentInput, setSpentInput] = useState('');
  const [addingBudgetCat, setAddingBudgetCat] = useState(false);
  const [newBudgetCatName, setNewBudgetCatName] = useState('');

  // Goal form state
  const [goalTitle, setGoalTitle] = useState('');
  const [goalCurrent, setGoalCurrent] = useState('');
  const [goalTarget, setGoalTarget] = useState('');

  const cycleInfo = useMemo(() => getMonthCycleInfo(), []);
  const [selectedDay, setSelectedDay] = useState<number | 'all'>('all');
  const [selectedMonth, setSelectedMonth] = useState<number | 'all'>(cycleInfo.monthIndex);
  const [selectedYear, setSelectedYear] = useState<number | 'all'>(cycleInfo.year);
  const budgetYearOptions = useMemo(() => {
    const years: number[] = [];
    for (let y = cycleInfo.year - 2; y <= cycleInfo.year + 2; y++) years.push(y);
    return years.sort((a, b) => b - a);
  }, [cycleInfo.year]);
  const totals = useMemo(() => computeBudgetTotals(budgets), [budgets]);
  const debtSummary = useMemo(() => {
    let totalReceivable = 0;
    let totalPayable = 0;
    let openCount = 0;
    for (const d of debts) {
      if (d.status !== 'settled') {
        openCount += 1;
        const remaining = Math.max(0, d.totalAmount - d.paidAmount);
        if (d.direction === 'receivable') totalReceivable += remaining;
        else totalPayable += remaining;
      }
    }
    return { totalReceivable, totalPayable, openCount };
  }, [debts]);
  const cfg = CURRENCY_CONFIG[currency] ?? CURRENCY_CONFIG.MZN;
  const symbol = cfg.symbol;

  const openNewBudgetModal = () => {
    setEditingBudget(null);
    setSelectedCategory('Educação');
    setLimitInput('');
    setSpentInput('');
    setIsBudgetModalOpen(true);
  };

  const openEditBudgetModal = (b: BudgetCategory) => {
    setEditingBudget(b);
    setSelectedCategory(b.category);
    setLimitInput((b.limit * cfg.rateFromBase).toFixed(2));
    setSpentInput((b.spent * cfg.rateFromBase).toFixed(2));
    setIsBudgetModalOpen(true);
  };

  const handleBudgetSubmit = (e: FormEvent) => {
    e.preventDefault();
    const limitDisplay = parseFloat(limitInput);
    const spentDisplay = parseFloat(spentInput) || 0;
    if (Number.isNaN(limitDisplay) || limitDisplay <= 0) return;

    const limitBase = Math.round((limitDisplay / cfg.rateFromBase) * 100) / 100;
    const spentBase = Math.round((spentDisplay / cfg.rateFromBase) * 100) / 100;
    const categoryName = editingBudget ? editingBudget.category : selectedCategory;

    onRequestConfirm({
      variant: 'primary',
      icon: 'save',
      title: editingBudget ? 'Atualizar Orçamento?' : 'Salvar Novo Orçamento?',
      message: `Deseja guardar este limite mensal para ${categoryName}?`,
      details: `${categoryName} · Limite: ${formatMoney(limitBase, currency)}`,
      confirmLabel: 'Sim, Salvar',
      cancelLabel: 'Voltar',
      onConfirm: () => {
        if (editingBudget) {
          onUpdateBudget(editingBudget.id, { limit: limitBase, spent: spentBase });
        } else {
          const option = CUSTOM_CATEGORY_OPTIONS.find((o) => o.value === selectedCategory);
          onAddBudget({
            category: selectedCategory,
            limit: limitBase,
            spent: spentBase,
            icon: option?.icon ?? 'category',
            iconBg: 'bg-primary-fixed',
            iconColor: 'text-primary',
            isCustom: true,
          });
          onNotify(`Orçamento para ${selectedCategory} salvo!`);
        }

        setEditingBudget(null);
        setLimitInput('');
        setSpentInput('');
        setIsBudgetModalOpen(false);
      },
    });
  };

  const handleGoalSubmit = (e: FormEvent) => {
    e.preventDefault();
    const targetDisplay = parseFloat(goalTarget);
    const currentDisplay = parseFloat(goalCurrent) || 0;
    if (!goalTitle.trim() || Number.isNaN(targetDisplay) || targetDisplay <= 0) return;

    const targetBase = Math.round((targetDisplay / cfg.rateFromBase) * 100) / 100;
    const currentBase = Math.round((currentDisplay / cfg.rateFromBase) * 100) / 100;
    const cleanTitle = goalTitle.trim();

    onRequestConfirm({
      variant: 'primary',
      icon: 'flag',
      title: 'Criar Meta Financeira?',
      message: 'Deseja adicionar este objetivo financeiro ao seu planeamento?',
      details: `${cleanTitle} · Alvo: ${formatMoney(targetBase, currency)}`,
      confirmLabel: 'Sim, Criar',
      cancelLabel: 'Voltar',
      onConfirm: () => {
        onAddGoal({
          title: cleanTitle,
          current: currentBase,
          target: targetBase,
          imageUrl: '',
          barColor: 'bg-primary',
          accentColor: 'text-primary',
        });

        setGoalTitle('');
        setGoalCurrent('');
        setGoalTarget('');
        setIsGoalModalOpen(false);
        onNotify('Nova meta financeira criada!');
      },
    });
  };

  const handleContributionSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!contributingGoal) return;
    const val = parseFloat(contributionInput);
    if (Number.isNaN(val) || val <= 0) return;
    const amountBase = Math.round((val / cfg.rateFromBase) * 100) / 100;
    const goalRef = contributingGoal;

    onRequestConfirm({
      variant: 'primary',
      icon: 'savings',
      title: 'Confirmar Aporte na Meta?',
      message: `Deseja reforçar a meta "${goalRef.title}" com este valor?`,
      details: `+${formatMoney(amountBase, currency)}`,
      confirmLabel: 'Sim, Aportar',
      cancelLabel: 'Voltar',
      onConfirm: () => {
        onContributeGoal(goalRef.id, amountBase);
        setContributionInput('');
        setContributingGoal(null);
      },
    });
  };

  const handleDebtSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!debtPerson.trim()) {
      onNotify('Informe o nome da pessoa ou entidade.');
      return;
    }
    const amtDisplay = parseFloat(debtAmount.replace(',', '.'));
    if (Number.isNaN(amtDisplay) || amtDisplay <= 0) {
      onNotify('Informe um valor válido maior que zero.');
      return;
    }
    const totalBase = Math.round((amtDisplay / cfg.rateFromBase) * 100) / 100;
    onAddDebt?.({
      personName: debtPerson.trim(),
      phone: debtPhone.trim() || undefined,
      direction: debtDirection,
      totalAmount: totalBase,
      dueDate: debtDueDate || undefined,
      note: debtNote.trim() || undefined,
    });
    setDebtPerson('');
    setDebtPhone('');
    setDebtAmount('');
    setDebtDueDate('');
    setDebtNote('');
    setIsDebtModalOpen(false);
  };

  const handleSettleDebtSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!settlingDebt) return;
    const amtDisplay = parseFloat(settleAmountInput.replace(',', '.'));
    if (Number.isNaN(amtDisplay) || amtDisplay <= 0) {
      onNotify('Informe um valor de amortização válido.');
      return;
    }
    const amountBase = Math.round((amtDisplay / cfg.rateFromBase) * 100) / 100;
    onPayDebtInstallment?.(settlingDebt.id, amountBase, settleRecordTx, settleAccount);
    setSettlingDebt(null);
    setSettleAmountInput('');
  };

  return (
    <div className="flex flex-col w-full space-y-4 pb-2">
      {/* 2-Tab Switcher: Orçamentos & Metas | Dívidas & Empréstimos */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-[10px] bg-surface-container-lowest border border-surface-container shadow-xs">
        <button
          className={`relative h-10 rounded-[10px] flex items-center justify-center gap-1.5 text-[12.5px] font-bold transition-colors cursor-pointer ${
            activeSection === 'budgets' ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'
          }`}
          onClick={() => setActiveSection('budgets')}
          type="button"
        >
          {activeSection === 'budgets' && (
            <motion.span
              layoutId="budgets-debts-tab"
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute inset-0 rounded-[10px] bg-primary-fixed shadow-xs"
            />
          )}
          <span className="relative z-10 flex items-center gap-1.5">
            <AppIcon name="pie_chart" className="text-[17px]" />
            <span>Orçamentos & Metas</span>
          </span>
        </button>

        <button
          className={`relative h-10 rounded-[10px] flex items-center justify-center gap-1.5 text-[12.5px] font-bold transition-colors cursor-pointer ${
            activeSection === 'debts' ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'
          }`}
          onClick={() => setActiveSection('debts')}
          type="button"
        >
          {activeSection === 'debts' && (
            <motion.span
              layoutId="budgets-debts-tab"
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute inset-0 rounded-[10px] bg-primary-fixed shadow-xs"
            />
          )}
          <span className="relative z-10 flex items-center gap-1.5">
            <AppIcon name="payments" className="text-[17px]" />
            <span>Dívidas & Empréstimos</span>
            {debtSummary.openCount > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-on-primary text-[10px] font-bold flex items-center justify-center tabular-nums">
                {debtSummary.openCount}
              </span>
            )}
          </span>
        </button>
      </div>

      {activeSection === 'budgets' ? (
        <>
      {/* Status Chip & Header Subtitle */}
      <div className="flex items-center justify-between gap-2 pt-1.5">
        <div className="min-w-0 flex-1">
          <span className="text-[15.5px] font-bold text-on-surface block break-words">
            Orçamentos do Mês
          </span>
          <p className="text-[11.5px] text-on-surface-variant break-words">
            {`Período: 01 ${cycleInfo.shortMonth} - ${String(cycleInfo.lastDay).padStart(2, '0')} ${cycleInfo.shortMonth}`}
          </p>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[10px] bg-surface-container-high text-on-surface-variant text-[11px] font-bold shadow-xs whitespace-nowrap shrink-0">
          <AppIcon name="calendar_month" className="text-[14px]" />
          {cycleInfo.monthYearLabel}
        </span>
      </div>

      {/* Filtro Unificado Data · Mês · Ano */}
      <div className="bg-surface-container-lowest rounded-[10px] p-2.5 shadow-sm">
        <DateFilterBar
          isCurrentPeriod={
            selectedDay === 'all' &&
            selectedMonth === cycleInfo.monthIndex &&
            selectedYear === cycleInfo.year
          }
          onChangeDay={setSelectedDay}
          onChangeMonth={setSelectedMonth}
          onChangeYear={setSelectedYear}
          onResetToday={() => {
            setSelectedDay('all');
            setSelectedMonth(cycleInfo.monthIndex);
            setSelectedYear(cycleInfo.year);
          }}
          selectedDay={selectedDay}
          selectedMonth={selectedMonth}
          selectedYear={selectedYear}
          yearOptions={budgetYearOptions}
        />
      </div>

      {/* 1. Card Resumo do Orçamento Geral */}
      <div className="relative overflow-hidden bg-surface-container-lowest rounded-[10px] p-3 shadow-sm">
        <div className="absolute -right-10 -top-10 w-36 h-36 bg-primary-fixed/40 rounded-full blur-2xl pointer-events-none" />
        <div className="flex items-start justify-between gap-3 relative z-10">
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold text-on-surface-variant">
              Orçamento Mensal Total
            </p>
            <h2 className="text-[26px] leading-[32px] sm:text-[30px] font-bold text-on-surface mt-0.5 tabular-nums tracking-tight break-words">
              {isBalanceHidden ? '••••••••' : formatMoney(totals.totalLimit, currency)}
            </h2>
          </div>
          <div className="w-11 h-11 rounded-[10px] bg-surface-container flex items-center justify-center text-primary shadow-sm shrink-0">
            <AppIcon name="account_balance_wallet" className="text-[24px]" />
          </div>
        </div>

        {/* Progresso Geral */}
        <div className="mt-4 space-y-1.5">
          <div className="flex justify-between items-center gap-2 text-[12px]">
            <span className="text-on-surface font-semibold whitespace-nowrap">
              Consumo do Mês ({totals.percentage}%)
            </span>
            <span className="text-on-surface-variant tabular-nums whitespace-nowrap">
              Meta: {isBalanceHidden ? '••••' : formatMoney(totals.totalLimit, currency)}
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-surface-container-high overflow-hidden p-0.5">
            <div
              className={`h-full rounded-full transition-all duration-700 ease-out ${
                totals.percentage >= 95
                  ? 'bg-tertiary'
                  : totals.percentage >= 75
                    ? 'bg-amber-600'
                    : 'bg-secondary'
              }`}
              style={{ width: `${totals.percentage}%` }}
            />
          </div>
        </div>

        {/* Indicadores de Saldo */}
        <div className="flex gap-2 mt-3 pt-2.5 border-t border-surface-container">
          <div className="flex-1 min-w-0 p-2 rounded-[10px] bg-surface-container-low flex flex-col gap-0.5">
            <div className="flex items-center gap-1 text-on-surface-variant text-[11px] font-semibold">
              <AppIcon name="arrow_upward" className="text-[15px] text-tertiary shrink-0" />
              <span className="whitespace-nowrap">Gasto Total</span>
            </div>
            <p className="text-[14.5px] leading-snug text-tertiary font-bold tabular-nums break-words">
              {isBalanceHidden ? '••••' : formatMoney(totals.totalSpent, currency)}
            </p>
          </div>
          <div className="flex-1 min-w-0 p-2 rounded-[10px] bg-surface-container-low flex flex-col gap-0.5">
            <div className="flex items-center gap-1 text-on-surface-variant text-[11px] font-semibold">
              <AppIcon name="savings" className="text-[15px] text-secondary shrink-0" />
              <span className="whitespace-nowrap">Disponível</span>
            </div>
            <p className="text-[14.5px] leading-snug text-secondary font-bold tabular-nums break-words">
              {isBalanceHidden ? '••••' : formatMoney(totals.available, currency)}
            </p>
          </div>
        </div>

        <button
          className="w-full mt-3 py-2 px-3 rounded-[10px] bg-primary text-on-primary text-[12.5px] font-semibold flex items-center justify-center gap-1.5 shadow-md shadow-primary/20 active:scale-[0.98] transition-transform cursor-pointer whitespace-nowrap"
          onClick={openNewBudgetModal}
          type="button"
        >
          <AppIcon name="add_circle" className="text-[18px]" />
          Novo Orçamento por Categoria
        </button>
      </div>

      {/* 2. Legenda de Regras de Cores Visuais */}
      <div className="bg-surface-container-low rounded-[10px] p-2.5 space-y-1.5">
        <span className="text-[11px] text-on-surface-variant uppercase tracking-wider block font-bold">
          Diretrizes de Consumo
        </span>
        <div className="flex gap-2">
          <div className="flex-1 min-w-0 flex items-center gap-1.5 p-2 rounded-[10px] bg-surface-container-lowest">
            <span className="w-2 h-2 rounded-full bg-secondary shrink-0" />
            <div className="leading-tight min-w-0">
              <p className="text-[11px] font-bold text-on-surface whitespace-nowrap">&lt; 70%</p>
              <span className="text-[10px] text-on-surface-variant block leading-tight">
                No controle
              </span>
            </div>
          </div>
          <div className="flex-1 min-w-0 flex items-center gap-1.5 p-2 rounded-[10px] bg-surface-container-lowest">
            <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
            <div className="leading-tight min-w-0">
              <p className="text-[11px] font-bold text-on-surface whitespace-nowrap">70% - 90%</p>
              <span className="text-[10px] text-on-surface-variant block leading-tight">Atenção</span>
            </div>
          </div>
          <div className="flex-1 min-w-0 flex items-center gap-1.5 p-2 rounded-[10px] bg-surface-container-lowest">
            <span className="w-2 h-2 rounded-full bg-tertiary-container shrink-0" />
            <div className="leading-tight min-w-0">
              <p className="text-[11px] font-bold text-on-surface whitespace-nowrap">&gt; 90%</p>
              <span className="text-[10px] text-on-surface-variant block leading-tight">
                Alerta crítico
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Lista de Cards de Orçamento por Categoria */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[16px] font-bold text-on-surface">
            Categorias em Monitoramento
          </h3>
          <span className="text-[12px] text-on-surface-variant whitespace-nowrap shrink-0">
            {budgets.length} ativas
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5" data-testid="budgets-list">
          {budgets.length === 0 ? (
            <div className="bg-surface-container-lowest rounded-[10px] p-5 text-center space-y-2 shadow-sm">
              <div className="w-11 h-11 rounded-full bg-surface-container mx-auto flex items-center justify-center text-on-surface-variant">
                <AppIcon name="pie_chart" className="text-[22px]" />
              </div>
              <p className="text-[13.5px] font-bold text-on-surface">
                Nenhum orçamento definido ainda
              </p>
              <p className="text-[11.5px] text-on-surface-variant">
                Adicione limites por categoria para acompanhar os seus gastos mensais.
              </p>
            </div>
          ) : (
            budgets.map((b) => {
            const info = evaluateBudgetStatus(b.spent, b.limit, currency);
            return (
              <div
                key={b.id}
                className={`bg-surface-container-lowest rounded-[10px] p-3 shadow-sm flex flex-col gap-2 ${
                  b.isCustom ? 'ring-1 ring-primary/25' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div
                      className={`w-10 h-10 rounded-[10px] ${b.iconBg} flex items-center justify-center ${b.iconColor} shrink-0`}
                    >
                      <AppIcon name={b.icon} className="text-[21px]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="text-[14px] leading-snug font-semibold text-on-surface break-words">
                        {b.category}
                      </h4>
                      <p className="text-[11px] text-on-surface-variant tabular-nums">
                        Limite: {isBalanceHidden ? '••••' : formatMoney(b.limit, currency)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0 -mr-1">
                    <button
                      aria-label={`Editar orçamento ${b.category}`}
                      className="w-8 h-8 rounded-full text-on-surface-variant hover:text-primary hover:bg-surface-container flex items-center justify-center transition-colors cursor-pointer"
                      onClick={() => openEditBudgetModal(b)}
                      type="button"
                    >
                      <AppIcon name="edit" className="text-[17px]" />
                    </button>
                    <button
                      aria-label={`Remover orçamento ${b.category}`}
                      className="w-8 h-8 rounded-full text-on-surface-variant hover:text-tertiary hover:bg-surface-container flex items-center justify-center transition-colors cursor-pointer"
                      onClick={() =>
                        onRequestConfirm({
                          variant: 'danger',
                          icon: 'delete_forever',
                          title: 'Remover Orçamento?',
                          message: 'Tem certeza que deseja excluir esta categoria de orçamento?',
                          details: `${b.category} · Limite: ${formatMoney(b.limit, currency)}`,
                          confirmLabel: 'Sim, Remover',
                          cancelLabel: 'Voltar',
                          onConfirm: () => onDeleteBudget(b.id),
                        })
                      }
                      type="button"
                    >
                      <AppIcon name="delete" className="text-[17px]" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 flex-wrap text-[12px]">
                    <span className={`${info.amountColor} font-bold tabular-nums whitespace-nowrap`}>
                      {isBalanceHidden ? '••••' : formatMoney(b.spent, currency)}
                    </span>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className={`${info.amountColor} text-[11px] font-semibold break-words`}>
                        {isBalanceHidden && info.tagText.startsWith('Resta ')
                          ? 'Resta ••••'
                          : info.tagText}
                      </span>
                      <span aria-hidden="true" className="text-on-surface-variant/50 text-[11px]">
                        ·
                      </span>
                      <span className="text-on-surface-variant font-semibold tabular-nums shrink-0">
                        {info.percentage}%
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
                    <div
                      className={`h-full rounded-full ${info.barColor} transition-all duration-500`}
                      style={{ width: `${info.percentage}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })
          )}
        </div>
      </div>

      {/* 4. Seção de Metas Financeiras */}
      <div className="space-y-2.5 pt-space-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="text-[16px] font-bold text-on-surface">Metas Financeiras</h3>
            <p className="text-[12px] text-on-surface-variant">
              Objetivos de médio e longo prazo
            </p>
          </div>
          <button
            aria-label="Adicionar Nova Meta Financeira"
            className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-primary active:scale-95 transition-transform cursor-pointer shrink-0"
            onClick={() => setIsGoalModalOpen(true)}
            type="button"
          >
            <AppIcon name="add" className="text-[20px]" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5" data-testid="goals-list">
          {goals.length === 0 ? (
            <div className="bg-surface-container-lowest rounded-[10px] p-5 text-center space-y-2 shadow-sm">
              <div className="w-11 h-11 rounded-full bg-surface-container mx-auto flex items-center justify-center text-on-surface-variant">
                <AppIcon name="flag" className="text-[22px]" />
              </div>
              <p className="text-[13.5px] font-bold text-on-surface">
                Nenhuma meta financeira ainda
              </p>
              <p className="text-[11.5px] text-on-surface-variant">
                Toque no botão + acima para criar o seu primeiro objetivo financeiro.
              </p>
            </div>
          ) : (
            goals.map((goal) => {
            const pct = Math.min(Math.round((goal.current / goal.target) * 100), 100);
            return (
              <div
                key={goal.id}
                className="bg-surface-container-lowest rounded-[10px] p-3 shadow-sm flex flex-col gap-2"
              >
                <div className="flex items-center gap-3">
                  {goal.imageUrl ? (
                    <img
                      alt={goal.title}
                      className="w-11 h-11 rounded-[10px] object-cover shrink-0"
                      referrerPolicy="no-referrer"
                      src={goal.imageUrl}
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-[10px] bg-primary-fixed text-primary flex items-center justify-center shrink-0">
                      <AppIcon name="flag" className="text-[22px]" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <h4 className="text-[14px] leading-snug font-semibold text-on-surface break-words flex-1 min-w-0">
                        {goal.title}
                      </h4>
                      <span
                        className={`text-[13px] font-bold tabular-nums shrink-0 ${goal.accentColor}`}
                      >
                        {pct}%
                      </span>
                    </div>
                    <p className="text-[12px] text-on-surface-variant tabular-nums">
                      {isBalanceHidden
                        ? '•••• de ••••'
                        : `${formatMoney(goal.current, currency)} de ${formatMoney(goal.target, currency)}`}
                    </p>
                  </div>
                </div>

                <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
                  <div
                    className={`h-full rounded-full ${goal.barColor} transition-all duration-500`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    className="px-3 py-1 rounded-[10px] bg-primary-fixed text-primary text-[11px] font-semibold hover:opacity-85 cursor-pointer whitespace-nowrap"
                    onClick={() => {
                      setContributingGoal(goal);
                      setContributionInput('');
                    }}
                    type="button"
                  >
                    + Aportar
                  </button>
                  <button
                    aria-label={`Remover meta ${goal.title}`}
                    className="w-7 h-7 rounded-[10px] bg-surface-container text-on-surface-variant hover:text-tertiary flex items-center justify-center cursor-pointer shrink-0"
                    onClick={() =>
                      onRequestConfirm({
                        variant: 'danger',
                        icon: 'delete_forever',
                        title: 'Excluir Meta Financeira?',
                        message: 'Deseja remover permanentemente esta meta e o seu progresso?',
                        details: `${goal.title} · ${formatMoney(goal.current, currency)} de ${formatMoney(goal.target, currency)}`,
                        confirmLabel: 'Sim, Excluir',
                        cancelLabel: 'Voltar',
                        onConfirm: () => onDeleteGoal(goal.id),
                      })
                    }
                    type="button"
                  >
                    <AppIcon name="delete" className="text-[16px]" />
                  </button>
                </div>
              </div>
            );
          })
          )}
        </div>
      </div>
        </>
      ) : (
        /* Dívidas & Empréstimos ("Quem me deve / A quem devo") */
        <div className="space-y-4 animate-fade-in">
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="min-w-0 flex-1">
              <span className="text-[15.5px] font-bold text-on-surface block break-words">
                Dívidas & Empréstimos
              </span>
              <p className="text-[11.5px] text-on-surface-variant break-words">
                Controle quem lhe deve e a quem deve, com amortizações ligadas ao saldo.
              </p>
            </div>
            <button
              className="h-9 px-3.5 rounded-[10px] bg-primary hover:bg-primary-container text-on-primary text-[12px] font-bold flex items-center gap-1.5 shadow-sm transition-colors active:scale-[0.97] cursor-pointer shrink-0"
              onClick={() => setIsDebtModalOpen(true)}
              type="button"
            >
              <AppIcon name="add" className="text-[16px]" />
              <span>Registar</span>
            </button>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-surface-container-lowest rounded-[10px] p-3.5 shadow-sm border border-surface-container/70">
              <span className="text-[11.5px] font-semibold text-on-surface-variant block">
                A Receber (Quem me deve)
              </span>
              <span className="text-[20px] font-bold text-secondary tabular-nums mt-1 block">
                {isBalanceHidden ? '••••••' : formatMoney(debtSummary.totalReceivable, currency)}
              </span>
            </div>
            <div className="bg-surface-container-lowest rounded-[10px] p-3.5 shadow-sm border border-surface-container/70">
              <span className="text-[11.5px] font-semibold text-on-surface-variant block">
                A Pagar (A quem devo)
              </span>
              <span className="text-[20px] font-bold text-tertiary tabular-nums mt-1 block">
                {isBalanceHidden ? '••••••' : formatMoney(debtSummary.totalPayable, currency)}
              </span>
            </div>
          </div>

          {/* Debts List */}
          {debts.length === 0 ? (
            <div className="bg-surface-container-lowest rounded-[10px] p-6 text-center shadow-sm border border-surface-container/60 space-y-2.5">
              <div className="w-12 h-12 rounded-full bg-primary-fixed text-primary flex items-center justify-center mx-auto">
                <AppIcon name="payments" className="text-[24px]" />
              </div>
              <h4 className="text-[14.5px] font-bold text-on-surface">
                Nenhuma dívida ou empréstimo registado
              </h4>
              <p className="text-[12px] text-on-surface-variant max-w-xs mx-auto">
                Registe valores emprestados ou dívidas a prestações para nunca perder o controlo do que falta pagar ou receber.
              </p>
              <button
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-[10px] bg-primary text-on-primary text-[12px] font-bold cursor-pointer"
                onClick={() => setIsDebtModalOpen(true)}
                type="button"
              >
                <AppIcon name="add" className="text-[16px]" />
                <span>Registar Primeiro Controlo</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {debts.map((debt) => {
                const isReceivable = debt.direction === 'receivable';
                const remaining = Math.max(0, debt.totalAmount - debt.paidAmount);
                const pct =
                  debt.totalAmount > 0
                    ? Math.min(100, Math.round((debt.paidAmount / debt.totalAmount) * 100))
                    : 0;
                const isSettled = debt.status === 'settled' || remaining <= 0;

                return (
                  <div
                    key={debt.id}
                    className="bg-surface-container-lowest rounded-[10px] p-3.5 shadow-sm border border-surface-container/70 flex flex-col justify-between gap-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[14px] font-bold text-on-surface break-words">
                            {debt.personName}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-[10px] text-[10px] font-bold ${
                              isSettled
                                ? 'bg-secondary-container text-on-secondary-container'
                                : isReceivable
                                  ? 'bg-emerald-100 text-emerald-900'
                                  : 'bg-error-container text-on-error-container'
                            }`}
                          >
                            {isSettled ? 'Quitado' : isReceivable ? 'Me deve' : 'Eu devo'}
                          </span>
                        </div>
                        {(debt.phone || debt.dueDate) && (
                          <p className="text-[11px] text-on-surface-variant mt-0.5">
                            {debt.phone ? `${debt.phone}` : ''}
                            {debt.phone && debt.dueDate ? ' · ' : ''}
                            {debt.dueDate
                              ? `Prazo: ${debt.dueDate.split('-').reverse().join('/')}`
                              : ''}
                          </p>
                        )}
                        {debt.note && (
                          <p className="text-[11px] text-on-surface-variant mt-0.5 break-words">
                            {debt.note}
                          </p>
                        )}
                      </div>
                      <button
                        aria-label={`Remover registo de ${debt.personName}`}
                        className="w-8 h-8 rounded-[10px] text-on-surface-variant hover:text-tertiary hover:bg-surface-container flex items-center justify-center cursor-pointer shrink-0"
                        onClick={() =>
                          onRequestConfirm({
                            variant: 'danger',
                            icon: 'delete_forever',
                            title: 'Remover Registo?',
                            message: `Deseja excluir o registo de ${debt.personName}?`,
                            details: formatMoney(debt.totalAmount, currency),
                            confirmLabel: 'Sim, Remover',
                            cancelLabel: 'Voltar',
                            onConfirm: () => onDeleteDebt?.(debt.id),
                          })
                        }
                        type="button"
                      >
                        <AppIcon name="delete" className="text-[17px]" />
                      </button>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11.5px] tabular-nums">
                        <span className="text-on-surface-variant">
                          Pago: {isBalanceHidden ? '••••' : formatMoney(debt.paidAmount, currency)} de{' '}
                          {isBalanceHidden ? '••••' : formatMoney(debt.totalAmount, currency)}
                        </span>
                        <span className="font-bold text-on-surface">
                          Falta: {isBalanceHidden ? '••••' : formatMoney(remaining, currency)}
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-[width] duration-300 ${
                            isSettled
                              ? 'bg-secondary'
                              : isReceivable
                                ? 'bg-primary'
                                : 'bg-tertiary-container'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {!isSettled && (
                      <button
                        className="w-full h-9 rounded-[10px] bg-primary-fixed hover:bg-primary-fixed-dim/50 text-primary text-[12px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        onClick={() => {
                          setSettlingDebt(debt);
                          setSettleAmountInput((remaining * cfg.rateFromBase).toFixed(2));
                        }}
                        type="button"
                      >
                        <AppIcon name="check_circle" className="text-[15px]" />
                        <span>{isReceivable ? 'Receber / Amortizar' : 'Pagar / Amortizar'}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 5. Modal Interativo para Adicionar/Editar Orçamento */}
      {isBudgetModalOpen && (
        <div
          aria-labelledby="budgetModalTitle"
          aria-modal="true"
          className="fixed inset-0 z-[60] bg-inverse-surface/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
        >
          <div className="w-full max-w-md bg-surface-container-lowest rounded-t-[10px] sm:rounded-[10px] p-space-lg shadow-xl space-y-space-md">
            <div className="flex items-center justify-between gap-2 border-b border-surface-container pb-space-sm">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <div className="w-9 h-9 rounded-full bg-primary-fixed flex items-center justify-center text-primary shrink-0">
                  <AppIcon name="tune" className="text-[20px]" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3
                    className="text-[16px] font-bold text-on-surface break-words"
                    id="budgetModalTitle"
                  >
                    {editingBudget ? `Editar: ${editingBudget.category}` : 'Configurar Orçamento'}
                  </h3>
                  <p className="text-[12px] text-on-surface-variant">
                    Ajuste os tetos da categoria
                  </p>
                </div>
              </div>
              <button
                aria-label="Fechar modal de orçamento"
                className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer shrink-0"
                onClick={() => setIsBudgetModalOpen(false)}
                type="button"
              >
                <AppIcon name="close" className="text-[20px]" />
              </button>
            </div>

            <form className="space-y-space-md" onSubmit={handleBudgetSubmit}>
              {!editingBudget && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label
                      className="font-label-sm text-label-sm text-on-surface"
                      htmlFor="categorySelect"
                    >
                      Categoria
                    </label>
                    {onAddCustomCategory && (
                      <button
                        className="text-[11.5px] font-bold text-primary hover:underline cursor-pointer"
                        onClick={() => setAddingBudgetCat((v) => !v)}
                        type="button"
                      >
                        {addingBudgetCat ? 'Cancelar' : '+ Nova Categoria'}
                      </button>
                    )}
                  </div>
                  {addingBudgetCat ? (
                    <div className="flex items-center gap-2">
                      <input
                        className="w-full h-12 px-3.5 bg-surface-container-low rounded-[10px] text-on-surface font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary/20"
                        maxLength={40}
                        onChange={(e) => setNewBudgetCatName(e.target.value)}
                        placeholder="Ex: Dízimo, Oficina..."
                        type="text"
                        value={newBudgetCatName}
                      />
                      <button
                        className="h-12 px-3.5 rounded-[10px] bg-primary text-on-primary text-[12px] font-bold shrink-0 cursor-pointer"
                        onClick={() => {
                          const trimmed = newBudgetCatName.trim();
                          if (!trimmed) return;
                          onAddCustomCategory?.(trimmed);
                          setSelectedCategory(trimmed);
                          setNewBudgetCatName('');
                          setAddingBudgetCat(false);
                        }}
                        type="button"
                      >
                        Guardar
                      </button>
                    </div>
                  ) : (
                    <div className="relative">
                      <select
                        className="w-full h-12 px-3.5 bg-surface-container-low rounded-[10px] text-on-surface font-body-md text-body-md appearance-none focus:outline-none focus:ring-2 focus:ring-primary/20"
                        id="categorySelect"
                        onChange={(e) => setSelectedCategory(e.target.value)}
                        value={selectedCategory}
                      >
                        {[
                          ...customCategories
                            .filter((c) => !CUSTOM_CATEGORY_OPTIONS.some((o) => o.value === c))
                            .map((c) => ({ value: c, label: c, icon: 'category' })),
                          ...CUSTOM_CATEGORY_OPTIONS,
                        ].map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <AppIcon name="expand_more" className="absolute right-3 top-3.5 text-on-surface-variant pointer-events-none text-[20px]" />
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-1">
                <label
                  className="font-label-sm text-label-sm text-on-surface"
                  htmlFor="budgetLimitInput"
                >
                  Limite Mensal Desejado ({symbol})
                </label>
                <div className="relative flex items-center">
                  {cfg.position === 'left' && (
                    <span className="absolute left-3.5 font-currency-standard text-currency-standard text-on-surface-variant">
                      {symbol}
                    </span>
                  )}
                  <input
                    className={`w-full h-12 bg-surface-container-low rounded-[10px] text-on-surface font-currency-standard text-currency-standard focus:outline-none focus:ring-2 focus:ring-primary/20 ${
                      cfg.position === 'left' ? 'pl-11 pr-3.5' : 'pl-3.5 pr-11'
                    }`}
                    id="budgetLimitInput"
                    min="1"
                    onChange={(e) => setLimitInput(e.target.value)}
                    placeholder="400.00"
                    required
                    step="0.01"
                    type="number"
                    value={limitInput}
                  />
                  {cfg.position === 'right' && (
                    <span className="absolute right-3.5 font-currency-standard text-currency-standard text-on-surface-variant">
                      {symbol}
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <label
                  className="font-label-sm text-label-sm text-on-surface"
                  htmlFor="spentInitialInput"
                >
                  Valor Já Gasto no Ciclo ({symbol})
                </label>
                <div className="relative flex items-center">
                  {cfg.position === 'left' && (
                    <span className="absolute left-3.5 font-currency-standard text-currency-standard text-on-surface-variant">
                      {symbol}
                    </span>
                  )}
                  <input
                    className={`w-full h-12 bg-surface-container-low rounded-[10px] text-on-surface font-currency-standard text-currency-standard focus:outline-none focus:ring-2 focus:ring-primary/20 ${
                      cfg.position === 'left' ? 'pl-11 pr-3.5' : 'pl-3.5 pr-11'
                    }`}
                    id="spentInitialInput"
                    min="0"
                    onChange={(e) => setSpentInput(e.target.value)}
                    placeholder="120.00"
                    required
                    step="0.01"
                    type="number"
                    value={spentInput}
                  />
                  {cfg.position === 'right' && (
                    <span className="absolute right-3.5 font-currency-standard text-currency-standard text-on-surface-variant">
                      {symbol}
                    </span>
                  )}
                </div>
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  className="flex-1 h-12 rounded-[10px] bg-surface-container text-on-surface font-label-md text-label-md active:scale-95 transition-transform cursor-pointer"
                  onClick={() => setIsBudgetModalOpen(false)}
                  type="button"
                >
                  Cancelar
                </button>
                <button
                  className="flex-1 h-12 rounded-[10px] bg-primary text-on-primary font-label-md text-label-md shadow-md shadow-primary/20 active:scale-95 transition-transform cursor-pointer"
                  type="submit"
                >
                  Salvar Limite
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. Modal para Nova Meta Financeira */}
      {isGoalModalOpen && (
        <div
          aria-labelledby="goalModalTitle"
          aria-modal="true"
          className="fixed inset-0 z-[60] bg-inverse-surface/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
        >
          <div className="w-full max-w-md bg-surface-container-lowest rounded-t-[10px] sm:rounded-[10px] p-space-lg shadow-xl space-y-space-md">
            <div className="flex items-center justify-between border-b border-surface-container pb-space-sm">
              <h3 className="font-headline-sm text-headline-sm text-on-surface" id="goalModalTitle">
                Nova Meta Financeira
              </h3>
              <button
                aria-label="Fechar modal de meta"
                className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant cursor-pointer"
                onClick={() => setIsGoalModalOpen(false)}
                type="button"
              >
                <AppIcon name="close" className="text-[20px]" />
              </button>
            </div>
            <form className="space-y-space-md" onSubmit={handleGoalSubmit}>
              <div className="space-y-1">
                <label className="font-label-sm text-label-sm text-on-surface" htmlFor="goalTitle">
                  Nome da Meta
                </label>
                <input
                  className="w-full h-12 px-3.5 bg-surface-container-low rounded-[10px] text-on-surface font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary/20"
                  id="goalTitle"
                  onChange={(e) => setGoalTitle(e.target.value)}
                  placeholder={`Ex: Carro Novo ${cycleInfo.year + 1}`}
                  required
                  type="text"
                  value={goalTitle}
                />
              </div>
              <div className="flex gap-3">
                <div className="flex-1 min-w-0 space-y-1">
                  <label
                    className="font-label-sm text-label-sm text-on-surface"
                    htmlFor="goalCurrent"
                  >
                    Valor Atual ({symbol})
                  </label>
                  <input
                    className="w-full h-12 px-3.5 bg-surface-container-low rounded-[10px] text-on-surface font-currency-standard text-currency-standard focus:outline-none focus:ring-2 focus:ring-primary/20"
                    id="goalCurrent"
                    min="0"
                    onChange={(e) => setGoalCurrent(e.target.value)}
                    placeholder="2500"
                    required
                    step="0.01"
                    type="number"
                    value={goalCurrent}
                  />
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <label
                    className="font-label-sm text-label-sm text-on-surface"
                    htmlFor="goalTarget"
                  >
                    Meta Total ({symbol})
                  </label>
                  <input
                    className="w-full h-12 px-3.5 bg-surface-container-low rounded-[10px] text-on-surface font-currency-standard text-currency-standard focus:outline-none focus:ring-2 focus:ring-primary/20"
                    id="goalTarget"
                    min="1"
                    onChange={(e) => setGoalTarget(e.target.value)}
                    placeholder="10000"
                    required
                    step="0.01"
                    type="number"
                    value={goalTarget}
                  />
                </div>
              </div>
              <div className="pt-2 flex gap-3">
                <button
                  className="flex-1 h-12 rounded-[10px] bg-surface-container text-on-surface font-label-md text-label-md cursor-pointer"
                  onClick={() => setIsGoalModalOpen(false)}
                  type="button"
                >
                  Cancelar
                </button>
                <button
                  className="flex-1 h-12 rounded-[10px] bg-primary text-on-primary font-label-md text-label-md shadow-md shadow-primary/20 cursor-pointer"
                  type="submit"
                >
                  Criar Meta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. Modal para Aportar em Meta Existente */}
      {contributingGoal && (
        <div
          aria-labelledby="contributeGoalTitle"
          aria-modal="true"
          className="fixed inset-0 z-[60] bg-inverse-surface/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
        >
          <div className="w-full max-w-md bg-surface-container-lowest rounded-t-[10px] sm:rounded-[10px] p-space-lg shadow-xl space-y-space-md">
            <div className="flex items-center justify-between gap-2 border-b border-surface-container pb-space-sm">
              <h3
                className="text-[16px] font-bold text-on-surface break-words min-w-0 flex-1"
                id="contributeGoalTitle"
              >
                Aportar: {contributingGoal.title}
              </h3>
              <button
                aria-label="Fechar modal de aporte"
                className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant cursor-pointer shrink-0"
                onClick={() => setContributingGoal(null)}
                type="button"
              >
                <AppIcon name="close" className="text-[20px]" />
              </button>
            </div>
            <form className="space-y-space-md" onSubmit={handleContributionSubmit}>
              <div className="space-y-1">
                <label
                  className="font-label-sm text-label-sm text-on-surface"
                  htmlFor="goalContributeInput"
                >
                  Valor do Aporte ({symbol})
                </label>
                <input
                  className="w-full h-12 px-3.5 bg-surface-container-low rounded-[10px] text-on-surface font-currency-standard text-currency-standard focus:outline-none focus:ring-2 focus:ring-primary/20"
                  id="goalContributeInput"
                  min="0.01"
                  onChange={(e) => setContributionInput(e.target.value)}
                  placeholder="500.00"
                  required
                  step="0.01"
                  type="number"
                  value={contributionInput}
                />
              </div>
              <div className="pt-2 flex gap-3">
                <button
                  className="flex-1 h-12 rounded-[10px] bg-surface-container text-on-surface font-label-md text-label-md cursor-pointer"
                  onClick={() => setContributingGoal(null)}
                  type="button"
                >
                  Cancelar
                </button>
                <button
                  className="flex-1 h-12 rounded-[10px] bg-primary text-on-primary font-label-md text-label-md shadow-md shadow-primary/20 cursor-pointer"
                  type="submit"
                >
                  Confirmar Aporte
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Registar Dívida / Empréstimo */}
      {isDebtModalOpen && (
        <div
          aria-labelledby="debtModalTitle"
          aria-modal="true"
          className="fixed inset-0 z-[60] bg-inverse-surface/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
        >
          <div className="w-full max-w-md bg-surface-container-lowest rounded-t-[10px] sm:rounded-[10px] p-5 shadow-2xl space-y-3.5 animate-sheet-enter sm:animate-modal-enter">
            <div className="flex items-center justify-between gap-2 border-b border-surface-container pb-2.5">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-[10px] bg-primary-fixed text-primary flex items-center justify-center">
                  <AppIcon name="payments" className="text-[19px]" />
                </div>
                <h3 className="text-[16px] font-bold text-on-surface" id="debtModalTitle">
                  Registar Dívida / Empréstimo
                </h3>
              </div>
              <button
                aria-label="Fechar"
                className="w-9 h-9 rounded-full text-on-surface-variant hover:bg-surface-container flex items-center justify-center cursor-pointer"
                onClick={() => setIsDebtModalOpen(false)}
                type="button"
              >
                <AppIcon name="close" className="text-[20px]" />
              </button>
            </div>

            <form className="space-y-3" onSubmit={handleDebtSubmit}>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-[10px] bg-surface-container-low">
                <button
                  className={`h-9 rounded-[10px] text-[12px] font-bold transition-colors cursor-pointer ${
                    debtDirection === 'receivable'
                      ? 'bg-secondary text-on-secondary shadow-xs'
                      : 'text-on-surface-variant'
                  }`}
                  onClick={() => setDebtDirection('receivable')}
                  type="button"
                >
                  Me devem (A Receber)
                </button>
                <button
                  className={`h-9 rounded-[10px] text-[12px] font-bold transition-colors cursor-pointer ${
                    debtDirection === 'payable'
                      ? 'bg-tertiary-container text-on-tertiary shadow-xs'
                      : 'text-on-surface-variant'
                  }`}
                  onClick={() => setDebtDirection('payable')}
                  type="button"
                >
                  Eu devo (A Pagar)
                </button>
              </div>

              <div className="space-y-1">
                <label className="text-[12px] font-semibold text-on-surface" htmlFor="debtPersonInput">
                  Pessoa ou Entidade
                </label>
                <input
                  className="w-full h-11 px-3 bg-surface-container-low rounded-[10px] text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
                  id="debtPersonInput"
                  onChange={(e) => setDebtPerson(e.target.value)}
                  placeholder="Ex: Carlos Sitoe"
                  required
                  type="text"
                  value={debtPerson}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-on-surface" htmlFor="debtAmountInput">
                    Valor Total ({symbol})
                  </label>
                  <input
                    className="w-full h-11 px-3 bg-surface-container-low rounded-[10px] text-[13px] text-on-surface tabular-nums focus:outline-none focus:ring-2 focus:ring-primary/25"
                    id="debtAmountInput"
                    min="0.01"
                    onChange={(e) => setDebtAmount(e.target.value)}
                    placeholder="1500.00"
                    required
                    step="0.01"
                    type="number"
                    value={debtAmount}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-on-surface" htmlFor="debtDueInput">
                    Prazo (opcional)
                  </label>
                  <input
                    className="w-full h-11 px-3 bg-surface-container-low rounded-[10px] text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
                    id="debtDueInput"
                    onChange={(e) => setDebtDueDate(e.target.value)}
                    type="date"
                    value={debtDueDate}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-on-surface" htmlFor="debtPhoneInput">
                    Telefone (opcional)
                  </label>
                  <input
                    className="w-full h-11 px-3 bg-surface-container-low rounded-[10px] text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
                    id="debtPhoneInput"
                    onChange={(e) => setDebtPhone(e.target.value)}
                    placeholder="84 000 0000"
                    type="tel"
                    value={debtPhone}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-on-surface" htmlFor="debtNoteInput">
                    Nota (opcional)
                  </label>
                  <input
                    className="w-full h-11 px-3 bg-surface-container-low rounded-[10px] text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
                    id="debtNoteInput"
                    onChange={(e) => setDebtNote(e.target.value)}
                    placeholder="Ex: Empréstimo M-Pesa"
                    type="text"
                    value={debtNote}
                  />
                </div>
              </div>

              <div className="pt-2 flex gap-2.5">
                <button
                  className="flex-1 h-11 rounded-[10px] bg-surface-container text-on-surface text-[13px] font-semibold cursor-pointer"
                  onClick={() => setIsDebtModalOpen(false)}
                  type="button"
                >
                  Cancelar
                </button>
                <button
                  className="flex-1 h-11 rounded-[10px] bg-primary hover:bg-primary-container text-on-primary text-[13px] font-bold cursor-pointer"
                  type="submit"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Amortizar / Pagar Parcela */}
      {settlingDebt && (
        <div
          aria-labelledby="settleDebtTitle"
          aria-modal="true"
          className="fixed inset-0 z-[60] bg-inverse-surface/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
        >
          <div className="w-full max-w-md bg-surface-container-lowest rounded-t-[10px] sm:rounded-[10px] p-5 shadow-2xl space-y-3.5 animate-sheet-enter sm:animate-modal-enter">
            <div className="flex items-center justify-between gap-2 border-b border-surface-container pb-2.5">
              <div className="min-w-0">
                <h3 className="text-[16px] font-bold text-on-surface truncate" id="settleDebtTitle">
                  Amortizar: {settlingDebt.personName}
                </h3>
                <p className="text-[11.5px] text-on-surface-variant">
                  {settlingDebt.direction === 'receivable'
                    ? 'Registe quanto recebeu desta pessoa.'
                    : 'Registe quanto pagou desta dívida.'}
                </p>
              </div>
              <button
                aria-label="Fechar"
                className="w-9 h-9 rounded-full text-on-surface-variant hover:bg-surface-container flex items-center justify-center cursor-pointer shrink-0"
                onClick={() => setSettlingDebt(null)}
                type="button"
              >
                <AppIcon name="close" className="text-[20px]" />
              </button>
            </div>

            <form className="space-y-3" onSubmit={handleSettleDebtSubmit}>
              <div className="space-y-1">
                <label className="text-[12px] font-semibold text-on-surface" htmlFor="settleAmtInput">
                  Valor a Amortizar ({symbol})
                </label>
                <input
                  className="w-full h-11 px-3 bg-surface-container-low rounded-[10px] text-[14px] font-bold text-on-surface tabular-nums focus:outline-none focus:ring-2 focus:ring-primary/25"
                  id="settleAmtInput"
                  min="0.01"
                  onChange={(e) => setSettleAmountInput(e.target.value)}
                  required
                  step="0.01"
                  type="number"
                  value={settleAmountInput}
                />
              </div>

              <label className="flex items-center gap-2 p-2.5 rounded-[10px] bg-surface-container-low cursor-pointer">
                <input
                  checked={settleRecordTx}
                  className="w-4 h-4 accent-primary"
                  onChange={(e) => setSettleRecordTx(e.target.checked)}
                  type="checkbox"
                />
                <span className="text-[12px] font-medium text-on-surface">
                  Registar também no Extrato e atualizar Saldo Disponível
                </span>
              </label>

              {settleRecordTx && (
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-on-surface" htmlFor="settleAccountSelect">
                    Conta / Carteira
                  </label>
                  <select
                    className="w-full h-11 px-3 bg-surface-container-low rounded-[10px] text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
                    id="settleAccountSelect"
                    onChange={(e) => setSettleAccount(e.target.value)}
                    value={settleAccount}
                  >
                    {MOZAMBIQUE_ACCOUNTS.map((acc) => (
                      <option key={acc} value={acc}>
                        {acc}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="pt-2 flex gap-2.5">
                <button
                  className="flex-1 h-11 rounded-[10px] bg-surface-container text-on-surface text-[13px] font-semibold cursor-pointer"
                  onClick={() => setSettlingDebt(null)}
                  type="button"
                >
                  Cancelar
                </button>
                <button
                  className="flex-1 h-11 rounded-[10px] bg-primary hover:bg-primary-container text-on-primary text-[13px] font-bold cursor-pointer"
                  type="submit"
                >
                  Confirmar Amortização
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
