import { AppIcon } from './AppIcon';
import { useMemo, useState, type FormEvent } from 'react';
import type {
  CurrencyCode,
  MobileWallet,
  NoteColorTag,
  ShoppingListItem,
  UserNoteItem,
} from '../types/finance';
import { formatMoney } from '../utils/finance';

interface NotesScreenProps {
  notes: UserNoteItem[];
  currency: CurrencyCode;
  wallets: MobileWallet[];
  expenseCategories: string[];
  onAddNote: (note: Omit<UserNoteItem, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onUpdateNote: (id: string, patch: Partial<UserNoteItem>) => void;
  onDeleteNote: (id: string) => void;
  onConvertListToExpense: (
    note: UserNoteItem,
    amount: number,
    account: string,
    category: string
  ) => void;
}

const COLOR_STYLES: Record<NoteColorTag, { card: string; label: string }> = {
  default: { card: 'border-surface-container bg-surface-container-lowest', label: 'Padrão' },
  emerald: { card: 'border-emerald-200 bg-emerald-50/40', label: 'Verde' },
  amber: { card: 'border-amber-200 bg-amber-50/40', label: 'Âmbar' },
  sky: { card: 'border-sky-200 bg-sky-50/40', label: 'Azul' },
};

function makeLocalId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

export function NotesScreen({
  notes,
  currency,
  wallets,
  expenseCategories,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  onConvertListToExpense,
}: NotesScreenProps) {
  const [filterKind, setFilterKind] = useState<'all' | 'shopping' | 'note'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal de criação/edição
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [draftKind, setDraftKind] = useState<'shopping' | 'note'>('shopping');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftColor, setDraftColor] = useState<NoteColorTag>('default');
  const [draftPinned, setDraftPinned] = useState(false);

  // Inputs inline para adicionar item rápido numa lista de compras
  const [quickItemByNote, setQuickItemByNote] = useState<
    Record<string, { name: string; quantity: string; price: string }>
  >({});

  // Modal de converter lista de compras em despesa
  const [convertTarget, setConvertTarget] = useState<{
    note: UserNoteItem;
    amount: number;
  } | null>(null);
  const [convertAccount, setConvertAccount] = useState('M-Pesa');
  const [convertCategory, setConvertCategory] = useState('Alimentação');

  const accountOptions = useMemo(() => {
    const base = ['Dinheiro', 'M-Pesa', 'e-Mola', 'Banco / Cartão'];
    const walletNames = wallets.map((w) => w.provider);
    return Array.from(new Set([...base, ...walletNames]));
  }, [wallets]);

