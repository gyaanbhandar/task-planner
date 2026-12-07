'use client';
// ============================================
// JarvisPanel — full Jarvis AI assistant panel.
//
// A conversational voice interface inside AnuTask:
// - Shows chat history (user voice commands + Jarvis responses)
// - Large central mic button to speak
// - Jarvis speaks back using TTS
// - Shows live status (listening / processing / speaking)
// - Quick action chips for common commands
//
// Think: Tony Stark's JARVIS, but for task management.
// ============================================

import React, { useRef, useEffect, useState } from 'react';
import { VISUAL_THEME } from '../constants/taskConstants';

const QUICK_COMMANDS = [
  { label: "📋 Aaj ke tasks", hint: "aaj ke tasks batao" },
  { label: "✅ Summary do", hint: "summary de do" },
  { label: "🔥 High priority", hint: "high priority tasks batao" },
  { label: "➕ Naya task", hint: "ek naya task banao meeting prep ke liye" },
  { label: "📊 Kitne pending", hint: "kitne tasks pending hain" },
  { label: "🗑️ Completed hatao", hint: "saare completed tasks delete karo" },
];

export default function JarvisPanel({ voice, isMobile, tasks }) {
  const chatEndRef = useRef(null);
  const [greeting, setGreeting] = useState('');

  const {
    status, transcript, jarvisText, chatHistory,
    startListening, stopListening, stopSpeaking, clearChat
  } = voice;

  const listening = status === 'listening';
  const processing = status === 'processing' || status === 'executing';
  const speaking = status === 'speaking';
  const busy = listening || processing || speaking;

  // Generate greeting based on time
  useEffect(() => {
    const h = new Date().getHours();
    const timeGreet = h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening';
    const pending = (tasks || []).filter(t => t.status === 'pending').length;
    setGreeting(`${timeGreet}, Sir. Aapke ${pending} pending tasks hain. Main Jarvis hoon — aap boliye, main karta hoon.`);
  }, [tasks]);

  // Auto-scroll chat to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, jarvisText, transcript]);

  // Handle quick command
  const handleQuickCommand = (hint) => {
    // Simulate by directly processing the hint text
    // We call startListening which will trigger the mic — but for quick commands
    // we can directly call processTranscript if exposed. For now, show it as toast.
    if (voice.processTranscript) {
      voice.processTranscript(hint);
    } else {
      // Fallback: just start listening
      startListening();
    }
  };

  const micSize = isMobile ? 80 : 90;

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', height: '100%',
      background: 'linear-gradient(180deg, #0F0B2E 0%, #1A1145 40%, #0E0A28 100%)',
      color: '#FFFFFF', position: 'relative', overflow: 'hidden',
    }}>
      {/* Background glow effects */}
      <div style={{
        position: 'absolute', top: '-20%', left: '50%', transform: 'translateX(-50%)',
        width: '600px', height: '600px', borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(99,102,241,0.08) 0%, transparent 70%)',
        pointerEvents: 'none',
      }} />

      {/* Header */}
      <div style={{
        padding: isMobile ? '20px 16px 12px' : '28px 32px 16px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        position: 'relative', zIndex: 2,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {/* Jarvis icon */}
          <div style={{
            width: 40, height: 40, borderRadius: '12px',
            background: 'linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '20px', boxShadow: '0 4px 15px rgba(99,102,241,0.3)',
          }}>
            🤖
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, letterSpacing: '-0.3px' }}>
              JARVIS
            </h2>
            <p style={{ margin: 0, fontSize: '11px', color: 'rgba(255,255,255,0.5)', fontWeight: 500 }}>
              {busy ? (
                listening ? '🔴 Listening...' :
                processing ? '🧠 Processing...' :
                speaking ? '🔊 Speaking...' : 'Ready'
              ) : '● Online — Ready to help'}
            </p>
          </div>
        </div>

        {chatHistory.length > 0 && (
          <button
            onClick={clearChat}
            style={{
              background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.1)',
              color: 'rgba(255,255,255,0.6)', padding: '6px 12px', borderRadius: '8px',
              fontSize: '11px', fontWeight: 600, cursor: 'pointer',
            }}
          >
            Clear Chat
          </button>
        )}
      </div>

      {/* Chat area */}
      <div style={{
        flex: 1, overflowY: 'auto', padding: isMobile ? '0 16px' : '0 32px',
        position: 'relative', zIndex: 2,
      }}>
        {/* Welcome message if no chat yet */}
        {chatHistory.length === 0 && !listening && (
          <div style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center',
            justifyContent: 'center', height: '100%', textAlign: 'center',
            padding: '0 20px', gap: '24px',
          }}>
            {/* Jarvis Avatar */}
            <div style={{
              width: 100, height: 100, borderRadius: '50%',
              background: 'linear-gradient(135deg, #6366F1 0%, #8B5CF6 50%, #A78BFA 100%)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '48px', boxShadow: '0 0 60px rgba(99,102,241,0.3), 0 0 120px rgba(99,102,241,0.1)',
              animation: 'jarvisGlow 3s ease-in-out infinite',
            }}>
              🤖
            </div>

            <div>
              <p style={{
                fontSize: '15px', color: 'rgba(255,255,255,0.8)',
                lineHeight: 1.6, maxWidth: '400px', margin: '0 auto',
              }}>
                {greeting}
              </p>
            </div>

            {/* Quick command chips */}
            <div style={{
              display: 'flex', flexWrap: 'wrap', gap: '8px',
              justifyContent: 'center', maxWidth: '500px',
            }}>
              {QUICK_COMMANDS.map((cmd, i) => (
                <button
                  key={i}
                  onClick={() => handleQuickCommand(cmd.hint)}
                  style={{
                    background: 'rgba(255,255,255,0.06)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    color: 'rgba(255,255,255,0.8)',
                    padding: '8px 14px', borderRadius: '20px',
                    fontSize: '12px', fontWeight: 500, cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={e => { e.target.style.background = 'rgba(99,102,241,0.2)'; e.target.style.borderColor = 'rgba(99,102,241,0.4)'; }}
                  onMouseLeave={e => { e.target.style.background = 'rgba(255,255,255,0.06)'; e.target.style.borderColor = 'rgba(255,255,255,0.1)'; }}
                >
                  {cmd.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Chat messages */}
        {chatHistory.map((msg, i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
              marginBottom: '12px',
            }}
          >
            <div style={{
              maxWidth: '80%',
              padding: '12px 16px',
              borderRadius: msg.role === 'user'
                ? '16px 16px 4px 16px'
                : '16px 16px 16px 4px',
              background: msg.role === 'user'
                ? 'linear-gradient(135deg, #6366F1, #8B5CF6)'
                : 'rgba(255,255,255,0.08)',
              border: msg.role === 'user' ? 'none' : '1px solid rgba(255,255,255,0.08)',
              boxShadow: msg.role === 'user'
                ? '0 4px 15px rgba(99,102,241,0.25)'
                : '0 2px 8px rgba(0,0,0,0.15)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                <span style={{ fontSize: '11px' }}>{msg.role === 'user' ? '🎙️' : '🤖'}</span>
                <span style={{ fontSize: '10px', fontWeight: 600, opacity: 0.6 }}>
                  {msg.role === 'user' ? 'You' : 'Jarvis'} • {msg.time}
                </span>
              </div>
              <p style={{
                margin: 0, fontSize: '13px', lineHeight: 1.6,
                color: msg.role === 'user' ? '#FFFFFF' : 'rgba(255,255,255,0.9)',
              }}>
                {msg.text}
              </p>
            </div>
          </div>
        ))}

        {/* Live transcript while listening */}
        {listening && transcript && (
          <div style={{
            display: 'flex', justifyContent: 'flex-end', marginBottom: '12px',
          }}>
            <div style={{
              maxWidth: '80%', padding: '12px 16px',
              borderRadius: '16px 16px 4px 16px',
              background: 'rgba(99,102,241,0.15)',
              border: '1px solid rgba(99,102,241,0.3)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                <span style={{ fontSize: '11px' }}>🎙️</span>
                <span style={{ fontSize: '10px', fontWeight: 600, color: '#EF4444' }}>
                  Listening...
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.6, color: 'rgba(255,255,255,0.7)', fontStyle: 'italic' }}>
                {transcript}
              </p>
            </div>
          </div>
        )}

        {/* Jarvis is speaking indicator */}
        {speaking && jarvisText && (
          <div style={{
            display: 'flex', justifyContent: 'flex-start', marginBottom: '12px',
          }}>
            <div style={{
              maxWidth: '80%', padding: '12px 16px',
              borderRadius: '16px 16px 16px 4px',
              background: 'rgba(139,92,246,0.15)',
              border: '1px solid rgba(139,92,246,0.3)',
              animation: 'speakingPulse 1.5s ease-in-out infinite',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                <span style={{ fontSize: '11px' }}>🔊</span>
                <span style={{ fontSize: '10px', fontWeight: 600, color: '#A78BFA' }}>
                  Jarvis is speaking...
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.6, color: 'rgba(255,255,255,0.9)' }}>
                {jarvisText}
              </p>
            </div>
          </div>
        )}

        {/* Processing indicator */}
        {processing && (
          <div style={{
            display: 'flex', justifyContent: 'flex-start', marginBottom: '12px',
          }}>
            <div style={{
              padding: '12px 16px', borderRadius: '16px',
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.08)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ animation: 'spin 1s linear infinite', display: 'inline-block' }}>⚙️</span>
                <span style={{ fontSize: '12px', color: 'rgba(255,255,255,0.6)' }}>
                  Jarvis is thinking...
                </span>
              </div>
            </div>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* Bottom action area — big mic button */}
      <div style={{
        padding: isMobile ? '16px' : '24px 32px',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px',
        position: 'relative', zIndex: 2,
        borderTop: '1px solid rgba(255,255,255,0.06)',
        background: 'rgba(0,0,0,0.2)',
      }}>
        {/* Status text */}
        <p style={{
          margin: 0, fontSize: '12px', color: 'rgba(255,255,255,0.4)',
          fontWeight: 500, textAlign: 'center',
        }}>
          {listening ? 'Bol rahe hain... (Mic band karne ke liye tap karein)' :
           processing ? 'Jarvis soch raha hai...' :
           speaking ? 'Jarvis bol raha hai... (Band karne ke liye tap karein)' :
           'Mic tap karein aur bolein'}
        </p>

        {/* Mic button */}
        <button
          onClick={() => {
            if (speaking) { stopSpeaking(); return; }
            if (listening) { stopListening(); return; }
            if (!processing) startListening();
          }}
          disabled={processing}
          style={{
            width: micSize, height: micSize, borderRadius: '50%',
            border: 'none', cursor: processing ? 'wait' : 'pointer',
            background: listening
              ? 'linear-gradient(135deg, #EF4444, #DC2626)'
              : speaking
                ? 'linear-gradient(135deg, #8B5CF6, #6366F1)'
                : 'linear-gradient(135deg, #6366F1, #4F46E5)',
            color: '#FFFFFF', fontSize: '32px',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: listening
              ? '0 0 0 12px rgba(239,68,68,0.15), 0 0 40px rgba(239,68,68,0.3)'
              : speaking
                ? '0 0 0 12px rgba(139,92,246,0.15), 0 0 40px rgba(139,92,246,0.3)'
                : '0 0 0 12px rgba(99,102,241,0.1), 0 0 40px rgba(99,102,241,0.2)',
            transition: 'all 0.3s ease',
            animation: listening ? 'micPulse 1.3s ease-in-out infinite' :
                       speaking ? 'speakingPulse 2s ease-in-out infinite' : 'none',
          }}
        >
          {processing ? '⏳' : listening ? '⏹️' : speaking ? '🔊' : '🎙️'}
        </button>

        {/* Keyboard shortcut hint */}
        {!isMobile && (
          <p style={{
            margin: 0, fontSize: '10px', color: 'rgba(255,255,255,0.25)',
          }}>
            Press the mic button or use the floating button anywhere
          </p>
        )}
      </div>

      {/* Animations */}
      <style>{`
        @keyframes jarvisGlow {
          0%, 100% { box-shadow: 0 0 60px rgba(99,102,241,0.3), 0 0 120px rgba(99,102,241,0.1); }
          50% { box-shadow: 0 0 80px rgba(99,102,241,0.4), 0 0 160px rgba(99,102,241,0.15); }
        }
        @keyframes micPulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.08); }
        }
        @keyframes speakingPulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.85; }
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
