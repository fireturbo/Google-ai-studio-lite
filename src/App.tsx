/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  MessageSquare,
  Plus,
  Trash2,
  Send,
  Settings,
  Sliders,
  Cpu,
  RefreshCw,
  Copy,
  Check,
  Code,
  Smartphone,
  WifiOff,
  Menu,
  X,
  ChevronDown,
  Globe,
  Gauge,
  HelpCircle,
  FolderOpen
} from 'lucide-react';

interface ModelInfo {
  id: string;
  name: string;
  type: string;
  context: string;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  createdAt: string;
}

export default function App() {
  const [models, setModels] = useState<ModelInfo[]>([
    { id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen (Fast & General)', type: 'Standard', context: '1M' },
    { id: 'gemini-4-neon', name: 'Gemini 4 Neon (Advanced Reasoning)', type: 'Paid', context: '2M' },
    { id: 'gemini-4-carbon', name: 'Gemini 4 Carbon (Deep Root-Cause)', type: 'Paid', context: '2M' },
    { id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash Lite (Eco)', type: 'Standard', context: '1M' },
  ]);

  const [selectedModel, setSelectedModel] = useState<string>('gemini-4-hydrogen');
  const [systemInstruction, setSystemInstruction] = useState<string>('You are a helpful AI assistant built on Google AI Studio.');
  const [thinkingLevel, setThinkingLevel] = useState<string>('high');
  const [seed, setSeed] = useState<number>(42);

  // Chat Sessions state
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string>('');
  const [inputMessage, setInputMessage] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // UI state
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [androidModalOpen, setAndroidModalOpen] = useState<boolean>(false);
  const [bandwidthSaver, setBandwidthSaver] = useState<boolean>(true); // No-preview bandwidth saver
  const [lang, setLang] = useState<'ar' | 'en'>('ar');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch('/api/models')
      .then(res => res.json())
      .then(data => {
        if (data.models) setModels(data.models);
      })
      .catch(err => console.error('Failed to load models:', err));

    // Load sessions from localStorage
    const saved = localStorage.getItem('chatgpt_sessions_v1');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setSessions(parsed);
        if (parsed.length > 0) {
          setCurrentSessionId(parsed[0].id);
        } else {
          createNewChat(parsed);
        }
      } catch (e) {
        createNewChat();
      }
    } else {
      createNewChat();
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [sessions, currentSessionId, loading]);

  const createNewChat = (existingSessions = sessions) => {
    const newSession: ChatSession = {
      id: Date.now().toString(),
      title: lang === 'ar' ? 'محادثة جديدة' : 'New chat',
      messages: [],
      createdAt: new Date().toLocaleTimeString()
    };
    const updated = [newSession, ...existingSessions];
    setSessions(updated);
    setCurrentSessionId(newSession.id);
    localStorage.setItem('chatgpt_sessions_v1', JSON.stringify(updated));
  };

  const deleteSession = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const updated = sessions.filter(s => s.id !== id);
    setSessions(updated);
    localStorage.setItem('chatgpt_sessions_v1', JSON.stringify(updated));
    if (currentSessionId === id && updated.length > 0) {
      setCurrentSessionId(updated[0].id);
    } else if (updated.length === 0) {
      createNewChat([]);
    }
  };

  const getCurrentMessages = (): Message[] => {
    const current = sessions.find(s => s.id === currentSessionId);
    return current ? current.messages : [];
  };

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || loading) return;

    const userText = inputMessage;
    setInputMessage('');
    setLoading(true);
    setErrorMsg(null);

    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: userText,
      timestamp: new Date().toLocaleTimeString()
    };

    // Update session messages
    let updatedSessions = sessions.map(session => {
      if (session.id === currentSessionId) {
        const isFirst = session.messages.length === 0;
        return {
          ...session,
          title: isFirst ? (userText.slice(0, 30) + (userText.length > 30 ? '...' : '')) : session.title,
          messages: [...session.messages, userMsg]
        };
      }
      return session;
    });
    setSessions(updatedSessions);
    localStorage.setItem('chatgpt_sessions_v1', JSON.stringify(updatedSessions));

    try {
      const activeSession = updatedSessions.find(s => s.id === currentSessionId);
      const historyPayload = activeSession ? activeSession.messages.slice(0, -1).map(m => ({
        prompt: m.role === 'user' ? m.content : '',
        output: m.role === 'assistant' ? m.content : ''
      })) : [];

      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: selectedModel,
          input: userText,
          system_instruction: systemInstruction,
          generation_config: {
            thinking_level: thinkingLevel,
            seed: Number(seed)
          },
          history: historyPayload
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Server error occurred.');
      }

      const assistantMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: data.output_text || (lang === 'ar' ? 'عذراً، لم يتم استلام رد.' : 'Sorry, no response received.'),
        timestamp: new Date().toLocaleTimeString()
      };

      updatedSessions = updatedSessions.map(session => {
        if (session.id === currentSessionId) {
          return {
            ...session,
            messages: [...session.messages, assistantMsg]
          };
        }
        return session;
      });
      setSessions(updatedSessions);
      localStorage.setItem('chatgpt_sessions_v1', JSON.stringify(updatedSessions));
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to generate response.');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className={`min-h-screen bg-[#212121] text-slate-100 flex font-sans ${lang === 'ar' ? 'rtl' : 'ltr'}`}>
      {/* Sidebar (ChatGPT style) */}
      <aside className={`fixed md:static inset-y-0 z-40 w-72 bg-[#171717] border-r border-[#2f2f2f] flex flex-col transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : (lang === 'ar' ? 'translate-x-72 md:translate-x-0' : '-translate-x-72 md:translate-x-0')} ${sidebarOpen ? '' : 'md:w-0 md:overflow-hidden'}`}>
        {/* Top new chat */}
        <div className="p-3 flex items-center justify-between gap-2">
          <button
            onClick={() => createNewChat()}
            className="flex-1 flex items-center justify-between px-3 py-2.5 rounded-xl border border-[#2f2f2f] hover:bg-[#212121] text-sm font-medium transition group"
          >
            <div className="flex items-center space-x-2 rtl:space-x-reverse">
              <div className="w-6 h-6 rounded-lg bg-blue-600/20 text-blue-400 flex items-center justify-center">
                <Sparkles className="w-3.5 h-3.5" />
              </div>
              <span>{lang === 'ar' ? 'محادثة جديدة' : 'New chat'}</span>
            </div>
            <Plus className="w-4 h-4 text-slate-400 group-hover:text-white" />
          </button>
          
          <button
            onClick={() => setSidebarOpen(false)}
            className="md:hidden p-2.5 rounded-xl hover:bg-[#212121] text-slate-400"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Chat History List */}
        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
          <div className="text-xs font-semibold text-slate-500 px-3 py-1 uppercase tracking-wider">
            {lang === 'ar' ? 'السجل' : 'Recent'}
          </div>
          {sessions.map(s => (
            <div
              key={s.id}
              onClick={() => setCurrentSessionId(s.id)}
              className={`group flex items-center justify-between px-3 py-2.5 rounded-xl text-sm cursor-pointer transition ${
                s.id === currentSessionId ? 'bg-[#212121] text-white font-medium' : 'text-slate-400 hover:bg-[#212121]/50 hover:text-slate-200'
              }`}
            >
              <div className="flex items-center space-x-2.5 rtl:space-x-reverse truncate">
                <MessageSquare className="w-4 h-4 shrink-0 text-slate-500" />
                <span className="truncate">{s.title}</span>
              </div>
              <button
                onClick={(e) => deleteSession(e, s.id)}
                className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-red-400 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* Sidebar Footer Controls */}
        <div className="p-3 border-t border-[#2f2f2f] space-y-2">
          {/* Bandwidth Saver Toggle */}
          <button
            onClick={() => setBandwidthSaver(!bandwidthSaver)}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium border transition ${
              bandwidthSaver ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-[#212121] border-[#2f2f2f] text-slate-300'
            }`}
          >
            <div className="flex items-center space-x-2 rtl:space-x-reverse">
              <WifiOff className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'وضع توفير الإنترنت' : 'Data Saver'}</span>
            </div>
            <span className={`w-2 h-2 rounded-full ${bandwidthSaver ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'}`} />
          </button>

          <div className="flex items-center justify-between pt-1">
            <button
              onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
              className="flex items-center space-x-1.5 rtl:space-x-reverse px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#212121] hover:bg-[#2a2a2a] text-slate-300 border border-[#2f2f2f]"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'English' : 'العربية'}</span>
            </button>

            <button
              onClick={() => setAndroidModalOpen(true)}
              className="flex items-center space-x-1.5 rtl:space-x-reverse px-2.5 py-1.5 rounded-lg text-xs font-medium bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30 border border-emerald-500/30"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>APK</span>
            </button>

            <button
              onClick={() => setSettingsOpen(!settingsOpen)}
              className="p-2 rounded-lg bg-[#212121] hover:bg-[#2a2a2a] text-slate-300 border border-[#2f2f2f]"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Chat Area */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden bg-[#212121]">
        {/* Top Bar */}
        <header className="h-14 border-b border-[#2f2f2f] px-4 flex items-center justify-between bg-[#212121]/80 backdrop-blur z-20">
          <div className="flex items-center space-x-3 rtl:space-x-reverse">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 rounded-xl hover:bg-[#2f2f2f] text-slate-300"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Model Selector Dropdown */}
            <div className="relative">
              <select
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                className="appearance-none bg-[#2f2f2f]/60 hover:bg-[#2f2f2f] border border-[#3f3f3f] rounded-xl px-3 py-1.5 text-sm font-medium text-slate-200 pr-8 focus:outline-none cursor-pointer transition"
              >
                {models.map(m => (
                  <option key={m.id} value={m.id} className="bg-[#212121] text-slate-200">
                    {m.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-2.5 top-2.5 w-4 h-4 text-slate-400 pointer-events-none" />
            </div>
          </div>

          <div className="flex items-center space-x-2 rtl:space-x-reverse text-xs text-slate-400">
            <span className="hidden sm:inline">Google AI Studio</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
          </div>
        </header>

        {/* Settings Modal / Drawer */}
        {settingsOpen && (
          <div className="absolute inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-[#171717] border border-[#2f2f2f] rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white flex items-center space-x-2 rtl:space-x-reverse">
                  <Settings className="w-5 h-5 text-blue-400" />
                  <span>{lang === 'ar' ? 'إعدادات النموذج والذكاء الاصطناعي' : 'Model Settings'}</span>
                </h3>
                <button onClick={() => setSettingsOpen(false)} className="text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">
                    {lang === 'ar' ? 'تعليمات النظام (System Instruction)' : 'System Instruction'}
                  </label>
                  <textarea
                    rows={3}
                    value={systemInstruction}
                    onChange={(e) => setSystemInstruction(e.target.value)}
                    className="w-full bg-[#212121] border border-[#2f2f2f] rounded-xl p-3 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">
                    {lang === 'ar' ? 'مستوى التفكير (Thinking Level)' : 'Thinking Level'}
                  </label>
                  <select
                    value={thinkingLevel}
                    onChange={(e) => setThinkingLevel(e.target.value)}
                    className="w-full bg-[#212121] border border-[#2f2f2f] rounded-xl p-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                  >
                    <option value="minimal">Minimal (Fastest)</option>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High (Balanced)</option>
                    <option value="xhigh">XHigh (Max Reasoning)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Seed</label>
                  <input
                    type="number"
                    value={seed}
                    onChange={(e) => setSeed(Number(e.target.value))}
                    className="w-full bg-[#212121] border border-[#2f2f2f] rounded-xl p-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  onClick={() => setSettingsOpen(false)}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-medium transition"
                >
                  {lang === 'ar' ? 'حفظ وإغلاق' : 'Save & Close'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Android APK Modal */}
        {androidModalOpen && (
          <div className="absolute inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-[#171717] border border-[#2f2f2f] rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white flex items-center space-x-2 rtl:space-x-reverse">
                  <Smartphone className="w-5 h-5 text-emerald-400" />
                  <span>{lang === 'ar' ? 'تصدير تطبيق أندرويد (APK)' : 'Android APK Export'}</span>
                </h3>
                <button onClick={() => setAndroidModalOpen(false)} className="text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3 text-xs text-slate-300">
                <p>
                  {lang === 'ar' ? 'المشروع مجهز بالكامل بملف تفعيل GitHub Actions (build-apk.yml) وإعدادات Capacitor لتوليد ملف APK تلقائياً.' : 'The project is fully configured with GitHub Actions and Capacitor.'}
                </p>
                <div className="bg-[#212121] border border-[#2f2f2f] rounded-xl p-3 font-mono text-slate-200 space-y-1">
                  <p>1. git push origin main</p>
                  <p>2. {lang === 'ar' ? 'توجه إلى تبويب Actions في GitHub لتحميل الـ APK' : 'Go to GitHub Actions tab to download APK'}</p>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  onClick={() => setAndroidModalOpen(false)}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-medium transition"
                >
                  {lang === 'ar' ? 'إغلاق' : 'Close'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Chat Messages Container */}
        <div className="flex-1 overflow-y-auto px-4 py-6 space-y-6">
          {getCurrentMessages().length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-4 max-w-md mx-auto">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-xl shadow-blue-500/20">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-white">
                  {lang === 'ar' ? 'كيف يمكنني مساعدتك اليوم؟' : 'How can I help you today?'}
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  {lang === 'ar' ? 'مدعوم بنماذج جوجل الذكية وتوفير الإنترنت' : 'Powered by Google AI Studio models with data saver'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full pt-4">
                {[
                  lang === 'ar' ? 'اكتب كود بايثون سريع' : 'Write Python script',
                  lang === 'ar' ? 'اشرح لي الفيزياء الكمية' : 'Explain quantum physics',
                  lang === 'ar' ? 'تلخيص مقال طويل' : 'Summarize long text',
                  lang === 'ar' ? 'ترجمة نصوص احترافية' : 'Professional translation'
                ].map((suggestion, idx) => (
                  <button
                    key={idx}
                    onClick={() => setInputMessage(suggestion)}
                    className="p-3 bg-[#2f2f2f]/40 hover:bg-[#2f2f2f] border border-[#3f3f3f]/50 rounded-xl text-xs text-slate-300 text-left rtl:text-right transition"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            getCurrentMessages().map((msg) => (
              <div
                key={msg.id}
                className={`flex items-start space-x-3 rtl:space-x-reverse max-w-3xl mx-auto w-full ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {msg.role === 'assistant' && (
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shrink-0 shadow-md">
                    <Sparkles className="w-4 h-4" />
                  </div>
                )}

                <div
                  className={`group relative rounded-2xl px-4 py-3 text-sm max-w-[85%] leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#2f2f2f] text-slate-100 rounded-tr-none'
                      : 'bg-transparent text-slate-200 w-full'
                  }`}
                >
                  <div className="whitespace-pre-wrap font-sans">
                    {msg.content}
                  </div>

                  {msg.role === 'assistant' && (
                    <div className="flex items-center space-x-2 rtl:space-x-reverse mt-2 opacity-0 group-hover:opacity-100 transition">
                      <button
                        onClick={() => copyToClipboard(msg.content, msg.id)}
                        className="p-1.5 rounded-lg hover:bg-[#2f2f2f] text-slate-400 hover:text-white transition flex items-center space-x-1 text-xs"
                      >
                        {copiedId === msg.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedId === msg.id ? (lang === 'ar' ? 'تم' : 'Copied') : (lang === 'ar' ? 'نسخ' : 'Copy')}</span>
                      </button>
                    </div>
                  )}
                </div>

                {msg.role === 'user' && (
                  <div className="w-8 h-8 rounded-xl bg-slate-700 flex items-center justify-center text-white shrink-0 font-bold text-xs shadow-md">
                    U
                  </div>
                )}
              </div>
            ))
          )}

          {loading && (
            <div className="flex items-start space-x-3 rtl:space-x-reverse max-w-3xl mx-auto w-full">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shrink-0 animate-pulse">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="bg-transparent py-2 text-slate-400 text-sm flex items-center space-x-2 rtl:space-x-reverse">
                <RefreshCw className="w-4 h-4 animate-spin text-blue-500" />
                <span>{lang === 'ar' ? 'جاري التفكير وتوليد الرد...' : 'Thinking and generating response...'}</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {errorMsg && (
          <div className="mx-4 mb-2 p-3 bg-red-500/10 border border-red-500/30 text-red-300 text-xs rounded-xl flex items-center justify-between">
            <span>{errorMsg}</span>
            <button onClick={() => setErrorMsg(null)} className="font-bold">✕</button>
          </div>
        )}

        {/* Bottom Input Box (ChatGPT style) */}
        <div className="p-4 bg-[#212121] border-t border-[#2f2f2f]">
          <div className="max-w-3xl mx-auto relative bg-[#2f2f2f]/50 border border-[#3f3f3f] rounded-2xl p-2.5 focus-within:border-blue-500 transition shadow-lg">
            <textarea
              rows={2}
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              placeholder={lang === 'ar' ? 'أرسل رسالة إلى الذكاء الاصطناعي...' : 'Message AI...'}
              className="w-full bg-transparent text-sm text-slate-100 placeholder-slate-500 focus:outline-none resize-none px-2"
            />

            <div className="flex items-center justify-between pt-2 px-2 border-t border-[#3f3f3f]/40">
              <div className="flex items-center space-x-2 rtl:space-x-reverse text-xs text-slate-500">
                <span className="hidden sm:inline">{selectedModel}</span>
                {bandwidthSaver && (
                  <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 text-[10px]">
                    {lang === 'ar' ? 'توفير البيانات' : 'Data Saver'}
                  </span>
                )}
              </div>

              <button
                onClick={handleSendMessage}
                disabled={loading || !inputMessage.trim()}
                className="w-8 h-8 rounded-xl bg-white text-slate-900 hover:bg-slate-200 disabled:opacity-40 flex items-center justify-center transition shadow"
              >
                <Send className="w-4 h-4 rtl:rotate-180" />
              </button>
            </div>
          </div>
          <div className="text-center text-[10px] text-slate-500 pt-2">
            AI Studio Lite • {lang === 'ar' ? 'بدون رسومات ثقيلة لتوفير استهلاك الإنترنت' : 'Zero heavy media previews for bandwidth saving'}
          </div>
        </div>
      </main>
    </div>
  );
}