  const categoryOptions = useMemo(() => {
    const base = ['Alimentação', 'Casa & Mercado', 'Saúde', 'Transporte', 'Compras', 'Outros'];
    return Array.from(new Set([...base, ...expenseCategories]));
  }, [expenseCategories]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...notes]
      .filter((n) => (filterKind === 'all' ? true : n.kind === filterKind))
      .filter((n) => {
        if (!q) return true;
        const inTitle = n.title.toLowerCase().includes(q);
        const inContent = n.content.toLowerCase().includes(q);
        const inItems = n.items.some((it) => it.name.toLowerCase().includes(q));
        return inTitle || inContent || inItems;
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [notes, filterKind, searchQuery]);

  const summary = useMemo(() => {
    const shoppingLists = notes.filter((n) => n.kind === 'shopping');
    let plannedTotal = 0;
    let checkedTotal = 0;
    for (const list of shoppingLists) {
      for (const it of list.items) {
        const val = Number(it.estimatedPrice) || 0;
        plannedTotal += val;
        if (it.checked) checkedTotal += val;
      }
    }
    return {
      listsCount: shoppingLists.length,
      notesCount: notes.filter((n) => n.kind === 'note').length,
      plannedTotal,
      checkedTotal,
    };
  }, [notes]);

  const openCreateModal = (kind: 'shopping' | 'note') => {
    setEditingNoteId(null);
    setDraftKind(kind);
    setDraftTitle('');
    setDraftContent('');
    setDraftColor(kind === 'shopping' ? 'emerald' : 'default');
    setDraftPinned(false);
    setEditorOpen(true);
  };

  const openEditModal = (note: UserNoteItem) => {
    setEditingNoteId(note.id);
    setDraftKind(note.kind);
    setDraftTitle(note.title);
    setDraftContent(note.content);
    setDraftColor(note.color || 'default');
    setDraftPinned(note.pinned);
    setEditorOpen(true);
  };

  const handleSaveModal = (e: FormEvent) => {
    e.preventDefault();
    const title = draftTitle.trim();
    if (title.length < 2) return;

    if (editingNoteId) {
      onUpdateNote(editingNoteId, {
        title,
        content: draftContent.trim(),
        color: draftColor,
        pinned: draftPinned,
      });
    } else {
      onAddNote({
        kind: draftKind,
        title,
        content: draftContent.trim(),
        items: [],
        pinned: draftPinned,
        color: draftColor,
      });
    }
    setEditorOpen(false);
  };

  const handleAddQuickItem = (note: UserNoteItem, e: FormEvent) => {
    e.preventDefault();
    const form = quickItemByNote[note.id] ?? { name: '', quantity: '', price: '' };
    const name = form.name.trim();
    if (!name) return;

    const priceNum = Math.max(0, Number(String(form.price).replace(',', '.')) || 0);
    const nextItem: ShoppingListItem = {
      id: makeLocalId('itm'),
      name,
      quantity: form.quantity.trim() || '1x',
      estimatedPrice: priceNum,
      checked: false,
    };

    onUpdateNote(note.id, { items: [...note.items, nextItem] });
    setQuickItemByNote((prev) => ({
      ...prev,
      [note.id]: { name: '', quantity: '', price: '' },
    }));
  };

  const handleToggleItem = (note: UserNoteItem, itemId: string) => {
    onUpdateNote(note.id, {
      items: note.items.map((it) => (it.id === itemId ? { ...it, checked: !it.checked } : it)),
    });
  };

  const handleDeleteItem = (note: UserNoteItem, itemId: string) => {
    onUpdateNote(note.id, {
      items: note.items.filter((it) => it.id !== itemId),
    });
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Cabeçalho & Ações */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] sm:text-[22px] font-black text-on-surface tracking-tight">
            Bloco de Notas & Listas de Compras
          </h1>
          <p className="text-[12.5px] text-on-surface-variant">
            Organize as suas compras com preço estimado, fixe lembretes e lance despesas com 1 clique.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            className="h-10 px-4 rounded-[10px] bg-primary hover:bg-primary-container text-on-primary text-[12.5px] font-bold flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors"
            onClick={() => openCreateModal('shopping')}
            type="button"
          >
            <AppIcon name="shopping_cart" className="text-[17px]" />
            <span>Nova Lista de Compras</span>
          </button>
          <button
            className="h-10 px-4 rounded-[10px] bg-surface-container hover:bg-surface-container-high text-on-surface text-[12.5px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            onClick={() => openCreateModal('note')}
            type="button"
          >
            <AppIcon name="sticky_note" className="text-[17px]" />
            <span>Nova Nota</span>
          </button>
        </div>
      </div>

      {/* Resumo Rápido */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-[10px] bg-surface-container-lowest border border-surface-container flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-on-surface-variant uppercase">
              Listas & Notas
            </span>
            <p className="text-[18px] font-black text-on-surface mt-0.5">
              {summary.listsCount} listas · {summary.notesCount} notas
            </p>
          </div>
          <div className="w-10 h-10 rounded-[10px] bg-primary-fixed text-primary flex items-center justify-center">
            <AppIcon name="sticky_note" className="text-[20px]" />
          </div>
        </div>

        <div className="p-4 rounded-[10px] bg-surface-container-lowest border border-surface-container flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-on-surface-variant uppercase">
              Total Previsto em Listas
            </span>
            <p className="text-[18px] font-black text-on-surface mt-0.5 tabular-nums">
              {formatMoney(summary.plannedTotal, currency)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-[10px] bg-amber-100 text-amber-800 flex items-center justify-center">
            <AppIcon name="shopping_cart" className="text-[20px]" />
          </div>
        </div>

        <div className="p-4 rounded-[10px] bg-surface-container-lowest border border-surface-container flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-on-surface-variant uppercase">
              Já Marcado no Carrinho
            </span>
            <p className="text-[18px] font-black text-secondary mt-0.5 tabular-nums">
              {formatMoney(summary.checkedTotal, currency)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-[10px] bg-secondary-container text-secondary flex items-center justify-center">
            <AppIcon name="check_circle" className="text-[20px]" />
          </div>
        </div>
      </div>

      {/* Filtros & Pesquisa */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 p-1 rounded-[10px] bg-surface-container-low border border-surface-container w-fit">
          {(
            [
              { id: 'all', label: 'Todas' },
              { id: 'shopping', label: 'Listas de Compras' },
              { id: 'note', label: 'Notas Rápidas' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              className={`px-3 py-1.5 rounded-[10px] text-[12px] font-bold cursor-pointer transition-all ${
                filterKind === tab.id
                  ? 'bg-surface-container-lowest text-primary shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
              onClick={() => setFilterKind(tab.id)}
              type="button"
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <AppIcon
            name="search"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-outline text-[17px] pointer-events-none"
          />
          <input
            className="w-full h-10 pl-9 pr-3 rounded-[10px] bg-surface-container-lowest border border-surface-container text-[12.5px] text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/25"
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Pesquisar título, texto ou item..."
            type="text"
            value={searchQuery}
          />
        </div>
      </div>

      {/* Lista de Cartões */}
      {filteredNotes.length === 0 ? (
        <div className="p-10 rounded-[10px] bg-surface-container-lowest border border-surface-container text-center space-y-3">
          <div className="w-12 h-12 rounded-[10px] bg-primary-fixed text-primary mx-auto flex items-center justify-center">
            <AppIcon name="sticky_note" className="text-[24px]" />
          </div>
          <h3 className="text-[15px] font-bold text-on-surface">
            Ainda não há notas ou listas de compras
          </h3>
          <p className="text-[12px] text-on-surface-variant max-w-md mx-auto">
            Crie uma lista de compras para controlar o total antes de pagar no supermercado, ou anote lembretes rápidos.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredNotes.map((note) => {
            const colorStyle = COLOR_STYLES[note.color] ?? COLOR_STYLES.default;
            const totalList = note.items.reduce((acc, it) => acc + (Number(it.estimatedPrice) || 0), 0);
            const checkedList = note.items
              .filter((it) => it.checked)
              .reduce((acc, it) => acc + (Number(it.estimatedPrice) || 0), 0);
            const checkedCount = note.items.filter((it) => it.checked).length;
            const quickForm = quickItemByNote[note.id] ?? { name: '', quantity: '', price: '' };

            return (
              <div
                key={note.id}
                className={`p-4 sm:p-5 rounded-[10px] border shadow-xs flex flex-col justify-between gap-3 ${colorStyle.card}`}
              >
                <div className="space-y-3">
                  {/* Topo do Cartão */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-[10px] text-[10px] font-bold uppercase ${
                            note.kind === 'shopping'
                              ? 'bg-secondary-container text-secondary'
                              : 'bg-primary-fixed text-primary'
                          }`}
                        >
                          {note.kind === 'shopping' ? 'Lista de Compras' : 'Nota'}
                        </span>
                        {note.pinned && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[10px] bg-amber-100 text-amber-900 text-[10px] font-bold">
                            <AppIcon name="pin" className="text-[11px]" />
                            <span>Fixada</span>
                          </span>
                        )}
                        {note.convertedTxId && (
                          <span className="px-2 py-0.5 rounded-[10px] bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            Lançada no Extrato
                          </span>
                        )}
                      </div>
                      <h3 className="text-[15px] font-black text-on-surface mt-1.5 break-words">
                        {note.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        aria-label={note.pinned ? 'Desafixar' : 'Fixar no topo'}
                        className={`w-8 h-8 rounded-[10px] flex items-center justify-center cursor-pointer transition-colors ${
                          note.pinned
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-surface-container hover:bg-surface-container-high text-on-surface-variant'
                        }`}
                        onClick={() => onUpdateNote(note.id, { pinned: !note.pinned })}
                        title={note.pinned ? 'Desafixar' : 'Fixar no topo'}
                        type="button"
                      >
                        <AppIcon name="pin" className="text-[15px]" />
                      </button>
                      <button
                        aria-label="Editar"
                        className="w-8 h-8 rounded-[10px] bg-surface-container hover:bg-surface-container-high text-on-surface flex items-center justify-center cursor-pointer"
                        onClick={() => openEditModal(note)}
                        title="Editar título ou texto"
                        type="button"
                      >
                        <AppIcon name="edit" className="text-[15px]" />
                      </button>
                      <button
                        aria-label="Apagar"
                        className="w-8 h-8 rounded-[10px] bg-error-container/50 hover:bg-error-container text-on-error-container flex items-center justify-center cursor-pointer"
                        onClick={() => onDeleteNote(note.id)}
                        title="Apagar"
                        type="button"
                      >
                        <AppIcon name="delete" className="text-[15px]" />
                      </button>
                    </div>
                  </div>

                  {note.content && (
                    <p className="text-[12px] text-on-surface-variant whitespace-pre-line break-words">
                      {note.content}
                    </p>
                  )}

                  {/* Conteúdo específico de Lista de Compras */}
                  {note.kind === 'shopping' && (
                    <div className="space-y-2.5 pt-1">
                      <div className="flex items-center justify-between text-[11px] font-bold text-on-surface-variant bg-surface-container-low/80 px-3 py-2 rounded-[10px] border border-surface-container">
                        <span>
                          Itens: <strong className="text-on-surface">{checkedCount}/{note.items.length}</strong>
                        </span>
                        <span>
                          Marcado: <strong className="text-secondary tabular-nums">{formatMoney(checkedList, currency)}</strong>
                        </span>
                        <span>
                          Previsto: <strong className="text-on-surface tabular-nums">{formatMoney(totalList, currency)}</strong>
                        </span>
                      </div>

                      {note.items.length > 0 && (
                        <div className="divide-y divide-surface-container/70 rounded-[10px] border border-surface-container bg-surface-container-lowest">
                          {note.items.map((item) => (
                            <div
                              key={item.id}
                              className="px-3 py-2 flex items-center justify-between gap-2 text-[12px]"
                            >
                              <label className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer">
                                <input
                                  checked={item.checked}
                                  className="w-4 h-4 accent-secondary cursor-pointer shrink-0"
                                  onChange={() => handleToggleItem(note, item.id)}
                                  type="checkbox"
                                />
                                <span
                                  className={`truncate font-semibold ${
                                    item.checked ? 'line-through text-outline' : 'text-on-surface'
                                  }`}
                                >
                                  {item.name}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-surface-container text-[10px] font-bold text-on-surface-variant shrink-0">
                                  {item.quantity}
                                </span>
                              </label>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-bold text-on-surface tabular-nums">
                                  {formatMoney(item.estimatedPrice, currency)}
                                </span>
                                <button
                                  aria-label="Remover item"
                                  className="text-on-surface-variant hover:text-error cursor-pointer"
                                  onClick={() => handleDeleteItem(note, item.id)}
                                  type="button"
                                >
                                  <AppIcon name="close" className="text-[15px]" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Form rápido para adicionar item */}
                      <form
                        className="flex flex-wrap sm:flex-nowrap items-center gap-1.5"
                        onSubmit={(e) => handleAddQuickItem(note, e)}
                      >
                        <input
                          className="flex-1 min-w-[130px] h-9 px-2.5 rounded-[10px] bg-surface-container-lowest border border-surface-container text-[12px] text-on-surface placeholder:text-outline"
                          onChange={(e) =>
                            setQuickItemByNote((prev) => ({
                              ...prev,
                              [note.id]: { ...quickForm, name: e.target.value },
                            }))
                          }
                          placeholder="Adicionar item (ex: Arroz 5kg)"
                          type="text"
                          value={quickForm.name}
                        />
                        <input
                          className="w-16 h-9 px-2 rounded-[10px] bg-surface-container-lowest border border-surface-container text-[12px] text-on-surface placeholder:text-outline"
                          onChange={(e) =>
                            setQuickItemByNote((prev) => ({
                              ...prev,
                              [note.id]: { ...quickForm, quantity: e.target.value },
                            }))
                          }
                          placeholder="Qtd"
                          type="text"
                          value={quickForm.quantity}
                        />
                        <input
                          className="w-24 h-9 px-2 rounded-[10px] bg-surface-container-lowest border border-surface-container text-[12px] text-on-surface placeholder:text-outline"
                          min="0"
                          onChange={(e) =>
                            setQuickItemByNote((prev) => ({
                              ...prev,
                              [note.id]: { ...quickForm, price: e.target.value },
                            }))
                          }
                          placeholder={`Preço (${currency})`}
                          step="0.01"
                          type="number"
                          value={quickForm.price}
                        />
                        <button
                          className="h-9 px-3 rounded-[10px] bg-primary hover:bg-primary-container text-on-primary text-[12px] font-bold cursor-pointer shrink-0"
                          type="submit"
                        >
                          + Item
                        </button>
                      </form>
                    </div>
                  )}
                </div>

                {/* Rodapé do Cartão */}
                <div className="pt-2 border-t border-surface-container/60 flex items-center justify-between gap-2 text-[11px] text-on-surface-variant">
                  <span>
                    Atualizada em{' '}
                    {new Date(note.updatedAt).toLocaleString('pt-MZ', {
                      day: '2-digit',
                      month: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  {note.kind === 'shopping' && (totalList > 0 || checkedList > 0) && (
                    <button
                      className="h-8 px-3 rounded-[10px] bg-secondary hover:bg-secondary/90 text-on-secondary text-[11.5px] font-bold cursor-pointer flex items-center gap-1.5"
                      onClick={() =>
                        setConvertTarget({
                          note,
                          amount: checkedList > 0 ? checkedList : totalList,
                        })
                      }
                      type="button"
                    >
                      <AppIcon name="receipt_long" className="text-[14px]" />
                      <span>Lançar como Despesa</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Criar / Editar Nota ou Lista */}
      {editorOpen && (
        <div
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
        >
          <div className="w-full max-w-md bg-surface-container-lowest rounded-[10px] p-5 shadow-2xl border border-surface-container space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-black text-on-surface">
                {editingNoteId
                  ? 'Editar Registo'
                  : draftKind === 'shopping'
                    ? 'Nova Lista de Compras'
                    : 'Nova Nota Rápida'}
              </h3>
              <button
                aria-label="Fechar"
                className="w-8 h-8 rounded-[10px] bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-on-surface cursor-pointer"
                onClick={() => setEditorOpen(false)}
                type="button"
              >
                <AppIcon name="close" className="text-[18px]" />
              </button>
            </div>

            <form className="space-y-3" onSubmit={handleSaveModal}>
              <div>
                <label className="text-[11.5px] font-semibold text-on-surface-variant block mb-1">
                  Título *
                </label>
                <input
                  className="w-full h-10 px-3 rounded-[10px] bg-surface-container-low border border-surface-container text-[13px] text-on-surface"
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder={
                    draftKind === 'shopping'
                      ? 'Ex: Compras do Mês — Supermercado'
                      : 'Ex: Lembrete de Pagamentos'
                  }
                  required
                  type="text"
                  value={draftTitle}
                />
              </div>

              <div>
                <label className="text-[11.5px] font-semibold text-on-surface-variant block mb-1">
                  {draftKind === 'shopping' ? 'Observações (opcional)' : 'Conteúdo da Nota'}
                </label>
                <textarea
                  className="w-full p-3 rounded-[10px] bg-surface-container-low border border-surface-container text-[12.5px] text-on-surface min-h-[100px]"
                  onChange={(e) => setDraftContent(e.target.value)}
                  placeholder="Escreva aqui os detalhes..."
                  value={draftContent}
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  {(Object.keys(COLOR_STYLES) as NoteColorTag[]).map((c) => (
                    <button
                      key={c}
                      className={`px-2.5 py-1 rounded-[10px] text-[11px] font-bold border cursor-pointer ${
                        draftColor === c
                          ? 'border-primary bg-primary-fixed text-primary'
                          : 'border-surface-container bg-surface-container-low text-on-surface-variant'
                      }`}
                      onClick={() => setDraftColor(c)}
                      type="button"
                    >
                      {COLOR_STYLES[c].label}
                    </button>
                  ))}
                </div>

                <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-on-surface cursor-pointer">
                  <input
                    checked={draftPinned}
                    className="w-4 h-4 accent-primary"
                    onChange={(e) => setDraftPinned(e.target.checked)}
                    type="checkbox"
                  />
                  <span>Fixar</span>
                </label>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  className="flex-1 h-10 rounded-[10px] bg-surface-container hover:bg-surface-container-high text-on-surface text-[12.5px] font-bold cursor-pointer"
                  onClick={() => setEditorOpen(false)}
                  type="button"
                >
                  Cancelar
                </button>
                <button
                  className="flex-1 h-10 rounded-[10px] bg-primary hover:bg-primary-container text-on-primary text-[12.5px] font-bold cursor-pointer"
                  type="submit"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Lançar Lista de Compras como Despesa */}
      {convertTarget && (
        <div
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
        >
          <div className="w-full max-w-md bg-surface-container-lowest rounded-[10px] p-5 shadow-2xl border border-surface-container space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-black text-on-surface">
                Lançar Lista como Despesa
              </h3>
              <button
                aria-label="Fechar"
                className="w-8 h-8 rounded-[10px] bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-on-surface cursor-pointer"
                onClick={() => setConvertTarget(null)}
                type="button"
              >
                <AppIcon name="close" className="text-[18px]" />
              </button>
            </div>

            <p className="text-[12px] text-on-surface-variant">
              Será criada uma transação de despesa concluída para{' '}
              <strong className="text-on-surface">“{convertTarget.note.title}”</strong> no valor de{' '}
              <strong className="text-primary">{formatMoney(convertTarget.amount, currency)}</strong>.
            </p>

            <div className="space-y-3">
              <div>
                <label className="text-[11.5px] font-semibold text-on-surface-variant block mb-1">
                  Carteira / Conta de Pagamento
                </label>
                <select
                  className="w-full h-10 px-3 rounded-[10px] bg-surface-container-low border border-surface-container text-[13px] text-on-surface cursor-pointer"
                  onChange={(e) => setConvertAccount(e.target.value)}
                  value={convertAccount}
                >
                  {accountOptions.map((acc) => (
                    <option key={acc} value={acc}>
                      {acc}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11.5px] font-semibold text-on-surface-variant block mb-1">
                  Categoria da Despesa
                </label>
                <select
                  className="w-full h-10 px-3 rounded-[10px] bg-surface-container-low border border-surface-container text-[13px] text-on-surface cursor-pointer"
                  onChange={(e) => setConvertCategory(e.target.value)}
                  value={convertCategory}
                >
                  {categoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                className="flex-1 h-10 rounded-[10px] bg-surface-container hover:bg-surface-container-high text-on-surface text-[12.5px] font-bold cursor-pointer"
                onClick={() => setConvertTarget(null)}
                type="button"
              >
                Cancelar
              </button>
              <button
                className="flex-1 h-10 rounded-[10px] bg-secondary hover:bg-secondary/90 text-on-secondary text-[12.5px] font-bold cursor-pointer"
                onClick={() => {
                  onConvertListToExpense(
                    convertTarget.note,
                    convertTarget.amount,
                    convertAccount,
                    convertCategory
                  );
                  setConvertTarget(null);
                }}
                type="button"
              >
                Confirmar Despesa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
