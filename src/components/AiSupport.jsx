import React, { useState, useRef, useEffect } from "react";
import "./AiSupport.css";

import image from "../assets/ai-support.gif";

import {
  sendAiMessageStream,
  checkAiHealth,
} from "../services/AiSupportService";

// Create a new conversation
const createSession = () => ({
  id: Date.now() + Math.random(),
  title: "New conversation",
  messages: [
    {
      role: "assistant",
      content:
        "Hello! Welcome to TractorNow AI Support. How can I help you today?",
    },
  ],
});

const BUTTON_SIZE = 65;

export default function AiSupport() {
  const [isOpen, setIsOpen] = useState(false);
  const [sessions, setSessions] = useState(() => [createSession()]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [aiOnline, setAiOnline] = useState(false);

  // Floating button position
  const [position, setPosition] = useState(() => ({
    x: typeof window !== "undefined" ? window.innerWidth - 90 : 20,
    y: typeof window !== "undefined" ? window.innerHeight - 180 : 20,
  }));

  const [dragging, setDragging] = useState(false);

  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);
  const sendingRef = useRef(false);

  const listeningRef = useRef(false);
  const processedResultsRef = useRef(new Set());

  // Dragging refs
  const dragOffsetRef = useRef({ x: 0, y: 0 });
  const pointerStartRef = useRef({ x: 0, y: 0 });
  const hasMovedRef = useRef(false);
  const suppressClickRef = useRef(false);

  // Active session
  const activeSession =
    sessions.find((session) => session.id === activeSessionId) || sessions[0];

  // Keep button within viewport
  const clampPosition = (x, y) => ({
    x: Math.max(0, Math.min(x, window.innerWidth - BUTTON_SIZE)),
    y: Math.max(0, Math.min(y, window.innerHeight - BUTTON_SIZE)),
  });

  // Handle dragging start
  const handlePointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;

    dragOffsetRef.current = {
      x: e.clientX - position.x,
      y: e.clientY - position.y,
    };

    pointerStartRef.current = {
      x: e.clientX,
      y: e.clientY,
    };

    hasMovedRef.current = false;
    suppressClickRef.current = false;

    e.currentTarget.setPointerCapture(e.pointerId);
  };

  // Handle dragging movement
  const handlePointerMove = (e) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;

    const distance = Math.hypot(
      e.clientX - pointerStartRef.current.x,
      e.clientY - pointerStartRef.current.y,
    );

    // Avoid treating a normal click as a drag
    if (!hasMovedRef.current && distance < 5) return;

    hasMovedRef.current = true;
    suppressClickRef.current = true;
    setDragging(true);

    const newPosition = clampPosition(
      e.clientX - dragOffsetRef.current.x,
      e.clientY - dragOffsetRef.current.y,
    );

    setPosition(newPosition);
  };

  // Handle dragging end
  const handlePointerUp = (e) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    setDragging(false);

    if (hasMovedRef.current) {
      // Prevent the click event generated after dragging
      suppressClickRef.current = true;
    }
  };

  // Open / close chat
  const handleFloatingButtonClick = () => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }

    setIsOpen((prev) => !prev);
  };

  // Keep button in bounds after window resize
  useEffect(() => {
    const handleResize = () => {
      setPosition((prev) => clampPosition(prev.x, prev.y));
    };

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  // Check AI server connection
  useEffect(() => {
    let mounted = true;

    const checkConnection = async () => {
      try {
        await checkAiHealth();

        if (mounted) {
          setAiOnline(true);
        }
      } catch (error) {
        if (mounted) {
          setAiOnline(false);
        }
      }
    };

    checkConnection();

    const interval = setInterval(checkConnection, 30000);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  // Set default active session
  useEffect(() => {
    if (!activeSessionId && sessions.length > 0) {
      setActiveSessionId(sessions[0].id);
    }
  }, [activeSessionId, sessions]);

  // Auto-scroll messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [activeSession?.messages, loading]);

  // Update session messages
  const updateMessages = (sessionId, messages) => {
    setSessions((prev) =>
      prev.map((session) =>
        session.id === sessionId ? { ...session, messages } : session,
      ),
    );
  };

  // Create new chat
  const newChat = () => {
    const session = createSession();

    setSessions((prev) => [session, ...prev]);
    setActiveSessionId(session.id);
    setMessage("");

    window.speechSynthesis?.cancel();
    setSpeaking(false);
  };

  // Send message with streaming response
  const sendMessage = async () => {
    const text = message.trim();

    if (!text || sendingRef.current || !activeSession) return;

    if (listeningRef.current) {
      recognitionRef.current?.stop();
    }

    const sessionId = activeSession.id;

    const userMessage = {
      role: "user",
      content: text,
    };

    const updatedMessages = [...activeSession.messages, userMessage];

    const messagesWithAssistant = [
      ...updatedMessages,
      {
        role: "assistant",
        content: "",
      },
    ];

    updateMessages(sessionId, messagesWithAssistant);

    setSessions((prev) =>
      prev.map((session) =>
        session.id === sessionId && session.title === "New conversation"
          ? {
              ...session,
              title: text.slice(0, 35),
            }
          : session,
      ),
    );

    setMessage("");

    sendingRef.current = true;
    setLoading(true);

    let receivedChunks = false;

    try {
      await sendAiMessageStream({
        sessionId,
        message: text,
        history: updatedMessages.slice(-30),

        onChunk: (chunk) => {
          if (!chunk) return;

          receivedChunks = true;

          setSessions((prev) =>
            prev.map((session) => {
              if (session.id !== sessionId) return session;

              const messages = [...session.messages];
              const lastIndex = messages.length - 1;

              if (lastIndex >= 0 && messages[lastIndex].role === "assistant") {
                messages[lastIndex] = {
                  ...messages[lastIndex],
                  content: messages[lastIndex].content + chunk,
                };
              }

              return { ...session, messages };
            }),
          );
        },
      });

      if (!receivedChunks) {
        updateMessages(
          sessionId,
          messagesWithAssistant.map((msg, index) =>
            index === messagesWithAssistant.length - 1
              ? {
                  ...msg,
                  content:
                    "Sorry, AI returned an empty response. Please try again.",
                }
              : msg,
          ),
        );
      }
    } catch (error) {
      console.error("AI Support Streaming Error:", error);

      if (!receivedChunks) {
        setSessions((prev) =>
          prev.map((session) => {
            if (session.id !== sessionId) return session;

            const messages = [...session.messages];
            const lastIndex = messages.length - 1;

            if (lastIndex >= 0 && messages[lastIndex].role === "assistant") {
              messages[lastIndex] = {
                ...messages[lastIndex],
                content:
                  error.message ||
                  "AI support is temporarily unavailable. Please try again.",
              };
            }

            return { ...session, messages };
          }),
        );
      }
    } finally {
      sendingRef.current = false;
      setLoading(false);
    }
  };

  // Initialize speech recognition
  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      console.warn("Speech recognition is not supported in this browser.");
      return;
    }

    const recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      processedResultsRef.current.clear();
      listeningRef.current = true;
      setListening(true);
    };

    recognition.onresult = (event) => {
      let finalTranscript = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];

        if (result.isFinal && !processedResultsRef.current.has(i)) {
          processedResultsRef.current.add(i);
          finalTranscript += result[0].transcript;
        }
      }

      const spokenText = finalTranscript.trim();

      if (spokenText) {
        setMessage((prev) => {
          const separator = prev.trim() ? " " : "";
          return prev + separator + spokenText;
        });
      }
    };

    recognition.onerror = (event) => {
      console.error("Speech recognition error:", event.error);
      listeningRef.current = false;
      setListening(false);
    };

    recognition.onend = () => {
      listeningRef.current = false;
      setListening(false);
    };

    recognitionRef.current = recognition;

    return () => {
      recognition.onresult = null;
      recognition.onend = null;
      recognition.onerror = null;
      recognition.onstart = null;

      recognition.stop();
      recognitionRef.current = null;
      listeningRef.current = false;
    };
  }, []);

  const [chatSize, setChatSize] = useState({
  width: 420,
  height: 600,
});

