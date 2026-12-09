import { AppIcon } from './AppIcon';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { SupportMessageItem } from '../types/finance';

interface SupportInboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  messages: SupportMessageItem[];
  onMarkRead: () => void;
  onSendMessage: (body: string) => Promise<void>;
}

const CATEGORY_LABELS: Record<string, string> = {
  boas_vindas: 'Boas-vindas',
  vencimento: 'Alerta de Plano',
  promocao: 'Promoção',
  suporte: 'Suporte',
  geral: 'Comunicado',
};

export function SupportInboxModal({
  isOpen,
  onClose,
  messages,
  onMarkRead,
  onSendMessage,
}: SupportInboxModalProps) {
  const [replyText, setReplyText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const hasUnread = messages.some((m) => m.senderRole === 'admin' && !m.isReadByUser);
    if (hasUnread) {
      onMarkRead();
    }
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [isOpen, messages, onMarkRead]);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = replyText.trim();
    if (trimmed.length < 2) {
      setErrorMsg('Escreva uma mensagem com pelo menos 2 caracteres.');
      return;
    }
    setIsSending(true);
    setErrorMsg(null);
    try {
      await onSendMessage(trimmed);
      setReplyText('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao enviar mensagem.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      aria-labelledby="support-inbox-title"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
    >
      <div className="w-full max-w-lg bg-surface-container-lowest rounded-[10px] shadow-2xl border border-surface-container flex flex-col max-h-[88vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-surface-container bg-surface-container-low/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-[10px] bg-primary-fixed text-primary flex items-center justify-center shrink-0">
              <AppIcon name="chat" className="text-[19px]" />
            </div>
            <div className="min-w-0">
              <h3 className="text-[15px] font-black text-on-surface truncate" id="support-inbox-title">
                Mensagens & Suporte FinTrack
              </h3>
              <p className="text-[11px] text-on-surface-variant truncate">
                Atendimento em tempo real com a equipa FinTrack
              </p>
            </div>
          </div>
          <button
            aria-label="Fechar"
            className="w-8 h-8 rounded-[10px] bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-on-surface cursor-pointer shrink-0"
            onClick={onClose}
            type="button"
          >
            <AppIcon name="close" className="text-[18px]" />
          </button>
        </div>

        {/* Thread */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-surface-container-lowest">
          {messages.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-surface-container mx-auto flex items-center justify-center text-on-surface-variant">
                <AppIcon name="chat" className="text-[22px]" />
              </div>
              <p className="text-[13px] font-bold text-on-surface">
                Ainda não há mensagens
              </p>
              <p className="text-[11.5px] text-on-surface-variant max-w-xs mx-auto">
                Envie uma pergunta abaixo para falar diretamente com o suporte do FinTrack dentro do app.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isAdmin = msg.senderRole === 'admin';
              const catLabel = CATEGORY_LABELS[msg.category] || 'Mensagem';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isAdmin ? 'items-start' : 'items-end'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-[10px] p-3 border text-[12px] space-y-1 ${
                      isAdmin
                        ? 'bg-surface-container-low border-surface-container text-on-surface'
                        : 'bg-primary text-on-primary border-primary'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
                      <span className={isAdmin ? 'text-primary' : 'text-on-primary/90'}>
                        {isAdmin ? `Equipa FinTrack · ${catLabel}` : 'Você'}
                      </span>
                      <span className={isAdmin ? 'text-on-surface-variant' : 'text-on-primary/75'}>
                        {new Date(msg.createdAt).toLocaleString('pt-MZ', {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    {msg.title && isAdmin && (
                      <p className="font-extrabold text-[12px] text-on-surface">
                        {msg.title}
                      </p>
                    )}
                    <p className="whitespace-pre-line leading-relaxed break-words">
                      {msg.body}
                    </p>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Composer */}
        <form
          className="p-3.5 border-t border-surface-container bg-surface-container-low/50 space-y-2"
          onSubmit={handleSubmit}
        >
          {errorMsg && (
            <div className="p-2 rounded-[10px] bg-error-container text-on-error-container text-[11px] font-semibold break-words">
              {errorMsg}
            </div>
          )}
          <div className="flex items-center gap-2">
            <input
              className="flex-1 h-10 px-3 rounded-[10px] bg-surface-container-lowest border border-surface-container text-[12.5px] text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/25"
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Escreva a sua mensagem para o suporte..."
              type="text"
              value={replyText}
            />
            <button
              className="h-10 px-4 rounded-[10px] bg-primary hover:bg-primary-container text-on-primary text-[12px] font-bold cursor-pointer disabled:opacity-60 shrink-0"
              disabled={isSending}
              type="submit"
            >
              {isSending ? 'A enviar...' : 'Enviar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
