import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Code2,
  KeyRound,
  MessageSquare,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

const STARTER_QUESTIONS = [
  'Which department shows the highest attrition rate and how does overtime compare?',
  'What is the relationship between job satisfaction levels and employee departures?',
  'Which departments should be treated cautiously due to small sample sizes?',
  'Suggest a 90-day retention focus based strictly on these numbers.',
];

export default function AiInsightsTab({
  dataset,
  aiPayloadPreview,
  latestReport,
  onReportGenerated,
  onOpenSettings,
}) {
  const { user, availableModels, updateSettings } = useAuth();
  const [model, setModel] = useState(user?.preferred_model || 'llama-3.3-70b-versatile');
  const [promptVersion, setPromptVersion] = useState(user?.prompt_version || 'v2');
  const [generating, setGenerating] = useState(false);
  const [aiError, setAiError] = useState('');
  const [showPayload, setShowPayload] = useState(false);
  const [inlineKey, setInlineKey] = useState('');
  const [savingKey, setSavingKey] = useState(false);

  // Chat state
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [chatError, setChatError] = useState('');

  useEffect(() => {
    if (user?.preferred_model) setModel(user.preferred_model);
    if (user?.prompt_version) setPromptVersion(user.prompt_version);
  }, [user?.preferred_model, user?.prompt_version]);

  useEffect(() => {
    if (!dataset?.id) return;
    api
      .getChatHistory(dataset.id)
      .then((res) => setMessages(res.messages || []))
      .catch(() => setMessages([]));
  }, [dataset?.id]);

  const handleGenerate = async (mode = 'groq') => {
    if (!dataset?.id) return;
    setAiError('');
    setGenerating(true);
    try {
      const res = await api.analyzeWithGroq(dataset.id, {
        model,
        prompt_version: promptVersion,
        mode,
      });
      onReportGenerated(res.report);
    } catch (err) {
      setAiError(err.message || 'AI analysis failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleQuickSaveKey = async (e) => {
    e.preventDefault();
    if (!inlineKey.trim()) return;
    setSavingKey(true);
    setAiError('');
    try {
      await updateSettings({ groq_api_key: inlineKey.trim() });
      setInlineKey('');
    } catch (err) {
      setAiError(err.message || 'Could not save key.');
    } finally {
      setSavingKey(false);
    }
  };

  const handleAsk = async (qText) => {
    const q = (qText ?? question).trim();
    if (!q || !dataset?.id) return;
    setChatError('');
    setSendingChat(true);
    if (qText === undefined) setQuestion('');
    try {
      const chatMode = user?.has_groq_api_key ? 'groq' : 'statistical';
      const res = await api.sendChatQuestion(dataset.id, { question: q, model, mode: chatMode });
      setMessages((prev) => [...prev, res.user_message, res.assistant_message]);
    } catch (err) {
      setChatError(err.message || 'Could not get response.');
    } finally {
      setSendingChat(false);
    }
  };

  const handleClearChat = async () => {
    if (!dataset?.id) return;
    await api.clearChatHistory(dataset.id);
    setMessages([]);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Groq AI Attrition Intelligence Studio
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Generate executive leadership briefings, risk factors, and retention actions verified against pandas tables
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            {availableModels.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>

          <select
            value={promptVersion}
            onChange={(e) => setPromptVersion(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            <option value="v2">Prompt v2 (Strict)</option>
            <option value="v1">Prompt v1 (Baseline)</option>
          </select>

          <button onClick={() => handleGenerate('groq')} disabled={generating} className="btn-primary">
            <Sparkles className="w-4 h-4" />
            <span>{generating ? 'Analyzing...' : 'Generate Groq AI Briefing'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleGenerate('statistical')}
            disabled={generating}
            className="btn-secondary text-xs"
            title="Generate a verified statistical briefing directly from pandas without calling Groq"
          >
            <span>Statistical Summary (Offline)</span>
          </button>
        </div>
      </div>

      {/* Inline Quick Groq Key Setup when no key is configured */}
      {!user?.has_groq_api_key && (
        <form
          onSubmit={handleQuickSaveKey}
          className="glass-card rounded-2xl p-4 border-amber-500/30 bg-amber-500/5 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-200">
            <KeyRound className="w-4 h-4 text-amber-500 shrink-0" />
            <span>
              <strong>Groq API Key not set:</strong> Paste your key to run live LLM insights &amp; Q&amp;A, or use <strong>Statistical Summary (Offline)</strong> above.
            </span>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <input
              type="password"
              value={inlineKey}
              onChange={(e) => setInlineKey(e.target.value)}
              placeholder="gsk_..."
              className="flex-1 sm:w-56 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
            />
            <button type="submit" disabled={savingKey || !inlineKey.trim()} className="btn-primary !py-1.5 !px-3 text-xs">
              {savingKey ? 'Saving...' : 'Save Key'}
            </button>
          </div>
        </form>
      )}

      {/* Privacy & Key Status Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-500/25 bg-indigo-500/10 px-4 py-3 text-xs text-indigo-800 dark:text-indigo-200">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-4 h-4 text-indigo-500 shrink-0" />
          <span>
            <strong>Privacy Guard Active:</strong> Only aggregated summary tables are sent to Groq. Employee IDs and raw rows never leave your server.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPayload((s) => !s)}
            className="inline-flex items-center gap-1 font-semibold underline hover:text-indigo-500"
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>{showPayload ? 'Hide Payload' : 'Inspect AI Payload'}</span>
          </button>
          {!user?.has_groq_api_key && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 font-semibold text-white hover:bg-amber-400"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>AI Settings</span>
            </button>
          )}
        </div>
      </div>

      {showPayload && (
        <div className="glass-card rounded-2xl p-4">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
            Exact Aggregate JSON Payload Sent to Groq (zero emp_id / personal data):
          </div>
          <pre className="text-xs font-mono bg-slate-950 text-emerald-300 rounded-xl p-4 overflow-x-auto max-h-64">
            {aiPayloadPreview}
          </pre>
        </div>
      )}

      {aiError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-600 dark:text-rose-300">
          <span>{aiError}</span>
          {aiError.includes('GROQ_API_KEY') && (
            <button onClick={onOpenSettings} className="btn-secondary !py-1.5 text-xs">
              Configure Groq API Key
            </button>
          )}
        </div>
      )}

      {/* AI Report Output */}
      {latestReport ? (
        <div className="space-y-5">
          <div
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold ${
              latestReport.verified
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
            }`}
          >
            <div className="flex items-center gap-2">
              {latestReport.verified ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  <span>Fact-Check Passed: Every figure quoted by Groq matches the computed pandas tables.</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  <span>
                    Warning: AI quoted number(s) not found in summary tables:{' '}
                    {latestReport.unsupported_figures.join(', ')}
                  </span>
                </>
              )}
            </div>
            <span className="text-[11px] opacity-80">
              {latestReport.model_used} · {latestReport.created_at}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 glass-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Executive Leadership Briefing</h3>
                <span className="text-xs px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 font-semibold">
                  {latestReport.briefing.split(/\s+/).length} words
                </span>
              </div>
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-line">
                {latestReport.briefing}
              </p>
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                Responsible AI Notice: These insights reflect statistical associations in aggregated data. Correlation does not prove causation.
              </div>
            </div>

            <div className="lg:col-span-5 glass-card rounded-2xl p-6 space-y-3">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Top 3 Risk Factors</h3>
              <div className="space-y-3">
                {latestReport.risk_factors.map((rf, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className="h-6 w-6 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center justify-center shrink-0">
                        {i + 1}
                      </span>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">{rf.factor}</div>
                    </div>
                    <div className="text-xs text-indigo-600 dark:text-indigo-400 font-medium mt-1.5 pl-8">
                      {rf.figure}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Retention Actions */}
          <div className="glass-card rounded-2xl p-6">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">
              AI-Recommended Retention Actions
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {latestReport.actions.map((act, i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 p-4 flex flex-col justify-between"
                >
                  <div>
                    <span className="inline-flex items-center rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
                      Target: {act.target_group}
                    </span>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-2.5">{act.action}</h4>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 leading-relaxed">
                    {act.reason}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="glass-card rounded-2xl p-8 text-center space-y-4">
          <div className="h-14 w-14 mx-auto rounded-2xl bg-gradient-to-br from-blue-500/15 to-violet-500/15 flex items-center justify-center text-indigo-500">
            <Bot className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Generate Retention Recommendations</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-lg mx-auto mt-1">
              Get a verified executive briefing, top 3 statistical risk factors, and 3 targeted retention actions grounded in your dataset&apos;s exact numbers.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => handleGenerate(user?.has_groq_api_key ? 'groq' : 'statistical')}
              disabled={generating}
              className="btn-primary"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {generating
                  ? 'Analyzing...'
                  : user?.has_groq_api_key
                  ? 'Generate Groq AI Briefing'
                  : 'Generate Smart Recommendations (Instant)'}
              </span>
            </button>
            {user?.has_groq_api_key && (
              <button
                type="button"
                onClick={() => handleGenerate('statistical')}
                disabled={generating}
                className="btn-secondary text-xs"
              >
                Use Offline Statistical Engine
              </button>
            )}
          </div>
        </div>
      )}

      {/* Interactive Groq HR Q&A Assistant */}
      <div className="glass-card rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-violet-500/10 text-violet-500">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Interactive HR Analytics Q&amp;A{' '}
                <span className="ml-1.5 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-600 dark:text-violet-300">
                  {user?.has_groq_api_key ? 'Groq Live' : 'Statistical Engine'}
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ask follow-up questions grounded strictly in this dataset&apos;s aggregated metrics
              </p>
            </div>
          </div>
          {messages.length > 0 && (
            <button onClick={handleClearChat} className="btn-secondary !py-1.5 !px-3 text-xs text-rose-500">
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {STARTER_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={sendingChat}
              onClick={() => handleAsk(q)}
              className="text-left text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-1.5 text-slate-600 dark:text-slate-300 hover:border-indigo-500/50 hover:text-indigo-500 transition"
            >
              {q}
            </button>
          ))}
        </div>

        {messages.length > 0 && (
          <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
            {messages.map((m, idx) => (
              <div
                key={m.id || idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}
          </div>
        )}

        {chatError && (
          <div className="text-xs text-rose-500 font-medium">{chatError}</div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk();
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask Groq about department rates, overtime impact, or retention priorities..."
            className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-900 dark:text-white"
          />
          <button type="submit" disabled={sendingChat || !question.trim()} className="btn-primary">
            <Send className="w-4 h-4" />
            <span>{sendingChat ? 'Thinking...' : 'Ask'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
