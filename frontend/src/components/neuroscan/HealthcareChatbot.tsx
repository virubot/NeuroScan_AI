import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '@/lib/api'
import type { ChatMessage } from '@/types'
import { Bot, MessageCircle, Send, ShieldAlert, X } from 'lucide-react'
import { cn } from '@/lib/utils'

const QUICK_ACTIONS = [
  { label: 'Check my test results', route: '/reports' },
  { label: 'Upload MRI scan', route: '/mri/analysis' },
  { label: 'View my health', route: '/prediction-results' },
  { label: 'Ask a question', route: null },
]

export function HealthcareChatbot() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [typing, setTyping] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      conversation_id: '',
      role: 'assistant',
      content: "Hello! I'm NeuroBot, your educational health assistant. What would you like to know?",
      model_used: null,
      context_used: false,
      disclaimer_included: true,
      created_at: new Date().toISOString(),
    },
  ])
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [chatError, setChatError] = useState<string | null>(null)

  const scrollRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, typing, open])

  const sendMessage = useCallback(async (rawText: string) => {
    const trimmed = rawText.trim()
    if (!trimmed || typing) return

    const tempUser: ChatMessage = {
      id: `u-${Date.now()}`,
      conversation_id: conversationId || '',
      role: 'user',
      content: trimmed,
      model_used: null,
      context_used: false,
      disclaimer_included: false,
      created_at: new Date().toISOString(),
    }

    setMessages((prev) => [...prev, tempUser])
    setInput('')
    setTyping(true)
    setChatError(null)

    try {
      const reply = await api.sendChatMessage({
        conversation_id: conversationId || undefined,
        message: trimmed,
        include_personal_context: false,
      })
      if (!conversationId) {
        setConversationId(reply.conversation_id)
      }
      const conv = await api.getConversation(reply.conversation_id)
      setMessages((prev) => prev.filter((m) => m.id !== tempUser.id))
      setMessages(conv.messages || [])
    } catch (err: any) {
      setMessages((prev) => prev.filter((m) => m.id !== tempUser.id))
      setChatError(err.message || 'Failed to send message')
    } finally {
      setTyping(false)
    }
  }, [conversationId, typing])

  const handleQuickAction = (label: string, route: string | null) => {
    void sendMessage(label)
    if (route) {
      setTimeout(() => navigate(route), 600)
    } else {
      inputRef.current?.focus()
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-50 print:hidden">
      {open ? (
        <div className="w-[340px] sm:w-[375px] h-[510px] max-h-[82vh] rounded-2xl bg-white border border-[#E2ECF7] shadow-[0_20px_50px_-12px_rgba(15,23,42,0.25)] flex flex-col overflow-hidden">
          {/* Navy Header */}
          <div className="bg-gradient-to-r from-[#0A192F] to-[#13294B] text-white px-4 py-3.5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-[#10927A]/25 border border-[#34D399]/35 flex items-center justify-center">
                <Bot className="h-5 w-5 text-[#34D399]" />
              </div>
              <div>
                <p className="text-sm font-semibold leading-tight">NeuroBot</p>
                <p className="text-[11px] text-[#93C5FD]">Educational Assistant</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1.5 text-white/75 hover:bg-white/10 hover:text-white transition-colors"
              aria-label="Close NeuroBot"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Disclaimer */}
          <div className="bg-[#FEF4E6] border-b border-[#FADCB6] px-3.5 py-1.5 flex items-center gap-2 text-[11px] text-[#9A5308] shrink-0">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            <span>Educational guidance only — not a clinical diagnosis.</span>
          </div>

          {chatError && (
            <div className="px-3.5 py-2 text-xs text-red-700 bg-red-50 border-b border-red-100 shrink-0">
              {chatError}
            </div>
          )}

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#F7FAFF]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  'max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed',
                  msg.role === 'user'
                    ? 'ml-auto bg-[#2563EB] text-white rounded-br-sm shadow-sm whitespace-pre-wrap'
                    : 'mr-auto bg-white border border-[#E2ECF7] text-[#1E293B] rounded-bl-sm shadow-subtle',
                )}
              >
                {msg.content}
              </div>
            ))}

            {typing && (
              <div className="mr-auto rounded-2xl rounded-bl-sm bg-white border border-[#E2ECF7] px-3.5 py-2.5 text-xs text-[#64748B]">
                NeuroBot is preparing an educational response...
              </div>
            )}

            {messages.length <= 2 && !typing && (
              <div className="pt-1 flex flex-wrap gap-1.5">
                {QUICK_ACTIONS.map((action) => (
                  <button
                    key={action.label}
                    type="button"
                    onClick={() => handleQuickAction(action.label, action.route)}
                    className="rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] px-2.5 py-1 text-[11px] font-medium text-[#1D4ED8] transition-colors"
                  >
                    {action.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void sendMessage(input)
            }}
            className="p-3 bg-white border-t border-[#E2ECF7] flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask NeuroBot an educational question..."
              className="flex-1 h-9 rounded-full border border-[#E2ECF7] bg-[#F8FAFC] px-3.5 text-xs text-[#1E293B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB] focus:bg-white transition-colors"
            />
            <button
              type="submit"
              disabled={!input.trim() || typing}
              className="h-9 w-9 rounded-full bg-[#10927A] hover:bg-[#0D7B66] disabled:opacity-45 text-white flex items-center justify-center shrink-0 transition-colors shadow-sm"
              aria-label="Send message"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
          <p className="text-[11px] text-muted-foreground flex items-center gap-1.5 w-full px-3.5 py-1 shrink-0">
            <ShieldAlert className="w-3 h-3 shrink-0 text-teal" />
            NeuroBot provides educational health information only.
          </p>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="h-14 w-14 rounded-full bg-[#10927A] hover:bg-[#0D7B66] text-white shadow-[0_8px_24px_rgba(16,146,122,0.4)] flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
          aria-label="Open NeuroBot"
          title="NeuroBot"
        >
          <MessageCircle className="h-6 w-6 stroke-[2.2]" />
        </button>
      )}
    </div>
  )
}