const [resizing, setResizing] = useState(false);

const resizeRef = useRef({
  startX: 0,
  startY: 0,
  startWidth: 420,
  startHeight: 600,
});

// Start resizing
const handleResizeStart = (e) => {
  e.preventDefault();
  e.stopPropagation();

  resizeRef.current = {
    startX: e.clientX,
    startY: e.clientY,
    startWidth: chatSize.width,
    startHeight: chatSize.height,
  };

  setResizing(true);
};

// Resize chat window
useEffect(() => {
  if (!resizing) return;

  const handleResizeMove = (e) => {
    const deltaX = resizeRef.current.startX - e.clientX;
    const deltaY = resizeRef.current.startY - e.clientY;

    const maxWidth = Math.min(850, window.innerWidth - 20);
    const maxHeight = Math.min(900, window.innerHeight - 20);

    const newWidth = Math.max(
      320,
      Math.min(
        maxWidth,
        resizeRef.current.startWidth + deltaX
      )
    );

    const newHeight = Math.max(
      400,
      Math.min(
        maxHeight,
        resizeRef.current.startHeight + deltaY
      )
    );

    setChatSize({
      width: newWidth,
      height: newHeight,
    });
  };

  const handleResizeEnd = () => {
    setResizing(false);
  };

  document.addEventListener("pointermove", handleResizeMove);
  document.addEventListener("pointerup", handleResizeEnd);
  document.addEventListener("pointercancel", handleResizeEnd);

  return () => {
    document.removeEventListener("pointermove", handleResizeMove);
    document.removeEventListener("pointerup", handleResizeEnd);
    document.removeEventListener("pointercancel", handleResizeEnd);
  };
}, [resizing]);


  // Start / stop speech recognition
  const startSpeechRecognition = () => {
    const recognition = recognitionRef.current;

    if (!recognition) {
      alert("Speech recognition is not supported. Please use Google Chrome.");
      return;
    }

    if (listeningRef.current) {
      recognition.stop();
      return;
    }

    try {
      processedResultsRef.current.clear();
      recognition.start();
    } catch (error) {
      console.error("Unable to start speech recognition:", error);
    }
  };

  // Text to speech
  const speakMessage = (text) => {
    if (!("speechSynthesis" in window)) {
      alert("Text-to-speech is not supported in this browser.");
      return;
    }

    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }

    if (!text?.trim()) return;

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);

    utterance.lang = "en-IN";
    utterance.rate = 1;
    utterance.pitch = 1;

    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);

    window.speechSynthesis.speak(utterance);
  };

  // Close chat popup
  const closeChat = () => {
    recognitionRef.current?.stop();
    window.speechSynthesis?.cancel();

    listeningRef.current = false;

    setListening(false);
    setSpeaking(false);
    setIsOpen(false);
  };

  // Component cleanup
  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
    };
  }, []);

  return (
    <>
      {/* Draggable Floating AI Support Button */}
      {!isOpen && (
        <button
          type="button"
          className={`ai-floating-button ${
            dragging ? "ai-button-dragging" : ""
          }`}
          style={{
            left: `${position.x}px`,
            top: `${position.y}px`,
            right: "auto",
            bottom: "auto",
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onClick={handleFloatingButtonClick}
          aria-label="Open AI Support"
          aria-expanded={isOpen}
        >
          <span className="ai-help-tooltip">Need Help?</span>

          <img src={image} alt="AI Support" draggable="false" />

          <span className="ai-online-dot" />
        </button>
      )}

      {/* AI Chat Popup */}
      {isOpen && (
  <div
    className={`ai-chat-window ${
      resizing ? "ai-chat-resizing" : ""
    }`}
    style={{
      width: `${chatSize.width}px`,
      height: `${chatSize.height}px`,
      maxWidth: "calc(100vw - 20px)",
      maxHeight: "calc(100vh - 20px)",
    }}
  >
    {/* Resize Handle */}
    <div
      className="ai-chat-resize-handle"
      onPointerDown={handleResizeStart}
      title="Drag to resize AI Support"
      role="separator"
      aria-label="Resize AI Support window"
    >
      <span />
    </div>
          {/* Header */}
          <div className="ai-chat-header">
            <div className="ai-header-profile">
              <img src={image} alt="AI Assistant" />

              <div>
                <h3>TractorNow AI</h3>

                <small
                  className={
                    aiOnline ? "ai-status-online" : "ai-status-offline"
                  }
                >
                  {aiOnline ? "● Online Support" : "● AI Server Offline"}
                </small>
              </div>
            </div>

            <div className="ai-header-actions">
              <button
                type="button"
                onClick={newChat}
                title="New conversation"
                aria-label="New conversation"
              >
                ＋
              </button>

              <button
                type="button"
                onClick={closeChat}
                title="Close chat"
                aria-label="Close chat"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Chat Body */}
          <div className="ai-chat-body">
            {/* Session Sidebar */}
            <div className="ai-session-list">
              <button
                type="button"
                onClick={newChat}
                className="ai-new-chat-button"
              >
                + New Chat
              </button>

              {sessions.map((session) => (
                <button
                  type="button"
                  key={session.id}
                  className={activeSessionId === session.id ? "active" : ""}
                  onClick={() => {
                    setActiveSessionId(session.id);
                    setMessage("");
                  }}
                  title={session.title}
                >
                  💬 {session.title}
                </button>
              ))}
            </div>

            {/* Messages Area */}
            <div className="ai-message-area">
              {activeSession?.messages.map((msg, index) => (
                <div key={index} className={`ai-message ${msg.role}`}>
                  <div className="ai-message-content">{msg.content}</div>

                  {msg.role === "assistant" && msg.content.trim() && (
                    <button
                      type="button"
                      className="ai-speak-button"
                      onClick={() => speakMessage(msg.content)}
                      title="Listen to AI response"
                    >
                      {speaking ? "⏹ Stop" : "🔊 Listen"}
                    </button>
                  )}
                </div>
              ))}

              {/* Typing Indicator */}
              {loading &&
                activeSession?.messages[activeSession.messages.length - 1]
                  ?.content === "" && (
                  <div className="ai-message assistant">
                    <div className="ai-message-content">
                      <div className="ai-typing-indicator">
                        <span />
                        <span />
                        <span />
                        <small>AI is thinking...</small>
                      </div>
                    </div>
                  </div>
                )}

              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Input Area */}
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
              placeholder="Ask TractorNow AI anything..."
              rows={1}
              disabled={loading}
            />

            {/* Speech to Text */}
            <button
              type="button"
              className={`ai-mic-button ${listening ? "listening" : ""}`}
              onClick={startSpeechRecognition}
              title={listening ? "Stop listening" : "Speech to text"}
              aria-label={
                listening
                  ? "Stop speech recognition"
                  : "Start speech recognition"
              }
              disabled={loading}
            >
              {listening ? "⏹" : "🎤"}
            </button>

            {/* Send Message */}
            <button
              type="button"
              className="ai-send-button"
              onClick={sendMessage}
              disabled={!message.trim() || loading}
              title="Send message"
            >
              ➤
            </button>
          </div>

          {/* Footer */}
          <div className="ai-chat-bottom">
            {listening ? "Listening... Speak now" : "Powered by TractorNow AI"}
          </div>
        </div>
      )}
    </>
  );
}
