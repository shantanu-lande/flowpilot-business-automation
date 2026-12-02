import { useEffect, useRef, useState } from "react";
import { Bot, Plus, Send, Sparkles, User } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const API_BASE_URL = import.meta.env.DEV
  ? "/api"
  : "https://so7bgsbr3zlfec2yhunayxjlsm0cstyo.lambda-url.ap-south-1.on.aws";
const MAX_MESSAGE_LENGTH = 2000;
const MAX_HISTORY_MESSAGES = 12;

const SUGGESTED_QUESTIONS = [
  "How can I automate customer follow-ups?",
  "What are some ways to improve lead conversion?",
  "Help me plan a simple business workflow.",
];

const welcomeMessage = {
  id: "welcome",
  role: "welcome",
  content:
    "Hi! I’m your business assistant. Ask me about lead management, workflow automation, or ways to make your day-to-day operations more efficient.",
};

function AssistantMessage({ message, isUser }) {
  if (isUser) {
    return message.content;
  }

  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]}>
      {message.content}
    </ReactMarkdown>
  );
}

function Assistant() {
  const [messages, setMessages] = useState([welcomeMessage]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [retryMessage, setRetryMessage] = useState("");
  const conversationRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    conversationRef.current?.scrollTo({
      top: conversationRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, isLoading, error]);

  async function sendMessage(text, isRetry = false) {
    const message = text.trim();

    if (!message || isLoading) {
      return;
    }

    const conversationHistory = messages
      .filter((item) => item.role === "user" || item.role === "assistant")
      .map((item) => ({
        role: item.role === "assistant" ? "model" : "user",
        text: item.content,
      }));

    if (
      isRetry &&
      conversationHistory.at(-1)?.role === "user" &&
      conversationHistory.at(-1)?.text === message
    ) {
      conversationHistory.pop();
    }
    const history = conversationHistory.slice(-MAX_HISTORY_MESSAGES);

    if (!isRetry) {
      setMessages((previousMessages) => [
        ...previousMessages,
        { id: `${Date.now()}-user`, role: "user", content: message },
      ]);
      setInput("");
    }

    setError("");
    setRetryMessage("");
    setIsLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, history }),
      });
      const responseText = await response.text();
      let data;

      try {
        data = responseText ? JSON.parse(responseText) : {};
      } catch {
        throw new Error("The assistant returned an invalid response.");
      }

      if (!response.ok || data.success !== true) {
        throw new Error(
          data.error || `The assistant request failed (${response.status}).`
        );
      }

      if (typeof data.reply !== "string" || !data.reply.trim()) {
        throw new Error("The assistant returned an empty response.");
      }

      setMessages((previousMessages) => [
        ...previousMessages,
        {
          id: `${Date.now()}-assistant`,
          role: "assistant",
          content: data.reply.trim(),
        },
      ]);
      setRetryMessage("");
    } catch (requestError) {
      console.error("Could not send assistant message:", requestError);
      setError(requestError.message || "Unable to reach the assistant.");
      setRetryMessage(message);
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    sendMessage(input);
  }

  function handleInputKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage(input);
    }
  }

  function startNewChat() {
    if (isLoading) {
      return;
    }

    setMessages([welcomeMessage]);
    setInput("");
    setError("");
    setRetryMessage("");
    inputRef.current?.focus();
  }

  return (
    <div className="assistant-page">
      <div className="page-heading">
        <div>
          <span className="section-label">WORKSPACE</span>
          <h1>AI Assistant</h1>
          <p>Get practical guidance for your business and workflows.</p>
        </div>
      </div>

      <section className="assistant-chat-card" aria-label="AI Assistant chat">
        <header className="assistant-chat-header">
          <div className="assistant-header-avatar">
            <Bot size={21} />
          </div>
          <div className="assistant-header-copy">
            <strong>Business Assistant</strong>
            <span>
              <i className={isLoading ? "busy" : ""} />
              {isLoading ? "Thinking..." : "Ready to help"}
            </span>
          </div>
          <button
            className="assistant-new-chat"
            type="button"
            onClick={startNewChat}
            disabled={isLoading}
            aria-label="Start a new chat"
          >
            <Plus size={14} />
            <span>New chat</span>
          </button>
          <div className="assistant-powered-label">
            <Sparkles size={14} />
            Gemini
          </div>
        </header>

        <div
          className="assistant-conversation"
          ref={conversationRef}
          aria-live="polite"
          aria-relevant="additions text"
          aria-busy={isLoading}
        >
          {messages.map((message) => {
            const isUser = message.role === "user";
            return (
              <div
                className={`assistant-message-row ${isUser ? "user" : ""}`}
                key={message.id}
              >
                <div
                  className={`assistant-message-avatar ${isUser ? "user" : ""}`}
                  aria-hidden="true"
                >
                  {isUser ? <User size={16} /> : <Bot size={17} />}
                </div>
                <div className="assistant-message-content">
                  {!isUser && (
                    <span className="assistant-message-author">
                      Business Assistant
                    </span>
                  )}
                  <div className="assistant-message-bubble">
                    <AssistantMessage message={message} isUser={isUser} />
                  </div>
                </div>
              </div>
            );
          })}

          {messages.length === 1 && !isLoading && (
            <div className="assistant-suggestions">
              <span>Try asking</span>
              <div>
                {SUGGESTED_QUESTIONS.map((question) => (
                  <button
                    key={question}
                    type="button"
                    onClick={() => sendMessage(question)}
                  >
                    {question}
                  </button>
                ))}
              </div>
            </div>
          )}

          {isLoading && (
            <div className="assistant-message-row" role="status">
              <div className="assistant-message-avatar" aria-hidden="true">
                <Bot size={17} />
              </div>
              <div className="assistant-message-content">
                <span className="assistant-message-author">
                  Business Assistant
                </span>
                <div className="assistant-typing">
                  <i />
                  <i />
                  <i />
                  <span>Gemini is preparing a response...</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="assistant-error" role="alert">
            <span>{error}</span>
            {retryMessage && (
              <button
                type="button"
                onClick={() => sendMessage(retryMessage, true)}
                disabled={isLoading}
              >
                Retry
              </button>
            )}
          </div>
        )}

        <form className="assistant-composer" onSubmit={handleSubmit}>
          <label className="sr-only" htmlFor="assistant-message">
            Message the business assistant
          </label>
          <textarea
            id="assistant-message"
            ref={inputRef}
            value={input}
            onChange={(event) =>
              setInput(event.target.value.slice(0, MAX_MESSAGE_LENGTH))
            }
            onKeyDown={handleInputKeyDown}
            placeholder="Ask a question about your business..."
            maxLength={MAX_MESSAGE_LENGTH}
            rows={2}
            disabled={isLoading}
          />
          <div className="assistant-composer-footer">
            <span>Enter to send · Shift + Enter for a new line</span>
            <div>
              <span className="assistant-character-count">
                {input.length}/{MAX_MESSAGE_LENGTH}
              </span>
              <button
                className="assistant-send-button"
                type="submit"
                disabled={!input.trim() || isLoading}
                aria-label="Send message"
              >
                <Send size={16} />
                <span>Send</span>
              </button>
            </div>
          </div>
        </form>
      </section>
      <p className="assistant-disclaimer">
        AI responses can be inaccurate. Review important business decisions
        before acting on them.
      </p>
    </div>
  );
}

export default Assistant;
