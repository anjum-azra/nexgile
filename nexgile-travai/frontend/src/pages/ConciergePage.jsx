import React, { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  Send,
  Trash2,
  MapPin,
  Calendar,
  Users,
  DollarSign,
  Loader2,
  Copy,
  Check,
  Utensils,
  Car,
} from 'lucide-react';
import api, { extractError } from '../services/api';
import { useToast } from '../context/ToastContext';
import { EditorialImage, PremiumButton, SegmentedControl, formatCurrency } from '../components/UI';
import { getDestinationImage, LOCAL_IMAGES } from '../lib/images';

const PREFERENCES = ['Wellness & Spa', 'Heritage', 'Culinary', 'Beachfront', 'Adventure', 'Business'];

const PROMPT_CARDS = [
  { title: 'Goa Sanctuary Rates', prompt: 'Show me available rooms at Nexgile Grand Marina in Goa with prices.' },
  { title: 'Under $250/Night', prompt: 'Recommend the best available suites under $250 per night.' },
  { title: 'Local Highlights', prompt: 'What cultural attractions and dining spots should I explore?' },
  { title: 'Stay Policies', prompt: 'Explain your check-in, check-out, and cancellation policies.' },
];

export default function ConciergePage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState('chat');
  const [status, setStatus] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const bottomRef = useRef(null);

  // Itinerary Atelier state
  const [itineraries, setItineraries] = useState([]);
  const [genLoading, setGenLoading] = useState(false);
  const [selectedPrefs, setSelectedPrefs] = useState(['Beachfront', 'Culinary']);
  const [itForm, setItForm] = useState({
    destination: 'Goa, India',
    num_days: 3,
    budget: 900,
    num_travelers: 2,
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
      showToast(extractError(err, 'Concierge unavailable'), 'error');
    } finally {
      setSending(false);
    }
  };

  const clearHistory = async () => {
    try {
      await api.delete('/api/concierge/history');
      setMessages([]);
      showToast('Conversation cleared');
    } catch (err) {
      showToast(extractError(err), 'error');
    }
  };

  const togglePref = (p) => {
    setSelectedPrefs((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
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
        interests: selectedPrefs.join(', ') || 'culture, dining',
      });
      setActiveItinerary(data);
      setItineraries((prev) => [data, ...prev]);
      showToast(`Itinerary crafted for ${data.destination}`);
    } catch (err) {
      showToast(extractError(err), 'error');
    } finally {
      setGenLoading(false);
    }
  };

  const copyItinerary = (it) => {
    const lines = [
      `${it.destination} — ${it.num_days}-Day TravAI Itinerary`,
      `Budget: ${formatCurrency(it.budget)} | Travelers: ${it.num_travelers}`,
      '',
      it.plan?.summary || '',
      '',
      ...(it.plan?.days || []).map(
        (d) => `Day ${d.day}: ${d.title}\n  Morning: ${d.morning}\n  Afternoon: ${d.afternoon}\n  Evening: ${d.evening}\n  Dining: ${d.food}\n`
      ),
    ];
    navigator.clipboard.writeText(lines.join('\n')).then(() => {
      setCopiedId(it.id);
      showToast('Itinerary copied to clipboard');
      setTimeout(() => setCopiedId(null), 2000);
    });
  };

  const renderStructured = (text) => {
    const blocks = text.split('\n').filter((l) => l.trim() !== '');
    return (
      <div className="space-y-1.5 text-[13px] leading-relaxed">
        {blocks.map((line, i) => {
          const isBullet = /^\s*[\*\-•]\s+/.test(line);
          const cleaned = line.replace(/^\s*[\*\-•]\s+/, '');
          const html = cleaned
            .replace(/\*\*(.*?)\*\*/g, '<strong class="text-[#142D26] font-semibold">$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>');
          return isBullet ? (
            <div key={i} className="flex gap-2 pl-1">
              <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#C5A46D] shrink-0" />
              <p dangerouslySetInnerHTML={{ __html: html }} />
            </div>
          ) : (
            <p key={i} dangerouslySetInnerHTML={{ __html: html }} />
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C5A46D]">Private Travel Desk</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#142D26] mt-1">AI Concierge</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <SegmentedControl
            value={tab}
            onChange={setTab}
            options={[
              { value: 'chat', label: 'Concierge Desk' },
              { value: 'itinerary', label: `Itinerary Atelier (${itineraries.length})` },
            ]}
          />
          {status && (
            <span
              className={`luxury-badge border px-3 py-1.5 ${
                status.gemini_configured
                  ? 'bg-[#E5ECE6] text-[#142D26] border-[#A4B3A5]'
                  : 'bg-[#F5EFE2] text-[#7D6133] border-[#C5A46D]/60'
              }`}
            >
              <Sparkles className="w-3 h-3 text-[#C5A46D]" />
              {status.gemini_configured ? `Gemini Live (${status.model})` : 'Rule-based Demo'}
            </span>
          )}
        </div>
      </div>

      {tab === 'chat' && (
        <div className="luxury-card flex flex-col h-[calc(100vh-230px)] min-h-[520px] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E7E3DA] flex items-center justify-between bg-[#F8F5EE]">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#142D26] border border-[#C5A46D]/60 flex items-center justify-center text-[#C5A46D]">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-serif text-lg text-[#142D26] leading-tight">TravAI Private Concierge</h3>
                <p className="text-[11px] text-[#747D75]">Grounded on live SQLite sanctuaries, suites &amp; rates</p>
              </div>
            </div>
            <button onClick={clearHistory} className="luxury-btn-secondary text-xs py-1.5 px-3">
              <Trash2 className="w-3.5 h-3.5" /> New Thread
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-[#FCFBF8]">
            {messages.length === 0 && (
              <div className="max-w-3xl mx-auto space-y-6 py-4">
                <div className="relative rounded-[12px] overflow-hidden h-44 bg-[#142D26]">
                  <EditorialImage src={LOCAL_IMAGES.suiteLuxury} alt="Luxury suite" className="w-full h-full" />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#151917]/85 via-[#142D26]/55 to-transparent" />
                  <div className="absolute inset-0 p-6 sm:p-8 flex flex-col justify-end text-[#F8F5EE]">
                    <p className="text-[10px] uppercase tracking-[0.2em] text-[#C5A46D]">At Your Service</p>
                    <h4 className="font-serif text-2xl sm:text-3xl font-normal mt-1">Where shall we take you?</h4>
                    <p className="text-xs text-[#DAE2DA] mt-1 max-w-md">Ask about available suites, bespoke dining, heritage sights, or stay policies.</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {PROMPT_CARDS.map((p) => (
                    <button
                      key={p.title}
                      onClick={() => sendMessage(p.prompt)}
                      className="text-left p-4 rounded-[10px] border border-[#E7E3DA] bg-[#F8F5EE] hover:border-[#C5A46D] hover:bg-[#F5EFE2] transition-all"
                    >
                      <p className="text-xs font-semibold text-[#142D26]">{p.title}</p>
                      <p className="text-xs text-[#747D75] mt-1 leading-snug">{p.prompt}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[82%] rounded-[12px] px-5 py-3.5 ${
                    m.role === 'user'
                      ? 'bg-[#142D26] text-[#F8F5EE] text-sm'
                      : 'bg-[#F8F5EE] text-[#202822] border border-[#E7E3DA]'
                  }`}
                >
                  {m.role === 'user' ? <p className="leading-relaxed">{m.content}</p> : renderStructured(m.content)}
                  {m.role === 'assistant' && m.source && (
                    <p className="text-[10px] mt-2.5 pt-2 border-t border-[#E7E3DA] text-[#7D6133] uppercase tracking-[0.14em] flex items-center gap-1">
                      <Sparkles className="w-2.5 h-2.5 text-[#C5A46D]" /> {m.source}
                    </p>
                  )}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-[12px] px-4 py-3 bg-[#F5EFE2] border border-[#C5A46D]/40 text-xs text-[#7D6133] flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C5A46D]" /> Consulting live inventory...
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
            className="p-4 border-t border-[#E7E3DA] bg-[#F8F5EE] flex gap-2.5"
          >
            <input
              className="luxury-input flex-1"
              placeholder="Ask your concierge about suites, rates, attractions, or stay policies..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <PremiumButton type="submit" loading={sending} disabled={!input.trim()}>
              <Send className="w-3.5 h-3.5 inline mr-1" /> Send
            </PremiumButton>
          </form>
        </div>
      )}

      {tab === 'itinerary' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-5">
            <div className="luxury-card p-6">
              <h3 className="font-serif text-xl text-[#142D26] mb-4">Compose Itinerary</h3>
              <form onSubmit={handleGenerate} className="space-y-4">
                <div>
                  <label className="luxury-label">Destination</label>
                  <input className="luxury-input" required value={itForm.destination} onChange={(e) => setItForm({ ...itForm, destination: e.target.value })} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="luxury-label">Days</label>
                    <input type="number" min="1" max="14" required className="luxury-input" value={itForm.num_days} onChange={(e) => setItForm({ ...itForm, num_days: e.target.value })} />
                  </div>
                  <div>
                    <label className="luxury-label">Travelers</label>
                    <input type="number" min="1" max="20" required className="luxury-input" value={itForm.num_travelers} onChange={(e) => setItForm({ ...itForm, num_travelers: e.target.value })} />
                  </div>
                </div>
                <div>
                  <label className="luxury-label">Total Budget ($)</label>
                  <input type="number" min="100" required className="luxury-input tabular-nums" value={itForm.budget} onChange={(e) => setItForm({ ...itForm, budget: e.target.value })} />
                </div>
                <div>
                  <label className="luxury-label">Travel Preferences</label>
                  <div className="flex flex-wrap gap-1.5">
                    {PREFERENCES.map((p) => {
                      const active = selectedPrefs.includes(p);
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() => togglePref(p)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                            active
                              ? 'bg-[#142D26] text-[#F8F5EE] border-[#142D26]'
                              : 'bg-[#F8F5EE] text-[#747D75] border-[#D6D0C4]'
                          }`}
                        >
                          {p}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <PremiumButton type="submit" loading={genLoading} className="w-full" arrow>
                  Generate Bespoke Plan
                </PremiumButton>
              </form>
            </div>

            {itineraries.length > 0 && (
              <div className="luxury-card p-5 space-y-2">
                <p className="luxury-label">Saved Plans</p>
                {itineraries.map((it) => (
                  <button
                    key={it.id}
                    onClick={() => setActiveItinerary(it)}
                    className={`w-full text-left p-3 rounded-lg border text-xs transition-colors ${
                      activeItinerary?.id === it.id
                        ? 'border-[#142D26] bg-[#F5EFE2]'
                        : 'border-[#E7E3DA] hover:bg-[#F2EDE2]/60'
                    }`}
                  >
                    <p className="font-semibold text-[#202822]">{it.destination}</p>
                    <p className="text-[#747D75] tabular-nums">{it.num_days}d • {it.num_travelers} pax • {formatCurrency(it.budget)}</p>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-8">
            {!activeItinerary ? (
              <div className="luxury-card p-12 text-center text-sm text-[#747D75]">
                Select a destination and your travel style to compose a day-wise luxury itinerary.
              </div>
            ) : (
              <div className="luxury-card overflow-hidden">
                <div className="relative h-44 bg-[#142D26]">
                  <EditorialImage
                    src={getDestinationImage(activeItinerary.destination)}
                    fallback={LOCAL_IMAGES.heroResort}
                    alt={activeItinerary.destination}
                    className="w-full h-full"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#151917]/90 via-[#142D26]/40 to-transparent" />
                  <div className="absolute inset-0 p-6 flex items-end justify-between text-[#F8F5EE]">
                    <div>
                      <span className="luxury-badge bg-[#C5A46D] text-[#151917] mb-2">{activeItinerary.source}</span>
                      <h2 className="font-serif text-3xl font-normal">{activeItinerary.destination}</h2>
                      <div className="flex flex-wrap gap-4 text-xs text-[#DAE2DA] mt-1">
                        <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {activeItinerary.num_days} Days</span>
                        <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {activeItinerary.num_travelers} Travelers</span>
                        <span className="flex items-center gap-1 tabular-nums"><DollarSign className="w-3.5 h-3.5" /> {formatCurrency(activeItinerary.budget)}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => copyItinerary(activeItinerary)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FCFBF8]/15 backdrop-blur-sm border border-white/25 text-xs hover:bg-white/25 transition-colors"
                    >
                      {copiedId === activeItinerary.id ? <Check className="w-3.5 h-3.5 text-[#C5A46D]" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedId === activeItinerary.id ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>

                <div className="p-6 space-y-6">
                  <p className="text-xs sm:text-sm text-[#747D75] leading-relaxed">{activeItinerary.plan?.summary}</p>

                  {activeItinerary.plan?.hotel_recommendation && (
                    <div className="rounded-[10px] bg-[#F5EFE2] border border-[#C5A46D]/45 px-4 py-3 text-xs text-[#202822] flex items-center gap-2.5">
                      <MapPin className="w-4 h-4 text-[#C5A46D] shrink-0" />
                      <span><strong>Recommended Sanctuary:</strong> {activeItinerary.plan.hotel_recommendation}</span>
                    </div>
                  )}

                  {activeItinerary.plan?.expense_breakdown && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {Object.entries(activeItinerary.plan.expense_breakdown).map(([k, v]) => (
                        <div key={k} className="luxury-surface p-3 text-center">
                          <p className="text-[10px] uppercase tracking-[0.12em] text-[#747D75]">{k}</p>
                          <p className="font-serif text-xl text-[#142D26] mt-0.5 tabular-nums">{formatCurrency(v)}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Editorial Day-wise Timeline */}
                  <div className="space-y-5 pl-4 border-l border-[#C5A46D]/50 ml-2">
                    {(activeItinerary.plan?.days || []).map((d) => (
                      <div key={d.day} className="relative pl-4">
                        <span className="absolute -left-[22px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#142D26] ring-4 ring-[#FCFBF8]" />
                        <div className="flex items-baseline justify-between gap-2 mb-2">
                          <h4 className="font-serif text-xl text-[#142D26]">Day {d.day} — {d.title}</h4>
                          <span className="text-xs font-semibold text-[#7D6133] tabular-nums">{formatCurrency(d.estimated_cost)}</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#747D75] leading-relaxed">
                          <div className="luxury-surface p-3"><strong className="block text-[#202822] mb-1">Morning</strong>{d.morning}</div>
                          <div className="luxury-surface p-3"><strong className="block text-[#202822] mb-1">Afternoon</strong>{d.afternoon}</div>
                          <div className="luxury-surface p-3"><strong className="block text-[#202822] mb-1">Evening</strong>{d.evening}</div>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-3 mt-2 text-[11px] text-[#747D75]">
                          <p className="flex items-center gap-1.5"><Utensils className="w-3 h-3 text-[#C5A46D] shrink-0" /> {d.food}</p>
                          <p className="flex items-center gap-1.5"><Car className="w-3 h-3 text-[#C5A46D] shrink-0" /> {d.transport}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
