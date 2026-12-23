
import React, { useState, useRef, useEffect } from "react";
import "./AiSupport.css";

const API_URL = "http://localhost:8080/api/ai/chat";

const createSession = () => ({
  id: Date.now(),
  title: "New conversation",
  messages: [
    {
      role: "assistant",
      content:
        "Hello! Welcome to TractorNow AI Support. How can I help you today?",
    },
  ],
});

export default function AiSupport() {
  const [isOpen, setIsOpen] = useState(false);
  const [sessions, setSessions] = useState([createSession()]);
  const [activeSessionId, setActiveSessionId] = useState(
    () => null
  );
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);

  const activeSession =
    sessions.find((s) => s.id === activeSessionId) ||
    sessions[0];

  useEffect(() => {
    if (!activeSessionId && sessions.length) {
      setActiveSessionId(sessions[0].id);
    }
  }, [activeSessionId, sessions]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [activeSession?.messages, loading]);

  const updateMessages = (sessionId, messages) => {
    setSessions((prev) =>
      prev.map((s) =>
        s.id === sessionId ? { ...s, messages } : s
      )
    );
  };

  const newChat = () => {
    const session = createSession();
    setSessions((prev) => [session, ...prev]);
    setActiveSessionId(session.id);
    setMessage("");
  };

  const sendMessage = async () => {
    const text = message.trim();

    if (!text || loading || !activeSession) return;

    const sessionId = activeSession.id;

    const userMessage = {
      role: "user",
      content: text,
    };

    const updatedMessages = [
      ...activeSession.messages,
      userMessage,
    ];

    updateMessages(sessionId, updatedMessages);

    setSessions((prev) =>
      prev.map((s) =>
        s.id === sessionId && s.title === "New conversation"
          ? { ...s, title: text.slice(0, 35) }
          : s
      )
    );

    setMessage("");
    setLoading(true);

    try {
      const token = localStorage.getItem("token");

      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token
            ? { Authorization: `Bearer ${token}` }
            : {}),
        },
        body: JSON.stringify({
          sessionId,
          message: text,
          history: updatedMessages,
        }),
      });

      if (!response.ok) {
        throw new Error("AI service unavailable");
      }

      const data = await response.json();

      updateMessages(sessionId, [
        ...updatedMessages,
        {
          role: "assistant",
          content:
            data.reply || "I couldn't generate a response.",
        },
      ]);
    } catch (error) {
      updateMessages(sessionId, [
        ...updatedMessages,
        {
          role: "assistant",
          content:
            "Sorry, AI support is temporarily unavailable. Please try again.",
        },
      ]);
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const startSpeechRecognition = () => {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert("Speech recognition is not supported in this browser.");
      return;
    }

    if (listening) {
      recognitionRef.current?.stop();
      return;
    }

    const recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onstart = () => setListening(true);

    recognition.onresult = (event) => {
      let transcript = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }

      setMessage(transcript);
    };

    recognition.onend = () => setListening(false);

    recognition.onerror = () => setListening(false);

    recognitionRef.current = recognition;
    recognition.start();
  };

  const speakMessage = (text) => {
    if (!("speechSynthesis" in window)) return;

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-IN";

    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);

    window.speechSynthesis.speak(utterance);
  };

  const closeChat = () => {
    recognitionRef.current?.stop();
    window.speechSynthesis?.cancel();
    setListening(false);
    setSpeaking(false);
    setIsOpen(false);
  };

  return (
    <>
      {/* Floating AI button */}
      <button
        className="ai-floating-button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Open AI Support"
      >
        <img
          src="/assets/ai-support.gif"
          alt="AI Support"
        />
        {!isOpen && <span className="ai-online-dot" />}
      </button>

      {/* Chat popup */}
      {isOpen && (
        <div className="ai-chat-window">

          {/* Header */}
          <div className="ai-chat-header">
            <div className="ai-header-profile">
              <img
                src="/assets/ai-support.gif"
                alt="AI Assistant"
              />
              <div>
                <h3>TractorNow AI</h3>
                <small>● Online Support</small>
              </div>
            </div>

            <div className="ai-header-actions">
              <button
                onClick={newChat}
                title="New conversation"
              >
                ＋
              </button>

              <button
                onClick={closeChat}
                title="Close chat"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Chat body */}
          <div className="ai-chat-body">

            {/* Sessions */}
            <div className="ai-session-list">
              <button onClick={newChat}>
                + New Chat
              </button>

              {sessions.map((session) => (
                <button
                  key={session.id}
                  className={
                    activeSessionId === session.id
                      ? "active"
                      : ""
                  }
                  onClick={() =>
                    setActiveSessionId(session.id)
                  }
                >
                  💬 {session.title}
                </button>
              ))}
            </div>

            {/* Messages */}
            <div className="ai-message-area">
              {activeSession?.messages.map((msg, index) => (
                <div
                  key={index}
                  className={`ai-message ${msg.role}`}
                >
                  <div className="ai-message-content">
                    {msg.content}
                  </div>

                  {msg.role === "assistant" && (
                    <button
                      className="ai-speak-button"
                      onClick={() => speakMessage(msg.content)}
                      title="Listen to response"
                    >
                      <span>🔊</span>
                    </button>
                  )}
                </div>
              ))}

              {loading && (
                <div className="ai-typing">
                  AI is typing...
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Input area */}
          <div className="ai-chat-footer">

            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="Ask anything..."
              rows={1}
            />

            <button
              className={`ai-mic-button ${
                listening ? "listening" : ""
              }`}
              onClick={startSpeechRecognition}
              title="Speech to text"
              disabled={loading}
            >
              🎤
            </button>

            <button
              className="ai-send-button"
              onClick={sendMessage}
              disabled={!message.trim() || loading}
              title="Send message"
            >
              ➤
            </button>
          </div>

          <div className="ai-chat-bottom">
            {listening
              ? "Listening... Speak now"
              : "Powered by TractorNow AI"}
          </div>

        </div>
      )}
    </>
  );
}
