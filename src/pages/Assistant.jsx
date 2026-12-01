import { useEffect, useRef, useState } from 'react';
import { Bot, LoaderCircle, Plus, Send, Sparkles } from 'lucide-react';
import Navbar from '../components/common/Navbar';
import ChatMessage from '../components/common/ChatMessage';
import api from '../lib/axios';

const SUGGESTIONS = [
  'Je cherche une maison à louer à Cotonou',
  'Comment trouver un plan de maison adapté à mon budget ?',
  'Quels documents faut-il pour publier une annonce ?',
];

export default function Assistant() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');
  const endOfMessagesRef = useRef(null);

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isSending, error]);

  const requestReply = async (conversation) => {
    setIsSending(true);
    setError('');

    try {
      const requestMessages = conversation
        .slice(-20)
        .map(({ role, content }) => ({ role, content }));
      const { data } = await api.post('/chatbot/message', { messages: requestMessages });

      if (typeof data.message !== 'string' || !data.message.trim()) {
        throw new Error('Réponse invalide reçue du chatbot.');
      }

      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: data.message,
          sources: Array.isArray(data.sources) ? data.sources : [],
          webSearchStatus: data.webSearchStatus,
        },
      ].slice(-40));
    } catch (requestError) {
      setError(
        requestError.response?.data?.error
        || requestError.message
        || 'Impossible de contacter l’assistant pour le moment.'
      );
    } finally {
      setIsSending(false);
    }
  };

  const sendMessage = async (event) => {
    event.preventDefault();
    const content = input.trim();
    if (!content || isSending) return;

    const conversation = [...messages, { role: 'user', content }];
    setMessages(conversation.slice(-40));
    setInput('');
    await requestReply(conversation);
  };

  const retryLastMessage = () => {
    if (isSending || messages.at(-1)?.role !== 'user') return;
    requestReply(messages);
  };

  const startNewConversation = () => {
    if (isSending) return;
    setMessages([]);
    setInput('');
    setError('');
  };

  return (
    <div className="min-h-screen bg-[#f7f8f4] pb-20 text-[#263329] dark:bg-[#101612] dark:text-[#e8eee8] md:pb-0">
      <Navbar />

      <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-4 pb-8 pt-24 sm:px-6 lg:px-8">
        <section className="flex min-h-[min(760px,calc(100vh-8rem))] flex-1 flex-col overflow-hidden rounded-[28px] border border-[#e4e9e1] bg-white/80 shadow-[0_24px_70px_rgba(38,60,42,0.08)] dark:border-white/10 dark:bg-[#18211a]/90">
          <header className="flex items-center justify-between gap-4 border-b border-[#e9eee7] px-5 py-4 dark:border-white/10 sm:px-7">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#eaf3e9] text-[#3A7D44] dark:bg-[#243629] dark:text-[#a4d4a8]">
                <Bot size={23} />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-base font-semibold">Logezy Assistant</h1>
                <p className="text-xs text-[#778579] dark:text-[#a5b2a6]">Votre assistant immobilier au Bénin</p>
              </div>
            </div>
            <button
              type="button"
              onClick={startNewConversation}
              disabled={isSending || messages.length === 0}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[#dfe8de] px-3 py-2 text-sm font-medium text-[#49604b] transition hover:bg-[#f1f6ef] disabled:cursor-not-allowed disabled:opacity-45 dark:border-white/10 dark:text-[#c7d6c7] dark:hover:bg-white/5"
              aria-label="Nouvelle conversation"
            >
              <Plus size={16} />
              <span className="hidden sm:inline">Nouvelle conversation</span>
            </button>
          </header>

          <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8" aria-live="polite">
            {messages.length === 0 ? (
              <div className="mx-auto flex min-h-full max-w-2xl flex-col justify-center">
                <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eaf3e9] text-[#3A7D44] dark:bg-[#243629] dark:text-[#a4d4a8]">
                  <Sparkles size={22} />
                </div>
                <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                  Parlons de votre projet immobilier.
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-6 text-[#718074] dark:text-[#afbcaf]">
                  Je peux vous aider à trouver un logement, découvrir des plans ou mieux utiliser Logezy.
                </p>
                <div className="mt-7 grid gap-3 sm:grid-cols-2">
                  {SUGGESTIONS.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => {
                        setInput(suggestion);
                        document.getElementById('assistant-message')?.focus();
                      }}
                      className="rounded-2xl border border-[#e5ebe3] bg-white/70 p-4 text-left text-sm leading-5 text-[#526254] transition hover:border-[#b8ceb9] hover:bg-[#f4f8f2] dark:border-white/10 dark:bg-white/[0.03] dark:text-[#c6d2c6] dark:hover:bg-white/[0.07]"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mx-auto flex max-w-3xl flex-col gap-6">
                {messages.map((message, index) => (
                  <ChatMessage key={`${message.role}-${index}`} message={message} />
                ))}
                {isSending && (
                  <div className="flex items-center gap-2 px-1 text-sm text-[#708073] dark:text-[#b4c1b4]">
                    <LoaderCircle size={16} className="animate-spin" />
                    L’assistant prépare sa réponse…
                  </div>
                )}
                {error && (
                  <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
                    <p>{error}</p>
                    {messages.at(-1)?.role === 'user' && (
                      <button
                        type="button"
                        onClick={retryLastMessage}
                        className="mt-2 font-semibold underline underline-offset-2"
                      >
                        Réessayer
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
            <div ref={endOfMessagesRef} />
          </div>

          <form onSubmit={sendMessage} className="border-t border-[#e9eee7] bg-white/65 p-4 dark:border-white/10 dark:bg-[#18211a]/70 sm:px-7 sm:py-5">
            <label htmlFor="assistant-message" className="sr-only">Votre message</label>
            <div className="mx-auto flex max-w-3xl items-end gap-3 rounded-2xl border border-[#dfe8de] bg-white px-3 py-2 shadow-sm focus-within:border-[#8fb592] dark:border-white/10 dark:bg-[#111914]">
              <textarea
                id="assistant-message"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                maxLength={4000}
                rows={1}
                placeholder="Écrivez votre question…"
                className="max-h-36 min-h-11 flex-1 resize-y bg-transparent px-2 py-3 text-sm outline-none placeholder:text-[#98a49a] dark:placeholder:text-[#78877a]"
              />
              <button
                type="submit"
                disabled={!input.trim() || isSending}
                aria-label="Envoyer le message"
                className="mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#3A7D44] text-white transition hover:bg-[#2D6235] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isSending ? <LoaderCircle size={18} className="animate-spin" /> : <Send size={17} />}
              </button>
            </div>
            <p className="mx-auto mt-2 max-w-3xl text-center text-[11px] text-[#8b978c] dark:text-[#89968a]">
              Les réponses peuvent contenir des informations incomplètes. Vérifiez les détails importants.
            </p>
          </form>
        </section>
      </main>
    </div>
  );
}
