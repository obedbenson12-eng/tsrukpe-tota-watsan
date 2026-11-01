import { useEffect, useRef, useState } from 'react';
import { Bot, Send, Loader2, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { askAssistant, getAssistantAnswer } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Textarea } from '@project/components/ui/textarea';
import { Markdown } from '@project/components/markdown';

type Msg = { role: 'user' | 'assistant'; content: string };

const SUGGESTIONS = [
  'How do I collect payment from a disconnected customer?',
  'How is a water bill calculated?',
  'How do I register a new customer?',
  'When are customers disconnected?',
];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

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
    const history = messages.slice(-10);
    setMessages((m) => [...m, { role: 'user', content: question }]);
    setText('');
    setBusy(true);
    try {
      const { id } = await askAssistant({ question, history });
      let answer: string | null = null;
      for (let i = 0; i < 40 && !answer; i++) {
        await wait(1500);
        answer = (await getAssistantAnswer({ id })).answer;
      }
      setMessages((m) => [...m, { role: 'assistant', content: answer ?? 'Sorry, I took too long to answer. Please try again.' }]);
    } catch {
      toast.error('Could not reach the AI helper. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] md:h-screen max-w-3xl mx-auto px-4 py-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="h-11 w-11 rounded-full bg-primary text-primary-foreground flex items-center justify-center"><Bot size={22} /></div>
        <div>
          <h1 className="text-xl font-bold text-foreground">Tsrukpe AI</h1>
          <p className="text-sm text-muted-foreground">Ask anything about how to use the WATSAN app</p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto rounded-2xl border border-border bg-card p-4 space-y-4">
        {messages.length === 0 && (
          <div className="text-center py-8">
            <Sparkles className="mx-auto mb-3 text-primary" />
            <p className="text-muted-foreground mb-4">Try one of these:</p>
            <div className="grid sm:grid-cols-2 gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => send(s)} className="text-left text-sm rounded-xl border border-border p-3 hover:bg-muted transition">{s}</button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${m.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground'}`}>
              {m.role === 'assistant' ? <Markdown>{m.content}</Markdown> : m.content}
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 size={16} className="animate-spin" /> Thinking…</div>
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="mt-3 flex gap-2">
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(text); } }}
          placeholder="Type your question…"
          rows={1}
          className="resize-none min-h-[44px]"
        />
        <Button type="submit" disabled={busy || !text.trim()} className="h-11 w-11 p-0 shrink-0"><Send size={18} /></Button>
      </form>
    </div>
  );
}
