import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Bot, Copy, FileText, Flame, Send, Sparkles, Trash2, TrendingDown } from 'lucide-react';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Avatar } from '../../components/common/Avatar';
import { useAuth } from '../../context/AuthContext';
import { aiService, type AiStatus } from '../../services/aiService';
import { getApiErrorMessage } from '../../utils/apiError';

type Message = { id: string; sender: 'user' | 'assistant'; content: string; timestamp: string; model?: string; fallback?: boolean; fallbackReason?: string; sources?: { documentId: string; fileName: string; excerpt: string }[] };

export const AiAssistantPage: React.FC = () => {
  const reduceMotion = useReducedMotion();
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<AiStatus>();
  const [statusLoaded, setStatusLoaded] = useState(false);
  const [lastPrompt, setLastPrompt] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    aiService.status().then(setStatus).catch(() => setStatus(undefined)).finally(() => setStatusLoaded(true));
  }, []);
  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' }); }, [messages, isTyping, reduceMotion]);

  const suggestedPrompts = [
    { icon: Flame, label: 'Triage a ticket', prompt: 'How should I triage an urgent customer support issue?' },
    { icon: Sparkles, label: 'Draft a customer reply', prompt: 'Help me draft a professional reply to a customer reporting a service interruption.' },
    { icon: TrendingDown, label: 'Understand sentiment', prompt: 'What signals indicate a customer may be frustrated, and how should I respond?' },
    { icon: FileText, label: 'Summarize an issue', prompt: 'What information should I include in a concise support ticket summary?' },
  ];
  const questionCount = messages.filter((message) => message.sender === 'user').length;
  const latestQuestion = [...messages].reverse().find((message) => message.sender === 'user')?.content;
  const latestSourcedAnswer = [...messages].reverse().find((message) => message.sender === 'assistant' && message.sources?.length);

  const send = async (raw: string) => {
    const prompt = raw.trim();
    if (!prompt || isTyping) return;
    setLastPrompt(prompt);
    setInputText('');
    setError('');
    setMessages((prev) => [...prev, { id: crypto.randomUUID(), sender: 'user', content: prompt, timestamp: new Date().toISOString() }]);
    const assistantId = crypto.randomUUID();
    setMessages((prev) => [...prev, { id: assistantId, sender: 'assistant', content: '', timestamp: new Date().toISOString() }]);
    setIsTyping(true);
    try {
      const reply = await aiService.streamChat(prompt, (token) => {
        setMessages((prev) => prev.map((message) => message.id === assistantId ? { ...message, content: message.content + token } : message));
      });
      setMessages((prev) => prev.map((message) => message.id === assistantId
        ? { ...message, content: reply.reply, model: reply.modelName, fallback: !reply.aiGenerated, fallbackReason: reply.fallbackReason, sources: reply.knowledgeSources }
        : message));
    } catch (err) {
      setMessages((prev) => prev.filter((message) => message.id !== assistantId));
      setError(getApiErrorMessage(err, 'Could not reach the AI assistant. Please retry.'));
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[520px] max-w-6xl flex-col space-y-4">
      <div className="flex items-center justify-between pb-2 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <motion.div whileHover={reduceMotion ? undefined : { scale: 1.04, rotate: -3 }} transition={{ duration: 0.18 }} className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-accent-violet to-accent-blue flex items-center justify-center shadow-glow-violet text-white"><Bot className="w-5 h-5" /></motion.div>
          <div>
            <div className="flex items-center gap-2"><h1 className="text-lg sm:text-xl font-extrabold text-white">ResolveAI Support Copilot</h1><Badge variant={status?.available ? 'success' : 'warning'} dot>{!statusLoaded ? 'Checking AI' : status?.available ? `${status.modelName} available` : status?.configured && status.enabled ? 'Gemini not verified' : 'Fallback mode'}</Badge></div>
            <p className="text-xs text-slate-400">AI suggestions use your authorized support context and require agent review before action.</p>
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={() => { setMessages([]); setError(''); }} leftIcon={<Trash2 className="w-3.5 h-3.5 text-slate-400" />}>Reset Session</Button>
      </div>

      {statusLoaded && (!status || !status.available) && <div role="status" className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-800">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{!status ? 'AI connection status is unavailable. Requests may fail until the backend connection is restored.' : !status.enabled ? 'Gemini is disabled. The assistant may return a clearly labeled fallback response.' : !status.configured ? 'Gemini is not configured. The assistant may return a clearly labeled fallback response.' : 'Gemini has not completed a recent successful request. The assistant will clearly label any fallback response.'}</span>
      </div>}

      <div className="grid min-h-[440px] flex-1 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
      <Card className="flex min-h-[440px] flex-col justify-between overflow-y-auto border-indigo-100 bg-slate-900/90 p-4 shadow-[0_10px_40px_rgba(99,102,241,.08)] sm:p-6">
        <div className="space-y-6">
          <AnimatePresence initial={false}>
            {messages.map((msg) => {
              const assistant = msg.sender === 'assistant';
              return <motion.div key={msg.id} initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: reduceMotion ? 0 : 0.22 }} className={`flex items-start gap-3.5 ${assistant ? 'justify-start' : 'justify-end'}`}>
                {assistant && <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-accent-violet to-accent-blue flex items-center justify-center text-white shrink-0 shadow-glow-violet mt-1"><Bot className="w-4 h-4" /></div>}
                <div className={`max-w-2xl rounded-2xl p-4 text-xs sm:text-sm leading-relaxed ${assistant ? 'bg-slate-850 border border-slate-750 text-slate-100 shadow-md' : 'bg-[#4568e8] text-white shadow-sm font-medium'}`}>
                  <div className="whitespace-pre-wrap font-sans">{msg.content || (isTyping && assistant ? 'Thinking…' : '')}</div>
                  {assistant && msg.content && <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-200 pt-2 text-[10px] text-slate-500"><span>{msg.fallback ? (msg.fallbackReason ? 'Fallback response' : 'Unverified response') : msg.model || status?.modelName || 'AI response'}</span><button type="button" onClick={() => { void navigator.clipboard?.writeText(msg.content); }} className="inline-flex items-center gap-1 hover:text-slate-800"><Copy className="w-3 h-3" /> Copy</button><span>Review any suggested reply before sending.</span></div>}
                  {assistant && msg.sources?.length ? <div className="mt-3 space-y-2 border-t border-slate-200 pt-3"><div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Retrieved sources</div>{msg.sources.map((source, index) => <motion.div key={`${source.documentId}-${index}`} initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.18, delay: reduceMotion ? 0 : index * 0.035 }} className="rounded-md border border-slate-200 bg-white/70 p-2"><div className="text-[10px] font-semibold text-indigo-700">[{index + 1}] {source.fileName}</div><p className="mt-1 line-clamp-3 text-[10px] leading-4 text-slate-500">{source.excerpt}</p></motion.div>)}</div> : null}
                  <div className={`text-[10px] mt-2 font-mono ${assistant ? 'text-slate-400' : 'text-purple-200'}`}>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                </div>
                {!assistant && <Avatar src={user?.avatarUrl} name={user?.fullName || user?.email || 'User'} size="sm" />}
              </motion.div>;
            })}
          </AnimatePresence>
          {error && <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">{error}<button className="ml-3 underline" onClick={() => send(lastPrompt)}>Retry</button></div>}
          {isTyping && <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-3.5"><motion.div animate={reduceMotion ? undefined : { scale: [1, 1.04, 1] }} transition={reduceMotion ? undefined : { duration: 1.4, repeat: Infinity }} className="w-8 h-8 rounded-xl bg-accent-violet flex items-center justify-center text-white"><Bot className="w-4 h-4" /></motion.div><div role="status" aria-live="polite" className="px-4 py-3 rounded-2xl bg-slate-850 border border-slate-750 flex items-center gap-1.5">{[0, 1, 2].map((dot) => <motion.span key={dot} className="w-2 h-2 rounded-full bg-accent-violet" animate={reduceMotion ? undefined : { opacity: [0.35, 1, 0.35], y: [0, -2, 0] }} transition={reduceMotion ? undefined : { duration: 0.9, repeat: Infinity, delay: dot * 0.14 }} />)}<span className="text-[11px] text-slate-400 ml-2">{status?.available ? 'Gemini is responding…' : 'Assistant is responding…'}</span></div></motion.div>}
          <div ref={messagesEndRef} />
        </div>
        {messages.length === 0 && <div className="mt-8 pt-4 border-t border-slate-800"><div className="text-xs font-semibold text-slate-400 mb-3 flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5 text-accent-violet" />Suggested prompts</div><div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">{suggestedPrompts.map(({ icon: Icon, label, prompt }) => <button key={label} onClick={() => send(prompt)} className="p-3 rounded-xl bg-slate-850/60 hover:bg-slate-800/80 border border-slate-750 text-left hover:border-accent-violet/40"><div className="flex items-center gap-2 mb-1"><Icon className="w-3.5 h-3.5 text-accent-violet" /><span className="text-xs font-bold text-slate-200">{label}</span></div><p className="text-[11px] text-slate-400 truncate">{prompt}</p></button>)}</div></div>}
      </Card>
      <aside className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:flex xl:flex-col">
        <Card className="p-4">
          <div className="mb-3 flex items-center gap-2"><FileText className="h-4 w-4 text-indigo-600" /><h2 className="text-xs font-bold text-slate-800">Session overview</h2></div>
          <p className="text-2xl font-bold text-slate-800">{questionCount}</p><p className="text-[10px] text-slate-500">Questions in this session</p>
          {latestQuestion && <div className="mt-3 border-t border-slate-100 pt-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Latest question</p><p className="mt-1 line-clamp-4 text-xs leading-5 text-slate-700">{latestQuestion}</p></div>}
        </Card>
        <Card className="p-4">
          <div className="mb-3 flex items-center gap-2"><Sparkles className="h-4 w-4 text-indigo-600" /><h2 className="text-xs font-bold text-slate-800">Response details</h2></div>
          <div className="space-y-3 text-[11px]">
            <div><div className="font-semibold text-slate-700">Confidence</div><p className="mt-0.5 text-slate-500">Not provided by the current AI API.</p></div>
            <div><div className="font-semibold text-slate-700">Sentiment</div><p className="mt-0.5 text-slate-500">Available through ticket analysis, not general chat.</p></div>
            <div><div className="font-semibold text-slate-700">Human review</div><p className="mt-0.5 text-slate-500">Replies stay in this workspace. Review and copy them before sending.</p></div>
          </div>
          {latestSourcedAnswer?.sources?.length ? <div className="mt-3 border-t border-slate-100 pt-3"><p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Latest answer sources</p>{latestSourcedAnswer.sources.map((source, index) => <div key={`${source.documentId}-${index}`} className="mb-1 truncate text-[10px] text-indigo-700">[{index + 1}] {source.fileName}</div>)}</div> : <p className="mt-3 border-t border-slate-100 pt-3 text-[10px] text-slate-500">No knowledge source was cited in the latest answer.</p>}
        </Card>
      </aside>
      </div>
      <form onSubmit={(event) => { event.preventDefault(); void send(inputText); }} className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
        <input value={inputText} onChange={(event) => setInputText(event.target.value)} placeholder="Ask the support copilot…" className="flex-1 bg-transparent px-3 py-2 text-xs sm:text-sm text-slate-100 placeholder-slate-400 focus:outline-none" />
        <Button type="submit" variant="primary" size="sm" disabled={!inputText.trim() || isTyping} isLoading={isTyping} rightIcon={<Send className="w-3.5 h-3.5" />}>Send</Button>
      </form>
    </div>
  );
};
