import { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Sparkles, Sidebar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { ThemeToggle } from '@/components/ThemeToggle';
import { ragApi, type ChatMessage } from '@/lib/api';
import { cn } from '@/lib/utils';

interface ChatAreaProps {
  messages: ChatMessage[];
  onNewMessage: (message: ChatMessage) => void;
  hasDocuments: boolean;
}

export function ChatArea({ messages, onNewMessage, hasDocuments }: ChatAreaProps) {
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    // ScrollArea uses Radix UI - need to access the viewport element
    if (scrollRef.current) {
      const viewport = scrollRef.current.querySelector('[data-radix-scroll-area-viewport]');
      if (viewport) {
        viewport.scrollTop = viewport.scrollHeight;
      }
    }
  }, [messages]);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();

    const trimmedInput = input.trim();
    if (!trimmedInput || isLoading) return;

    // Add user message
    const userMessage = ragApi.addMessage({
      role: 'user',
      content: trimmedInput,
    });
    onNewMessage(userMessage);
    setInput('');
    setIsLoading(true);

    try {
      // Get AI response with sources
      const response = await ragApi.query(trimmedInput);
      const assistantMessage = ragApi.addMessage({
        role: 'assistant',
        content: response.answer,
        sources: response.sources,
      });
      onNewMessage(assistantMessage);
    } catch (error) {
      console.error('Query failed:', error);
      const errorMessage = ragApi.addMessage({
        role: 'assistant',
        content: 'Sorry, I encountered an error processing your request. Please try again.',
      });
      onNewMessage(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const formatTime = (date: Date) => {
    return new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  };

  return (
    <div className="h-full flex flex-col bg-background">
      <div className="flex items-center gap-3 p-4 pl-14 border-b border-border">
        <div className="flex-1">
          <h1 className="font-semibold text-foreground">Document Assistant</h1>
          <p className="text-xs text-muted-foreground">
            Ask questions about your uploaded documents
          </p>
        </div>
        <ThemeToggle />
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 p-4" ref={scrollRef}>
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4">
            <div className="p-4 rounded-2xl bg-gradient-to-br from-primary/10 to-accent/50 mb-4">
              <Bot className="w-12 h-12 text-primary" />
            </div>
            <h2 className="text-xl font-semibold mb-2 gradient-text">
              Ready to help
            </h2>
            <p className="text-muted-foreground max-w-md">
              {hasDocuments
                ? "I've indexed your documents. Ask me anything about their contents!"
                : "Upload some documents using the sidebar, then ask me questions about them."}
            </p>
            {hasDocuments && (
              <div className="mt-6 flex flex-wrap gap-2 justify-center">
                {['Summarize the documents', 'What are the key points?', 'Find specific information'].map((suggestion) => (
                  <button
                    key={suggestion}
                    onClick={() => setInput(suggestion)}
                    className="px-4 py-2 text-sm rounded-full bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4 max-w-3xl mx-auto">
            {messages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  "flex gap-3 animate-fade-in",
                  message.role === 'user' ? 'justify-end' : 'justify-start'
                )}
              >
                {message.role === 'assistant' && (
                  <div className="flex-shrink-0 p-2 rounded-lg bg-primary/10 h-fit">
                    <Bot className="w-4 h-4 text-primary" />
                  </div>
                )}
                <div
                  className={cn(
                    "max-w-[80%] px-4 py-3",
                    message.role === 'user'
                      ? 'chat-bubble-user'
                      : 'chat-bubble-assistant'
                  )}
                >
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">
                    {message.content}
                  </p>
                  {/* Source citations for assistant messages */}
                  {message.role === 'assistant' && message.sources && message.sources.length > 0 && (
                    <div className="mt-3 pt-2 border-t border-primary/10">
                      <p className="text-[10px] text-muted-foreground mb-1.5 font-medium">Sources:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {message.sources.map((source, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] bg-primary/10 text-primary/80 font-medium"
                          >
                            📄 {source}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  <p className="text-[10px] text-muted-foreground mt-2">
                    {formatTime(message.timestamp)}
                  </p>
                </div>
                {message.role === 'user' && (
                  <div className="flex-shrink-0 p-2 rounded-lg bg-secondary h-fit">
                    <User className="w-4 h-4 text-secondary-foreground" />
                  </div>
                )}
              </div>
            ))}

            {/* Typing indicator */}
            {isLoading && (
              <div className="flex gap-3 animate-fade-in">
                <div className="flex-shrink-0 p-2 rounded-lg bg-primary/10 h-fit">
                  <Bot className="w-4 h-4 text-primary" />
                </div>
                <div className="chat-bubble-assistant px-4 py-3">
                  <div className="flex gap-1">
                    <span className="w-2 h-2 rounded-full bg-muted-foreground/50 animate-typing" style={{ animationDelay: '0s' }} />
                    <span className="w-2 h-2 rounded-full bg-muted-foreground/50 animate-typing" style={{ animationDelay: '0.2s' }} />
                    <span className="w-2 h-2 rounded-full bg-muted-foreground/50 animate-typing" style={{ animationDelay: '0.4s' }} />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </ScrollArea>

      {/* Input Area */}
      <div className="p-4 border-t border-border bg-background">
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto">
          <div className="relative flex items-end gap-2 p-2 rounded-2xl bg-secondary/50 border border-border focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10 transition-all">
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={hasDocuments ? "Ask about your documents..." : "Upload documents first..."}
              disabled={!hasDocuments || isLoading}
              className="flex-1 min-h-[44px] max-h-[120px] resize-none border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 text-sm placeholder:text-muted-foreground/60"
              rows={1}
            />
            <Button
              type="submit"
              size="icon"
              disabled={!input.trim() || !hasDocuments || isLoading}
              className="flex-shrink-0 h-10 w-10 rounded-xl bg-primary hover:bg-primary/90 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>
          <p className="text-[11px] text-muted-foreground text-center mt-2">
            Press Enter to send, Shift + Enter for new line
          </p>
        </form>
      </div>
    </div>
  );
}
