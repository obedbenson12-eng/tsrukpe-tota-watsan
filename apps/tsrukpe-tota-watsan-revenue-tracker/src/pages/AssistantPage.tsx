import { useEffect, useRef, useState } from 'react';
import { Bot, ArrowUp, Sparkles, RotateCcw, Droplets, Wallet, UserPlus, CalendarClock } from 'lucide-react';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import { askAssistant, getAssistantAnswer } from 'zitejs/api';
import { Markdown } from '@project/components/markdown';

type Msg = { role: 'user' | 'assistant'; content: string; time: string };

const SUGGESTIONS = [
  { icon: Wallet, text: 'How do I collect payment from a disconnected customer?' },
  { icon: Droplets, text: 'How is a water bill calculated?' },
  { icon: UserPlus, text: 'How do I register a new customer?' },
  { icon: CalendarClock, text: "What's today's date and how much was collected this month?" },
];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const nowTime = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

function Avatar() {
  return (
    <div className="h-8 w-8 shrink-0 rounded-full bg-gradient-to-br from-primary to-primary/70 text-primary-foreground flex items-center justify-center shadow-sm">
      <Bot size={16} />
    </div>
  );
}

function Typing() {
  return (
    <div className="flex items-end gap-3">
      <Avatar />
      <div className="rounded-2xl rounded-bl-md bg-muted px-4 py-3 flex gap-1">
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-2 w-2 rounded-full bg-muted-foreground/60 animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
        ))}
      </div>
    </div>
  );
}

function Bubble({ m }: { m: Msg }) {
  const mine = m.role === 'user';
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`flex items-end gap-3 ${mine ? 'justify-end' : ''}`}>
      {!mine && <Avatar />}
      <div className={`max-w-[80%] flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
        <div className={`px-4 py-2.5 text-sm leading-relaxed shadow-sm ${mine
          ? 'bg-primary text-primary-foreground rounded-2xl rounded-br-md'
          : 'bg-card border border-border text-foreground rounded-2xl rounded-bl-md'}`}>
          {mine ? <p className="whitespace-pre-wrap">{m.content}</p> : <Markdown className="prose-sm">{m.content}</Markdown>}
        </div>
        <span className="text-[11px] text-muted-foreground mt-1 px-1">{mine ? 'You' : 'Tsru AI'} · {m.time}</span>
      </div>
    </motion.div>
  );
}

export default function AssistantPage() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy]);

  const send = async (q: string) => {
    const question = q.trim();
    if (!question || busy) return;
    const history = messages.slice(-10).map(({ role, content }) => ({ role, content }));
    setMessages((m) => [...m, { role: 'user', content: question, time: nowTime() }]);
    setText('');
    setBusy(true);
    try {
      const { id } = await askAssistant({ question, history });
      let answer: string | null = null;
      for (let i = 0; i < 40 && !answer; i++) {
        await wait(1500);
        answer = (await getAssistantAnswer({ id })).answer;
      }
      setMessages((m) => [...m, { role: 'assistant', content: answer ?? 'Sorry, I took too long to answer. Please try again.', time: nowTime() }]);
    } catch {
      toast.error('Could not reach Tsru AI. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] md:h-screen max-w-4xl mx-auto p-3 md:p-6">
      <div className="flex flex-col flex-1 min-h-0 rounded-3xl border border-border bg-background shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-gradient-to-r from-primary to-primary/80 text-primary-foreground">
          <div className="flex items-center gap-3">
            <div className="relative h-11 w-11 rounded-full bg-primary-foreground/15 backdrop-blur flex items-center justify-center ring-2 ring-primary-foreground/20">
              <Bot size={22} />
              <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-green-400 ring-2 ring-primary" />
            </div>
            <div>
              <h1 className="text-lg font-bold leading-tight">Tsru AI</h1>
              <p className="text-xs text-primary-foreground/75">WATSAN assistant · Online</p>
            </div>
          </div>
          {messages.length > 0 && (
            <button onClick={() => setMessages([])} disabled={busy} className="flex items-center gap-1.5 text-xs font-medium rounded-full px-3 py-1.5 bg-primary-foreground/15 hover:bg-primary-foreground/25 transition disabled:opacity-50">
              <RotateCcw size={13} /> New chat
            </button>
          )}
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 md:px-6 py-6 space-y-5 bg-muted/30">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center py-6">
              <div className="h-16 w-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-4">
                <Sparkles size={28} />
              </div>
              <h2 className="text-xl font-bold text-foreground">How can I help you today?</h2>
              <p className="text-sm text-muted-foreground mt-1 mb-6 max-w-sm">Ask me anything about WATSAN, the committee, billing, payments or how to use any page.</p>
              <div className="grid sm:grid-cols-2 gap-3 w-full max-w-2xl">
                {SUGGESTIONS.map(({ icon: Icon, text: s }) => (
                  <button key={s} onClick={() => send(s)} className="group flex items-start gap-3 text-left text-sm rounded-xl border border-border bg-card p-4 hover:border-primary/40 hover:shadow-md transition">
                    <Icon size={18} className="text-primary shrink-0 mt-0.5" />
                    <span className="text-foreground/90 group-hover:text-foreground">{s}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m, i) => <Bubble key={i} m={m} />)}
          {busy && <Typing />}
          <div ref={endRef} />
        </div>

        {/* Composer */}
        <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="p-3 md:p-4 border-t border-border bg-background">
          <div className="flex items-end gap-2 rounded-2xl border border-border bg-card px-3 py-2 focus-within:ring-2 focus-within:ring-primary/30 focus-within:border-primary/50 transition">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(text); } }}
              placeholder="Message Tsru AI…"
              rows={1}
              className="flex-1 resize-none bg-transparent outline-none text-sm py-2 max-h-32 placeholder:text-muted-foreground"
            />
            <button type="submit" disabled={busy || !text.trim()} className="h-9 w-9 shrink-0 rounded-xl bg-primary text-primary-foreground flex items-center justify-center hover:opacity-90 disabled:opacity-40 transition">
              <ArrowUp size={18} />
            </button>
          </div>
          <p className="text-[11px] text-center text-muted-foreground mt-2">Tsru AI can make mistakes. For urgent help call 059 323 8218.</p>
        </form>
      </div>
    </div>
  );
}
