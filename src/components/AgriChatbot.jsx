import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, X, Send, Mic, Volume2, Bot, User, Sparkles } from 'lucide-react';
import { speakText, startListening } from '../utils/speech';

export default function AgriChatbot({ currentLang }) {
  const [isOpen, setIsOpen] = useState(false);
  const [inputMessage, setInputMessage] = useState('');
  const [isListening, setIsListening] = useState(false);
  const messagesEndRef = useRef(null);

  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: 'bot',
      text: 'Namaste! I am AgriBot, your AI agricultural assistant. Ask me anything about crop selection, disease treatments, fertilizer doses, Mandi prices, or government schemes!',
      time: 'Just now'
    }
  ]);

  const quickPrompts = [
    'How to cure Rice Blast disease?',
    'What are PM-KISAN scheme benefits?',
    'Best fertilizer dosage for Wheat?',
    'Current Wheat Mandi rate?'
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const generateBotReply = (userQuery) => {
    const q = userQuery.toLowerCase();
    let reply = '';

    if (q.includes('blast') || q.includes('rice') || q.includes('paddy')) {
      reply = 'For Rice Blast disease: Spray Tricyclazole 75 WP @ 0.6g/L water or apply organic Neem seed kernel extract (NSKE 5%) @ 50ml/L water. Avoid excessive nitrogen fertilizer application.';
    } else if (q.includes('wheat') || q.includes('fertilizer') || q.includes('urea') || q.includes('dap')) {
      reply = 'For Wheat crop (per acre): Apply approximately 2 bags of Urea (50kg) and 1 bag of DAP (50kg). Apply DAP as basal dose during plowing and Urea in 3 split doses at crown root initiation and jointing stages.';
    } else if (q.includes('pm-kisan') || q.includes('kisan') || q.includes('scheme') || q.includes('subsidy')) {
      reply = 'PM-KISAN provides ₹6,000 direct cash support per year in 3 equal installments of ₹2,000 into farmer bank accounts. Eligible for all cultivable landholding farmer families across India.';
    } else if (q.includes('price') || q.includes('mandi') || q.includes('rate')) {
      reply = 'Current APMC Mandi rates: Wheat is selling around ₹2,320/Qtl in Khanna Mandi (Punjab), Paddy Dhan at ₹2,350/Qtl in Karnal, and Bt Cotton at ₹7,250/Qtl in Rajkot Mandi.';
    } else if (q.includes('water') || q.includes('irrigate') || q.includes('drip')) {
      reply = 'Drip irrigation saves 45-55% water and improves yield by 25%. Maintain soil moisture between 35-65%. Avoid flooding fields during high temperature peak noon hours.';
    } else {
      reply = `Thank you for your question about "${userQuery}". For best results, check our Crop Recommendation tab for tailored NPK soil guidelines or consult your local Kisan Call Center at 1800-180-1551.`;
    }

    return reply;
  };

  const handleSendMessage = (textToSend) => {
    const query = textToSend || inputMessage;
    if (!query.trim()) return;

    const newMsg = {
      id: Date.now(),
      sender: 'user',
      text: query,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, newMsg]);
    setInputMessage('');

    setTimeout(() => {
      const replyText = generateBotReply(query);
      const botMsg = {
        id: Date.now() + 1,
        sender: 'bot',
        text: replyText,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, botMsg]);
      speakText(replyText, currentLang);
    }, 600);
  };

  const handleMicListen = () => {
    setIsListening(true);
    startListening(
      (transcript) => {
        setIsListening(false);
        setInputMessage(transcript);
        handleSendMessage(transcript);
      },
      (err) => {
        setIsListening(false);
        console.error('Speech error:', err);
      },
      currentLang
    );
  };

  return (
    <>
      {/* Floating Chat Trigger Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        style={{
          position: 'fixed',
          bottom: '24px',
          right: '24px',
          width: '56px',
          height: '56px',
          borderRadius: '50%',
          background: 'linear-gradient(135deg, #10b981, #047857)',
          color: '#ffffff',
          border: 'none',
          boxShadow: '0 6px 20px rgba(16, 185, 129, 0.4)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          zIndex: 999,
          transition: 'transform 0.25s cubic-bezier(0.4, 0, 0.2, 1)'
        }}
        title="Ask AgriBot AI Assistant"
      >
        {isOpen ? <X size={26} /> : <Bot size={28} />}
      </button>

      {/* Chat Drawer Panel */}
      {isOpen && (
        <div className="glass-panel" style={{
          position: 'fixed',
          bottom: '90px',
          right: '24px',
          width: '380px',
          maxWidth: 'calc(100vw - 32px)',
          height: '520px',
          borderRadius: '20px',
          background: 'var(--bg-card)',
          boxShadow: 'var(--shadow-lg)',
          border: '1px solid var(--border-strong)',
          display: 'flex',
          flexDirection: 'column',
          zIndex: 998,
          overflow: 'hidden'
        }}>
          {/* Drawer Header */}
          <div style={{
            padding: '14px 18px',
            background: 'linear-gradient(135deg, #10b981, #059669)',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Bot size={22} />
              </div>
              <div>
                <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>AgriBot AI Assistant</h4>
                <span style={{ fontSize: '0.72rem', opacity: 0.9 }}>Online • Voice Enabled</span>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              style={{ background: 'transparent', border: 'none', color: '#ffffff', cursor: 'pointer' }}
            >
              <X size={20} />
            </button>
          </div>

          {/* Messages Body */}
          <div style={{ flex: 1, padding: '16px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {messages.map((m) => (
              <div
                key={m.id}
                style={{
                  alignSelf: m.sender === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '85%'
                }}
              >
                <div style={{
                  padding: '10px 14px',
                  borderRadius: m.sender === 'user' ? '14px 14px 2px 14px' : '14px 14px 14px 2px',
                  background: m.sender === 'user' ? 'var(--emerald-500)' : 'var(--bg-tertiary)',
                  color: m.sender === 'user' ? '#ffffff' : 'var(--text-primary)',
                  fontSize: '0.88rem',
                  lineHeight: 1.45,
                  boxShadow: 'var(--shadow-sm)'
                }}>
                  {m.text}
                  {m.sender === 'bot' && (
                    <button
                      onClick={() => speakText(m.text, currentLang)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--emerald-600)',
                        cursor: 'pointer',
                        display: 'block',
                        marginTop: '6px',
                        fontSize: '0.75rem',
                        fontWeight: 600
                      }}
                    >
                      <Volume2 size={12} style={{ display: 'inline', marginRight: '4px' }} /> Listen
                    </button>
                  )}
                </div>
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'block', marginTop: '2px', textAlign: m.sender === 'user' ? 'right' : 'left' }}>
                  {m.time}
                </span>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Prompts Bar */}
          <div style={{ padding: '8px 12px', background: 'var(--bg-tertiary)', overflowX: 'auto', display: 'flex', gap: '6px' }}>
            {quickPrompts.map((qp, idx) => (
              <button
                key={idx}
                onClick={() => handleSendMessage(qp)}
                style={{
                  fontSize: '0.72rem',
                  padding: '4px 8px',
                  borderRadius: '12px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-card)',
                  color: 'var(--text-secondary)',
                  whiteSpace: 'nowrap',
                  cursor: 'pointer'
                }}
              >
                {qp}
              </button>
            ))}
          </div>

          {/* Input Footer */}
          <div style={{ padding: '10px 12px', background: 'var(--bg-card)', borderTop: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              onClick={handleMicListen}
              className={`btn ${isListening ? 'btn-accent' : 'btn-secondary'}`}
              style={{ width: '38px', height: '38px', padding: 0 }}
              title="Voice Input"
            >
              <Mic size={18} className={isListening ? 'pulse-dot' : ''} />
            </button>

            <input
              type="text"
              placeholder="Ask a farming question..."
              className="form-control"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
              style={{ flex: 1, padding: '8px 12px', fontSize: '0.88rem' }}
            />

            <button
              onClick={() => handleSendMessage()}
              className="btn btn-primary"
              style={{ width: '38px', height: '38px', padding: 0 }}
            >
              <Send size={16} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
