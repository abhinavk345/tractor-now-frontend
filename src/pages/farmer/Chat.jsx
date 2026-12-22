
import React, {
  useState,
  useEffect,
  useRef,
} from "react";

import { useNavigate } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContext";

import {
  getConversations,
  getMessages,
  sendMessage,
} from "../../services/ChatService";

import "./Chat.css";

const Chat = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();

  const user = JSON.parse(
    localStorage.getItem("user") || "{}"
  );

  const userId = user.id;

  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] =
    useState(null);

  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");

  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] =
    useState(false);

  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const messagesEndRef = useRef(null);

  // Load conversations
  const loadConversations = async () => {
    try {
      setError("");

      const data = await getConversations(userId);

      setConversations(
        Array.isArray(data) ? data : []
      );

    } catch (err) {
      console.error("Conversation error:", err);
      setError(
        err.response?.data?.message ||
        "Unable to load conversations."
      );
    } finally {
      setLoading(false);
    }
  };

  // Load messages
  const loadMessages = async (
    conversationId,
    showLoader = false
  ) => {
    try {
      if (showLoader) {
        setMessagesLoading(true);
      }

      const data = await getMessages(conversationId);

      setMessages(
        Array.isArray(data) ? data : []
      );

    } catch (err) {
      console.error("Message loading error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to load messages."
      );

    } finally {
      setMessagesLoading(false);
    }
  };

  useEffect(() => {
    if (!userId) {
      navigate("/login", { replace: true });
      return;
    }

    loadConversations();

  }, [userId]);

  // Automatically refresh conversations
  useEffect(() => {
    if (!userId) return;

    const interval = setInterval(() => {
      loadConversations();
    }, 10000);

    return () => clearInterval(interval);

  }, [userId]);

  // Select conversation
  const openConversation = (conversation) => {
    setSelectedConversation(conversation);
    setError("");
    loadMessages(conversation.id, true);
  };

  // Automatically refresh selected conversation
  useEffect(() => {
    if (!selectedConversation?.id) return;

    const conversationId = selectedConversation.id;

    const interval = setInterval(() => {
      loadMessages(conversationId);
    }, 3000);

    return () => clearInterval(interval);

  }, [selectedConversation?.id]);

  // Scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages]);

  // Send message
  const handleSendMessage = async (event) => {
    event.preventDefault();

    const text = message.trim();

    if (!text || !selectedConversation || sending) {
      return;
    }

    try {
      setSending(true);
      setError("");

      const response = await sendMessage(
        selectedConversation.id,
        userId,
        text
      );

      setMessages((previous) => [
        ...previous,
        response,
      ]);

      setMessage("");

      await loadConversations();

    } catch (err) {
      console.error("Send message error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to send message."
      );

    } finally {
      setSending(false);
    }
  };

  // Determine other participant
  const getParticipantName = (conversation) => {
    return conversation.farmerId === userId
      ? conversation.ownerName
      : conversation.farmerName;
  };

  const formatTime = (date) => {
    if (!date) return "";

    return new Date(date).toLocaleTimeString(
      [],
      {
        hour: "2-digit",
        minute: "2-digit",
      }
    );
  };

  if (!userId) {
    return null;
  }

  return (
    <div className="chat-page">

      {/* Header */}
      <header className="chat-header">
        <button
          className="chat-back-button"
          onClick={() => navigate("/farmer/home")}
        >
          ←
        </button>

        <div>
          <h2>Messages</h2>
          <p>Connect with equipment owners</p>
        </div>
      </header>

      <main className="chat-main">

        {/* Conversation list */}
        <aside className="chat-sidebar">

          <div className="chat-sidebar-heading">
            <h3>Conversations</h3>
          </div>

          {loading ? (
            <p className="chat-info">
              Loading conversations...
            </p>
          ) : conversations.length === 0 ? (
            <div className="chat-empty">
              <span>💬</span>
              <h3>No conversations yet</h3>
              <p>
                Contact an equipment owner from
                the equipment details page to start chatting.
              </p>
            </div>
          ) : (

            conversations.map((conversation) => (
              <button
                key={conversation.id}
                className={`conversation-item ${
                  selectedConversation?.id === conversation.id
                    ? "selected"
                    : ""
                }`}
                onClick={() =>
                  openConversation(conversation)
                }
              >

                <div className="conversation-avatar">
                  👤
                </div>

                <div className="conversation-details">
                  <strong>
                    {getParticipantName(conversation)}
                  </strong>

                  <small>
                    {formatTime(conversation.updatedAt)}
                  </small>
                </div>

              </button>
            ))

          )}

        </aside>

        {/* Chat window */}
        <section className="chat-window">

          {selectedConversation ? (
            <>

              <div className="chat-conversation-header">

                <div className="conversation-avatar">
                  👤
                </div>

                <div>
                  <h3>
                    {getParticipantName(
                      selectedConversation
                    )}
                  </h3>

                  <small>Equipment Owner / Farmer</small>
                </div>

              </div>

              <div className="chat-messages">

                {messagesLoading ? (
                  <p className="chat-info">
                    Loading messages...
                  </p>
                ) : messages.length === 0 ? (
                  <div className="chat-empty">
                    <p>
                      Start your conversation.
                    </p>
                  </div>
                ) : (

                  messages.map((item) => {

                    const isMine =
                      Number(item.senderId) ===
                      Number(userId);

                    return (
                      <div
                        key={item.id}
                        className={`message-row ${
                          isMine ? "mine" : "theirs"
                        }`}
                      >

                        <div className="message-bubble">

                          <p>{item.message}</p>

                          <small>
                            {formatTime(item.createdAt)}

                            {isMine && (
                              <span>
                                {" "}
                                {item.status === "READ"
                                  ? "✓✓"
                                  : "✓"}
                              </span>
                            )}
                          </small>

                        </div>

                      </div>
                    );
                  })

                )}

                <div ref={messagesEndRef} />

              </div>

              <form
                className="chat-input-area"
                onSubmit={handleSendMessage}
              >

                <input
                  type="text"
                  value={message}
                  onChange={(event) =>
                    setMessage(event.target.value)
                  }
                  placeholder="Type your message..."
                  maxLength={2000}
                  disabled={sending}
                />

                <button
                  type="submit"
                  disabled={!message.trim() || sending}
                >
                  {sending ? "..." : "➤"}
                </button>

              </form>

            </>

          ) : (

            <div className="chat-placeholder">
              <span>💬</span>
              <h3>Select a conversation</h3>
              <p>
                Choose an equipment owner to view messages.
              </p>
            </div>

          )}

        </section>

      </main>

      {error && (
        <div className="chat-error">
          {error}
        </div>
      )}

      {/* Existing farmer bottom navigation */}
      <nav className="bottom-navigation">

        <button
          className="bottom-nav-item"
          onClick={() => navigate("/farmer/home")}
        >
          <span>🏠</span>
          <small>{t("navigation.home")}</small>
        </button>

        <button
          className="bottom-nav-item"
          onClick={() => navigate("/equipment/search")}
        >
          <span>🔍</span>
          <small>{t("navigation.search")}</small>
        </button>

        <button
          className="bottom-nav-item"
          onClick={() => navigate("/bookings")}
        >
          <span>📅</span>
          <small>{t("navigation.bookings")}</small>
        </button>

        <button className="bottom-nav-item active">
          <span>💬</span>
          <small>{t("navigation.chat")}</small>
        </button>

        <button
          className="bottom-nav-item"
          onClick={() => navigate("/farmer/profile")}
        >
          <span>👤</span>
          <small>{t("navigation.profile")}</small>
        </button>

      </nav>

    </div>
  );
};

export default Chat;
