
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import {
  getConversations,
  getMessages,
  sendMessage,
} from "../../services/ChatService";

import "./OwnerChat.css";

const getArray = (response) => {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.content)) return response.content;
  return [];
};

const OwnerChat = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialId = searchParams.get("conversationId");

  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");

  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const messagesEndRef = useRef(null);
  const selectedIdRef = useRef(null);

  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const ownerId = Number(user.id);

  const formatTime = (dateValue) => {
    if (!dateValue) return "";

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleString([], {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const loadConversations = useCallback(async () => {
    try {
      setError("");

      const response = await getConversations();
      const data = getArray(response);

      setConversations(data);

      // Keep the selected conversation synchronized with refreshed data.
      if (selectedIdRef.current) {
        const updated = data.find(
          (item) => Number(item.id) === Number(selectedIdRef.current)
        );

        if (updated) {
          setSelectedConversation(updated);
        }
      }

      return data;
    } catch (err) {
      console.error("Owner conversations error:", err);
      setError(
        err.response?.data?.message || "Unable to load conversations."
      );
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMessages = useCallback(async (conversationId, showLoader = false) => {
    if (!conversationId) return;

    try {
      if (showLoader) setMessagesLoading(true);

      const response = await getMessages(conversationId);

      // Do not update messages if the owner has selected another conversation.
      if (Number(selectedIdRef.current) !== Number(conversationId)) return;

      setMessages(getArray(response));
    } catch (err) {
      console.error("Owner messages error:", err);
      setError(
        err.response?.data?.message || "Unable to load messages."
      );
    } finally {
      if (showLoader) setMessagesLoading(false);
    }
  }, []);

  const openConversation = (conversation) => {
    selectedIdRef.current = conversation.id;

    setSelectedConversation(conversation);
    setMessages([]);
    setError("");

    setSearchParams({ conversationId: String(conversation.id) });

    loadMessages(conversation.id, true);
  };

  const handleSendMessage = async (event) => {
    event.preventDefault();

    const text = message.trim();

    if (!text || !selectedConversation || sending) return;

    try {
      setSending(true);
      setError("");

      await sendMessage(selectedConversation.id, text);

      setMessage("");

      await loadMessages(selectedConversation.id);
      await loadConversations();
    } catch (err) {
      console.error("Owner send message error:", err);
      setError(
        err.response?.data?.message || "Unable to send message."
      );
    } finally {
      setSending(false);
    }
  };

  // Initial conversation list
  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Open a conversation supplied in the URL.
  useEffect(() => {
    if (!initialId || conversations.length === 0) return;

    const conversation = conversations.find(
      (item) => Number(item.id) === Number(initialId)
    );

    if (conversation && Number(selectedIdRef.current) !== Number(conversation.id)) {
      openConversation(conversation);
    }
  }, [initialId, conversations]);

  // Refresh conversation list periodically.
  useEffect(() => {
    const interval = setInterval(() => {
      loadConversations();
    }, 10000);

    return () => clearInterval(interval);
  }, [loadConversations]);

  // Refresh selected conversation messages periodically.
  useEffect(() => {
    if (!selectedConversation?.id) return;

    const conversationId = selectedConversation.id;

    const interval = setInterval(() => {
      loadMessages(conversationId);
    }, 3000);

    return () => clearInterval(interval);
  }, [selectedConversation?.id, loadMessages]);

  // Scroll to the latest message.
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const getFarmerName = (conversation) => {
    return conversation.farmerName || "Farmer";
  };

  const getLastMessage = (conversation) => {
    return conversation.lastMessage || "Start a conversation";
  };

  const getUnreadCount = (conversation) => {
    return Number(
      conversation.unreadCount || conversation.unreadMessages || 0
    );
  };

  const handleBack = () => {
    selectedIdRef.current = null;
    setSelectedConversation(null);
    setMessages([]);
    setSearchParams({});
  };

  return (
    <div className="owner-chat-page">

      {/* HEADER */}
      <header className="owner-chat-header">
        <div className="owner-chat-brand">
          <span>🚜</span>
          <div>
            <h2>TractorNow</h2>
            <p>Owner Messages</p>
          </div>
        </div>

        <button
          className="owner-chat-dashboard-btn"
          onClick={() => navigate("/owner/dashboard")}
        >
          ← Dashboard
        </button>
      </header>

      <main className="owner-chat-container">

        {/* CONVERSATION SIDEBAR */}
        <aside className={`owner-chat-sidebar ${
          selectedConversation ? "mobile-hidden" : ""
        }`}>
          <div className="owner-chat-sidebar-title">
            <div>
              <h2>Messages</h2>
              <p>Your farmer conversations</p>
            </div>

            <span className="owner-chat-count">
              {conversations.length}
            </span>
          </div>

          {loading ? (
            <div className="owner-chat-empty">Loading conversations...</div>
          ) : conversations.length === 0 ? (
            <div className="owner-chat-empty">
              <div className="owner-chat-empty-icon">💬</div>
              <h3>No messages yet</h3>
              <p>Messages from farmers will appear here.</p>
            </div>
          ) : (
            <div className="owner-chat-conversation-list">
              {conversations.map((conversation) => {
                const unread = getUnreadCount(conversation);

                return (
                  <button
                    key={conversation.id}
                    className={`owner-chat-conversation ${
                      Number(selectedConversation?.id) === Number(conversation.id)
                        ? "selected"
                        : ""
                    }`}
                    onClick={() => openConversation(conversation)}
                  >
                    <div className="owner-chat-avatar">
                      {getFarmerName(conversation).charAt(0).toUpperCase()}
                    </div>

                    <div className="owner-chat-conversation-info">
                      <div className="owner-chat-conversation-top">
                        <strong>{getFarmerName(conversation)}</strong>
                        <small>{formatTime(conversation.updatedAt)}</small>
                      </div>

                      <div className="owner-chat-conversation-bottom">
                        <p>{getLastMessage(conversation)}</p>

                        {unread > 0 && (
                          <span className="owner-chat-unread">
                            {unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* CHAT WINDOW */}
        <section className={`owner-chat-window ${
          !selectedConversation ? "mobile-hidden" : ""
        }`}>
          {!selectedConversation ? (
            <div className="owner-chat-welcome">
              <div className="owner-chat-welcome-icon">💬</div>
              <h2>Your Messages</h2>
              <p>Select a farmer conversation to read and reply.</p>
            </div>
          ) : (
            <>
              <div className="owner-chat-contact-header">
                <button
                  className="owner-chat-back-btn"
                  onClick={handleBack}
                >
                  ←
                </button>

                <div className="owner-chat-avatar">
                  {getFarmerName(selectedConversation).charAt(0).toUpperCase()}
                </div>

                <div>
                  <h3>{getFarmerName(selectedConversation)}</h3>
                  <p>Farmer</p>
                </div>
              </div>

              <div className="owner-chat-messages">
                {messagesLoading ? (
                  <div className="owner-chat-empty">
                    Loading messages...
                  </div>
                ) : messages.length === 0 ? (
                  <div className="owner-chat-empty">
                    No messages in this conversation yet.
                  </div>
                ) : (
                  messages.map((item) => {
                    const isMine =
                      Number(item.senderId) === ownerId;

                    return (
                      <div
                        key={item.id}
                        className={`owner-chat-message-row ${
                          isMine ? "mine" : "theirs"
                        }`}
                      >
                        <div className="owner-chat-message-bubble">
                          <p>{item.message}</p>
                          <small>
                            {formatTime(item.createdAt)}
                            {isMine && item.status === "READ" ? " · Read" : ""}
                          </small>
                        </div>
                      </div>
                    );
                  })
                )}

                <div ref={messagesEndRef} />
              </div>

              {error && (
                <div className="owner-chat-error">{error}</div>
              )}

              <form
                className="owner-chat-compose"
                onSubmit={handleSendMessage}
              >
                <input
                  type="text"
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="Type your reply..."
                  maxLength={2000}
                  disabled={sending}
                />

                <button
                  type="submit"
                  disabled={!message.trim() || sending}
                >
                  {sending ? "Sending..." : "Send ➤"}
                </button>
              </form>
            </>
          )}
        </section>
      </main>
    </div>
  );
};

export default OwnerChat;
