"use client";

import { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Message = { role: "user" | "assistant"; content: string; image?: string };

export default function ChatBox() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (open) {
      dialogRef.current?.showModal();
    } else {
      dialogRef.current?.close();
    }
  }, [open]);

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    const newMessages = [...messages, { role: "user" as const, content: text }];
    setMessages(newMessages);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: newMessages }),
      });

      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({}));
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: err.error || "Something went wrong." },
        ]);
        setLoading(false);
        return;
      }

      // Check if response is JSON (image generation) vs SSE stream
      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        const data = await res.json();
        if (data.type === "image") {
          setMessages((prev) => [
            ...prev,
            { role: "assistant", content: `Generated image: ${data.prompt}`, image: data.url },
          ]);
        } else {
          setMessages((prev) => [
            ...prev,
            { role: "assistant", content: data.error || "Something went wrong." },
          ]);
        }
        setLoading(false);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let assistantContent = "";
      setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split("\n");
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = line.slice(6).trim();
            if (data === "[DONE]") continue;
            try {
              const parsed = JSON.parse(data);
              const delta = parsed.choices?.[0]?.delta?.content;
              if (delta) {
                assistantContent += delta;
                setMessages((prev) => {
                  const copy = [...prev];
                  copy[copy.length - 1] = {
                    role: "assistant",
                    content: assistantContent,
                  };
                  return copy;
                });
              }
            } catch {
              // ignore parse errors
            }
          }
        }
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Failed to connect to Teklrn AI." },
      ]);
    } finally {
      setLoading(false);
    }
  }

  const font = { fontFamily: '"Google Sans", "Google Sans Text", Roboto, "Helvetica Neue", Arial, sans-serif' } as const;

  return (
    <div style={font}>
      {/* Floating button */}
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-6 right-6 z-[9999] flex items-center gap-2 rounded-full bg-white text-gray-700 shadow-[0_2px_12px_rgba(0,0,0,0.12)] hover:shadow-[0_4px_20px_rgba(0,0,0,0.18)] hover:bg-gray-50 transition-all cursor-pointer border border-gray-200 px-4 py-3"
        aria-label="Open chat"
      >
        <img src="/2.2.png" alt="Chat" className="w-10 h-10 shrink-0 object-contain rounded-full p-1" />
        <span className="font-medium text-sm whitespace-nowrap">Chat with AI</span>
      </button>

      {/* Popup dialog */}
      <dialog
        ref={dialogRef}
        onClose={() => setOpen(false)}
        className="w-full max-w-lg bg-white border border-gray-200 rounded-[28px] shadow-[0_8px_40px_rgba(0,0,0,0.18)] p-0 backdrop:bg-black/40 backdrop:backdrop-blur-sm"
      >
        <div className="flex flex-col max-h-[80vh]">
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <div className="flex items-center gap-3">
              <img src="/2.2.png" alt="Teklrn AI" className="w-8 h-8 object-contain rounded-full p-[12%]" />
              <h3 className="text-lg font-medium text-gray-700">Teklrn AI</h3>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="p-2 rounded-full text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-colors"
              aria-label="Close"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 min-h-[200px] bg-white">
              {messages.length === 0 && (
                <div className="flex flex-col items-center justify-center text-center mt-10 gap-3">
                  <img src="/2.2.png" alt="Teklrn AI" className="w-10 h-10 object-contain rounded-full p-[12%]" />
                  <p className="text-gray-500 text-base">
                    How can I help you today?
                  </p>
                  <p className="text-gray-400 text-xs">
                    Try &quot;generate an image of a sunset&quot;
                  </p>
                </div>
              )}
            {messages.map((m, i) => (
              m.role === "user" ? (
                <div key={i} className="flex justify-end">
                  <div className="max-w-[80%] rounded-[24px] rounded-br-md bg-[#f0f4f9] text-gray-800 px-4 py-2.5 text-sm leading-relaxed">
                    {m.content}
                  </div>
                </div>
              ) : (
                <div key={i} className="flex gap-3 justify-start">
                  <img src="/2.2.png" alt="Teklrn AI" className="w-6 h-6 mt-1 shrink-0 object-contain rounded-full p-[12%]" />
                  <div className="max-w-[85%] text-gray-800 text-sm leading-relaxed">
                    {m.image && (
                      <img
                        src={m.image}
                        alt={m.content}
                        className="mb-2 rounded-2xl max-w-full h-auto"
                        loading="lazy"
                      />
                    )}
                    {m.content ? (
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                          ul: ({ children }) => <ul className="list-disc ml-4 mb-2 space-y-1">{children}</ul>,
                          ol: ({ children }) => <ol className="list-decimal ml-4 mb-2 space-y-1">{children}</ol>,
                          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
                          h1: ({ children }) => <h1 className="text-lg font-bold mb-2">{children}</h1>,
                          h2: ({ children }) => <h2 className="text-base font-bold mb-2">{children}</h2>,
                          h3: ({ children }) => <h3 className="text-sm font-bold mb-1">{children}</h3>,
                          code: ({ children, className }) => {
                            const isBlock = className?.includes("language-");
                            return isBlock ? (
                              <pre className="bg-gray-900 text-gray-100 rounded-xl p-3 mb-2 overflow-x-auto text-xs">
                                <code>{children}</code>
                              </pre>
                            ) : (
                              <code className="bg-gray-200 text-gray-800 px-1 py-0.5 rounded text-xs">{children}</code>
                            );
                          },
                          a: ({ href, children }) => (
                            <a href={href} target="_blank" rel="noopener noreferrer" className="text-brand-blue hover:underline">
                              {children}
                            </a>
                          ),
                          strong: ({ children }) => <strong className="font-bold">{children}</strong>,
                          em: ({ children }) => <em className="italic">{children}</em>,
                          blockquote: ({ children }) => (
                            <blockquote className="border-l-2 border-gray-300 pl-3 italic text-gray-600 mb-2">
                              {children}
                            </blockquote>
                          ),
                        }}
                      >
                        {m.content}
                      </ReactMarkdown>
                    ) : (
                      loading && i === messages.length - 1 ? "..." : ""
                    )}
                  </div>
                </div>
              )
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <form onSubmit={sendMessage} className="px-4 pb-4 pt-1 bg-white rounded-b-[28px]">
            <div className="flex items-end gap-2 rounded-[28px] bg-[#f0f4f9] px-2 py-2 focus-within:ring-2 focus-within:ring-brand-blue/30 transition-shadow">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="w-9 h-9 rounded-full text-gray-500 hover:bg-gray-200 flex items-center justify-center shrink-0 transition-colors"
                aria-label="Close"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
                </svg>
              </button>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask anything"
                disabled={loading}
                className="flex-1 bg-transparent text-gray-900 placeholder-gray-500 px-1 py-2 text-sm focus:outline-none disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="w-9 h-9 rounded-full bg-brand-blue text-white flex items-center justify-center hover:bg-brand-blueDark transition-colors disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                aria-label="Send"
              >
                {loading ? (
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-7-7l7 7-7 7" />
                  </svg>
                )}
              </button>
            </div>
          </form>
        </div>
      </dialog>
    </div>
  );
}
