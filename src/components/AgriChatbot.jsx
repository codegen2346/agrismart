import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, X, Send, Mic, Volume2, Bot } from 'lucide-react';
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
        className="chat-fab"
        title="Ask AgriBot AI Assistant"
        aria-label={isOpen ? 'Close AgriBot' : 'Ask AgriBot'}
        aria-expanded={isOpen}
      >
        {isOpen ? <X size={22} /> : <MessageSquare size={20} />}
        <span className="lbl">{isOpen ? 'Close' : 'Ask AgriBot'}</span>
      </button>

      {/* Chat Drawer Panel */}
      {isOpen && (
        <div className="chat-panel" role="dialog" aria-label="AgriBot assistant">
          {/* Drawer Header */}
          <div className="chat-head">
            <div className="icon-tile sm"><Bot size={18} /></div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>AgriBot</div>
              <div className="row" style={{ gap: 6, fontSize: '0.74rem', color: 'var(--muted)' }}>
                <span className="dot" style={{ color: 'var(--green)' }} /> Online · voice enabled
              </div>
            </div>
            <button className="icon-btn" onClick={() => setIsOpen(false)} aria-label="Close" style={{ width: 34, height: 34 }}>
              <X size={17} />
            </button>
          </div>

          {/* Messages Body */}
          <div className="chat-body">
            {messages.map((m) => (
              <div
                key={m.id}
                style={{
                  alignSelf: m.sender === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '86%'
                }}
              >
                <div className={`bubble ${m.sender === 'user' ? 'user' : 'bot'}`}>
                  {m.text}
                  {m.sender === 'bot' && (
                    <button
                      onClick={() => speakText(m.text, currentLang)}
                      className="row"
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--green)',
                        cursor: 'pointer',
                        marginTop: 8,
                        gap: 5,
                        fontSize: '0.76rem',
                        fontWeight: 600,
                        padding: 0
                      }}
                    >
                      <Volume2 size={13} /> Listen
                    </button>
                  )}
                </div>
                <span style={{ fontSize: '0.68rem', color: 'var(--muted)', display: 'block', marginTop: 4, textAlign: m.sender === 'user' ? 'right' : 'left' }}>
                  {m.time}
                </span>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Prompts Bar */}
          <div className="chat-prompts">
            {quickPrompts.map((qp, idx) => (
              <button key={idx} className="chip" onClick={() => handleSendMessage(qp)}>
                {qp}
              </button>
            ))}
          </div>

          {/* Input Footer */}
          <div className="chat-input">
            <button
              onClick={handleMicListen}
              className={`icon-btn ${isListening ? 'is-live' : ''}`}
              style={{ width: 42, height: 42 }}
              title="Voice Input"
              aria-label="Voice input"
            >
              <Mic size={18} className={isListening ? 'pulse-dot' : ''} />
            </button>

            <input
              type="text"
              placeholder="Ask a farming question…"
              className="form-control"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
              style={{ flex: 1 }}
              aria-label="Message"
            />

            <button
              onClick={() => handleSendMessage()}
              className="btn btn-primary btn-icon"
              style={{ width: 42, height: 42, flexShrink: 0 }}
              aria-label="Send"
            >
              <Send size={16} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
