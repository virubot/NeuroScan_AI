import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '@/lib/api'
import type { ChatConversation, ChatMessage } from '@/types'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { MarkdownText } from '@/components/chat/MarkdownText'
import { Send, MessageCircle, Plus, Trash2, Loader2, Shield, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'

export function NeuroBot() {
  const [conversations, setConversations] = useState<ChatConversation[]>([])
  const [activeConvId, setActiveConvId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [groqConfigured, setGroqConfigured] = useState<boolean>(true)
  const [groqModel, setGroqModel] = useState<string>('')
  const [includePersonalContext, setIncludePersonalContext] = useState(false)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ChatConversation | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const loadConversations = useCallback(async () => {
    try {
      const list = await api.listConversations()
      setConversations(list)
      setActiveConvId((curr) => {
        if (!curr && list.length > 0) {
          setMessages(list[0].messages || [])
          return list[0].id
        }
        return curr
      })
    } catch {
      // handled gracefully
    }
  }, [])

  useEffect(() => {
    api
      .getChatSuggestions()
      .then((res) => {
        setSuggestions(res.suggestions || [])
        setGroqConfigured(res.groq_configured)
        setGroqModel(res.model || '')
      })
      .catch(() => {})
    loadConversations()
  }, [loadConversations])

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const selectConversation = async (id: string) => {
    setActiveConvId(id)
    setError(null)
    try {
      const conv = await api.getConversation(id)
      setMessages(conv.messages || [])
    } catch (err: any) {
      setError(err.message || 'Could not load conversation')
    }
  }

  const handleNewChat = () => {
    setActiveConvId(null)
    setMessages([])
    setError(null)
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    try {
      await api.deleteConversation(deleteTarget.id)
      setConversations((prev) => prev.filter((c) => c.id !== deleteTarget.id))
      if (activeConvId === deleteTarget.id) {
        setActiveConvId(null)
        setMessages([])
      }
      setDeleteTarget(null)
    } catch (err: any) {
      setError(err.message || 'Could not delete conversation')
    }
  }

  const sendText = async (text: string) => {
    if (!text.trim() || sending) return
    const clean = text.trim()
    setInput('')
    setError(null)
    setSending(true)

    const tempId = `temp-${Date.now()}`
    const tempUser: ChatMessage = {
      id: tempId,
      conversation_id: activeConvId || '',
      role: 'user',
      content: clean,
      context_used: false,
      disclaimer_included: false,
      created_at: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, tempUser])

    try {
      const reply = await api.sendChatMessage({
        conversation_id: activeConvId || undefined,
        message: clean,
        include_personal_context: includePersonalContext,
      })
      if (!activeConvId) {
        setActiveConvId(reply.conversation_id)
      }
      const conv = await api.getConversation(reply.conversation_id)
      setMessages(conv.messages || [])
      await loadConversations()
    } catch (err: any) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId))
      setError(err.message || 'Failed to send message')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="space-y-4 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">NeuroBot Educational Assistant</h1>
          <p className="text-sm text-muted-foreground">
            Backend-proxied Groq AI. Ask about Alzheimer&rsquo;s, MRI terminology, Grad-CAM explainability, or cognitive assessments.
          </p>
        </div>
        <Badge variant={groqConfigured ? 'secondary' : 'outline'}>
          {groqConfigured ? `Groq Connected (${groqModel})` : 'GROQ_API_KEY Not Configured'}
        </Badge>
      </div>

      <div className="grid gap-4 lg:grid-cols-4">
        {/* Conversations Sidebar */}
        <Card className="border-border lg:col-span-1 flex flex-col max-h-[300px] lg:max-h-[650px] rounded-2xl">
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <CardTitle className="text-sm">Conversations</CardTitle>
            <Button variant="outline" size="sm" onClick={handleNewChat}>
              <Plus className="w-3.5 h-3.5 mr-1" /> New
            </Button>
          </CardHeader>
          <CardContent className="flex-1 overflow-y-auto space-y-2">
            {conversations.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-6">No saved chats yet.</p>
            ) : (
              conversations.map((c) => (
                <div
                  key={c.id}
                  onClick={() => selectConversation(c.id)}
                  className={cn(
                    'flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors',
                    activeConvId === c.id ? 'bg-primary/10 border-primary/40 font-medium' : 'border-border hover:bg-accent',
                  )}
                >
                  <span className="truncate">{c.title}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setDeleteTarget(c)
                    }}
                    className="text-muted-foreground hover:text-destructive shrink-0"
                    aria-label="Delete conversation"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Chat Window */}
        <Card className="border-border lg:col-span-3 flex flex-col h-[580px] lg:h-[650px] rounded-2xl">
          <CardHeader className="pb-3 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <MessageCircle className="h-4 w-4 text-primary" /> NeuroBot
            </CardTitle>
            <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={includePersonalContext}
                onChange={(e) => setIncludePersonalContext(e.target.checked)}
                className="rounded border-border"
              />
              <span>Share my personal scan/report/assessment summary (opt-in)</span>
            </label>
          </CardHeader>

          <CardContent className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 && (
              <div className="space-y-4 py-6">
                <div className="text-center space-y-1">
                  <Sparkles className="w-8 h-8 text-primary/70 mx-auto" />
                  <p className="text-sm font-medium text-foreground">Ask an educational question</p>
                  <p className="text-xs text-muted-foreground">Choose a suggested topic below or type your own question.</p>
                </div>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {suggestions.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendText(q)}
                      className="text-left text-xs p-3.5 rounded-xl border border-border hover:border-primary/40 hover:bg-primary/5 transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) => (
              <div key={m.id} className={cn('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
                <div
                  className={cn(
                    'max-w-[85%] p-3.5 rounded-2xl break-words',
                    m.role === 'user'
                      ? 'bg-primary text-primary-foreground rounded-br-none text-sm whitespace-pre-wrap'
                      : 'bg-muted/70 text-foreground rounded-bl-none border border-border',
                  )}
                >
                  {m.role === 'assistant' ? <MarkdownText content={m.content} /> : m.content}
                </div>
              </div>
            ))}
            {sending && (
              <div className="flex justify-start">
                <div className="px-4 py-2.5 rounded-2xl bg-muted border border-border text-xs text-muted-foreground flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> NeuroBot is preparing an educational response...
                </div>
              </div>
            )}
            <div ref={scrollRef} />
          </CardContent>

          <CardFooter className="p-3 border-t border-border flex-col gap-2">
            {error && <p className="text-xs text-destructive w-full">{error}</p>}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                sendText(input)
              }}
              className="flex gap-2 w-full"
            >
              <Input
                placeholder="Ask NeuroBot an educational question..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={sending}
              />
              <Button type="submit" disabled={sending || !input.trim()} aria-label="Send message">
                <Send className="w-4 h-4" />
              </Button>
            </form>
            <p className="text-[11px] text-muted-foreground flex items-center gap-1.5 w-full">
              <Shield className="w-3 h-3 shrink-0 text-teal" />
              NeuroBot provides educational health information only. It cannot diagnose conditions or recommend medications.
            </p>
          </CardFooter>
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete Conversation?"
        description={`Permanently remove "${deleteTarget?.title || ''}" from your chat history?`}
        confirmLabel="Delete Chat"
        destructive
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
