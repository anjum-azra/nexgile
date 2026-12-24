import React, { useEffect, useRef, useState } from 'react';
import { Bot, Send, Trash2, Sparkles, MapPin, Calendar, Users, DollarSign, Loader2 } from 'lucide-react';
import api, { extractError } from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatCurrency } from '../components/UI';

const SUGGESTED = [
  'Show me available rooms under $250/night',
  'Which hotel in Goa or Jaipur do you recommend?',
  'What local attractions should I visit?',
  'What are your check-in and cancellation policies?',
];

export default function ConciergePage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState('chat');
  const [status, setStatus] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  // Itinerary state
  const [itineraries, setItineraries] = useState([]);
  const [genLoading, setGenLoading] = useState(false);
  const [itForm, setItForm] = useState({
    destination: 'Goa, India',
    num_days: 3,
    budget: 900,
    num_travelers: 2,
    interests: 'beaches, heritage, local dining',
  });
  const [activeItinerary, setActiveItinerary] = useState(null);

  useEffect(() => {
    Promise.all([
      api.get('/api/concierge/status'),
      api.get('/api/concierge/history'),
      api.get('/api/itineraries'),
    ])
      .then(([sRes, hRes, iRes]) => {
        setStatus(sRes.data);
        setMessages(hRes.data);
        setItineraries(iRes.data);
        if (iRes.data.length > 0) setActiveItinerary(iRes.data[0]);
      })
      .catch((err) => showToast(extractError(err), 'error'));
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (textOverride) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    setInput('');
    setMessages((prev) => [...prev, { id: Date.now(), role: 'user', content: text, source: 'user' }]);
    setSending(true);
    try {
      const { data } = await api.post('/api/concierge/chat', { message: text });
      setMessages((prev) => [
        ...prev,
        { id: Date.now() + 1, role: 'assistant', content: data.reply, source: data.source, created_at: data.created_at },
      ]);
    } catch (err) {
      showToast(extractError(err, 'Concierge request failed'), 'error');
    } finally {
      setSending(false);
    }
  };

  const clearHistory = async () => {
    try {
      await api.delete('/api/concierge/history');
      setMessages([]);
      showToast('Chat history cleared');
    } catch (err) {
      showToast(extractError(err), 'error');
    }
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    setGenLoading(true);
    try {
      const { data } = await api.post('/api/itineraries/generate', {
        ...itForm,
        num_days: Number(itForm.num_days),
        budget: Number(itForm.budget),
        num_travelers: Number(itForm.num_travelers),
      });
      setActiveItinerary(data);
      setItineraries((prev) => [data, ...prev]);
      showToast(`Itinerary created for ${data.destination}`);
    } catch (err) {
      showToast(extractError(err), 'error');
    } finally {
      setGenLoading(false);
    }
  };

  const renderMarkdownLite = (text) =>
    text.split('\n').map((line, i) => {
      const html = line
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>');
      return <p key={i} className={line === '' ? 'h-2' : 'leading-relaxed'} dangerouslySetInnerHTML={{ __html: html }} />;
    });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex rounded-lg bg-slate-200/70 p-1 w-fit">
          <button
            onClick={() => setTab('chat')}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition ${
              tab === 'chat' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            AI Chat Concierge
          </button>
          <button
            onClick={() => setTab('itinerary')}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition ${
              tab === 'itinerary' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Itinerary Generator ({itineraries.length})
          </button>
        </div>

        {status && (
          <span
            className={`badge border px-3 py-1 ${
              status.gemini_configured
                ? 'bg-teal-50 text-teal-700 border-teal-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 mr-1" />
            {status.mode}
          </span>
        )}
      </div>

      {tab === 'chat' && (
        <div className="card flex flex-col h-[calc(100vh-220px)] min-h-[480px] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-teal-600 flex items-center justify-center text-white">
                <Bot className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Nexgile-TravAI Concierge</h3>
                <p className="text-[11px] text-slate-500">Grounded on live SQLite hotel & room inventory</p>
              </div>
            </div>
            <button onClick={clearHistory} className="btn-secondary text-xs py-1.5 px-3">
              <Trash2 className="w-3.5 h-3.5" /> Clear Chat
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.length === 0 && (
              <div className="py-10 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center mx-auto">
                  <Bot className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">How can I assist your travel plans today?</h4>
                  <p className="text-xs text-slate-500 mt-1">Ask about available rooms, local dining, attractions, or hotel policies.</p>
                </div>
                <div className="flex flex-wrap justify-center gap-2 max-w-xl mx-auto pt-2">
                  {SUGGESTED.map((q) => (
                    <button
                      key={q}
                      onClick={() => sendMessage(q)}
                      className="text-xs px-3 py-1.5 rounded-full border border-slate-200 bg-white hover:bg-blue-50 hover:border-blue-300 text-slate-700 transition"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[82%] rounded-xl px-4 py-3 text-sm ${
                    m.role === 'user'
                      ? 'bg-blue-700 text-white'
                      : 'bg-slate-100 text-slate-800 border border-slate-200/70'
                  }`}
                >
                  <div className="space-y-1 text-xs sm:text-sm">{renderMarkdownLite(m.content)}</div>
                  {m.role === 'assistant' && m.source && (
                    <p className="text-[10px] mt-2 text-slate-400 font-medium uppercase tracking-wide">
                      Source: {m.source}
                    </p>
                  )}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-xl px-4 py-3 bg-slate-100 text-slate-600 text-xs flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-teal-600" /> Thinking with live property data...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-4 border-t border-slate-100 bg-white flex gap-2"
          >
            <input
              className="input-field flex-1"
              placeholder="Ask about rooms, rates, attractions, policies, or restaurants..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button type="submit" disabled={sending || !input.trim()} className="btn-primary px-5">
              <Send className="w-4 h-4" /> Send
            </button>
          </form>
        </div>
      )}

      {tab === 'itinerary' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-4">
            <div className="card p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-4">Generate Day-Wise Itinerary</h3>
              <form onSubmit={handleGenerate} className="space-y-3.5">
                <div>
                  <label className="label-text">Destination</label>
                  <input className="input-field" required value={itForm.destination} onChange={(e) => setItForm({ ...itForm, destination: e.target.value })} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label-text">Days (1–14)</label>
                    <input type="number" min="1" max="14" required className="input-field" value={itForm.num_days} onChange={(e) => setItForm({ ...itForm, num_days: e.target.value })} />
                  </div>
                  <div>
                    <label className="label-text">Travelers</label>
                    <input type="number" min="1" max="20" required className="input-field" value={itForm.num_travelers} onChange={(e) => setItForm({ ...itForm, num_travelers: e.target.value })} />
                  </div>
                </div>
                <div>
                  <label className="label-text">Total Budget ($)</label>
                  <input type="number" min="100" required className="input-field" value={itForm.budget} onChange={(e) => setItForm({ ...itForm, budget: e.target.value })} />
                </div>
                <div>
                  <label className="label-text">Travel Interests</label>
                  <input className="input-field" placeholder="culture, dining, nature..." value={itForm.interests} onChange={(e) => setItForm({ ...itForm, interests: e.target.value })} />
                </div>
                <button type="submit" disabled={genLoading} className="btn-teal w-full">
                  {genLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  {genLoading ? 'Generating Plan...' : 'Build Itinerary'}
                </button>
              </form>
            </div>

            {itineraries.length > 0 && (
              <div className="card p-4 space-y-2">
                <p className="text-xs font-semibold uppercase text-slate-500">Saved Itineraries</p>
                {itineraries.map((it) => (
                  <button
                    key={it.id}
                    onClick={() => setActiveItinerary(it)}
                    className={`w-full text-left p-2.5 rounded-lg border text-xs transition ${
                      activeItinerary?.id === it.id ? 'border-blue-600 bg-blue-50/50' : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <p className="font-semibold text-slate-900">{it.destination}</p>
                    <p className="text-slate-500">{it.num_days}d • {it.num_travelers} pax • {formatCurrency(it.budget)}</p>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-2">
            {!activeItinerary ? (
              <div className="card p-12 text-center text-slate-500 text-sm">
                Enter your destination, days, and budget on the left to generate a personalized itinerary.
              </div>
            ) : (
              <div className="card p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 border-b border-slate-100 pb-4">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">{activeItinerary.destination}</h3>
                    <div className="flex flex-wrap gap-3 text-xs text-slate-500 mt-1">
                      <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {activeItinerary.num_days} Days</span>
                      <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {activeItinerary.num_travelers} Travelers</span>
                      <span className="flex items-center gap-1"><DollarSign className="w-3.5 h-3.5" /> Budget {formatCurrency(activeItinerary.budget)}</span>
                    </div>
                  </div>
                  <span className="badge bg-amber-50 text-amber-800 border border-amber-200">{activeItinerary.source}</span>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{activeItinerary.plan?.summary}</p>
                {activeItinerary.plan?.hotel_recommendation && (
                  <div className="rounded-lg bg-blue-50 border border-blue-200 px-4 py-2.5 text-xs text-blue-900 flex items-center gap-2">
                    <MapPin className="w-4 h-4 shrink-0 text-blue-700" />
                    <span><strong>Recommended Stay:</strong> {activeItinerary.plan.hotel_recommendation}</span>
                  </div>
                )}

                {activeItinerary.plan?.expense_breakdown && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                    {Object.entries(activeItinerary.plan.expense_breakdown).map(([k, v]) => (
                      <div key={k} className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                        <p className="text-[11px] uppercase text-slate-500 font-semibold">{k}</p>
                        <p className="text-sm font-bold text-slate-900 mt-0.5">{formatCurrency(v)}</p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-3">
                  {(activeItinerary.plan?.days || []).map((d) => (
                    <div key={d.day} className="rounded-lg border border-slate-200 p-4">
                      <div className="flex justify-between items-center mb-2">
                        <h4 className="text-sm font-semibold text-slate-900">Day {d.day}: {d.title}</h4>
                        <span className="text-xs font-semibold text-teal-700">Est. {formatCurrency(d.estimated_cost)}</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-slate-600">
                        <p><strong>Morning:</strong> {d.morning}</p>
                        <p><strong>Afternoon:</strong> {d.afternoon}</p>
                        <p><strong>Evening:</strong> {d.evening}</p>
                      </div>
                      <div className="mt-2 pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-500">
                        <p><strong>Food:</strong> {d.food}</p>
                        <p><strong>Transport:</strong> {d.transport}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
