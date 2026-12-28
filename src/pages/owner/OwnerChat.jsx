import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import useWebRTCCall from "../../hooks/useWebRTCCall";
import CallPanel from "../../components/chat/CallPanel.jsx";
import EmojiPicker from "emoji-picker-react";
import {
  getConversations,
  getMessages,
  sendMessage,
  sendAttachment,
} from "../../services/ChatService";

import "./OwnerChat.css";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api";

const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");

const getAttachmentUrl = (attachmentUrl) => {
  if (!attachmentUrl) return "";

  if (/^https?:\/\//i.test(attachmentUrl)) {
    return attachmentUrl;
  }

  return `${API_ORIGIN}/${attachmentUrl.replace(/^\/+/, "")}`;
};

const AttachmentPreview = ({ attachmentUrl }) => {
  if (!attachmentUrl) return null;

  const url = getAttachmentUrl(attachmentUrl);
  let extension = "";

  try {
    extension = new URL(url).pathname.split(".").pop().toLowerCase();
  } catch {
    return null;
  }

  const imageExtensions = ["jpg", "jpeg", "png", "gif", "webp"];
  const audioExtensions = ["mp3", "wav", "ogg", "m4a"];
  const videoExtensions = ["mp4", "webm", "mov"];

  if (imageExtensions.includes(extension)) {
    return (
      <img
        src={url}
        alt="Chat attachment"
        className="owner-chat-attachment-image"
        onClick={() => window.open(url, "_blank", "noopener,noreferrer")}
        loading="lazy"
      />
    );
  }

  if (audioExtensions.includes(extension)) {
    return (
      <audio controls className="owner-chat-attachment-audio">
        <source src={url} />
        Your browser does not support audio playback.
      </audio>
    );
  }

  if (videoExtensions.includes(extension)) {
    return (
      <video controls className="owner-chat-attachment-video">
        <source src={url} />
        Your browser does not support video playback.
      </video>
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="owner-chat-attachment-link"
    >
      📎 Open attachment
    </a>
  );
};

const OwnerChat = () => {
  const navigate = useNavigate();

  let user = {};
  try {
    user = JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    user = {};
  }

  const userId = user.id;
  const emojiPickerRef = useRef(null);
  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");

  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const [conversationSearch, setConversationSearch] = useState("");
  const [messageSearch, setMessageSearch] = useState("");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  const [selectedFile, setSelectedFile] = useState(null);
  const [speechLanguage, setSpeechLanguage] = useState("en-IN");
  const [isListening, setIsListening] = useState(false);

  const fileInputRef = useRef(null);
  const messageInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const messagesEndRef = useRef(null);
  const selectedConversationIdRef = useRef(null);
  const didLoadRef = useRef(false);

  const call = useWebRTCCall({
    conversationId: selectedConversation?.id,
  });

  // Owner sees the farmer's name.
  const getParticipantName = (conversation) => {
    if (Number(conversation.ownerId) === Number(userId)) {
      return (
        conversation.farmerName || conversation.farmer?.fullName || "Farmer"
      );
    }

    return (
      conversation.ownerName ||
      conversation.owner?.fullName ||
      "Equipment Owner"
    );
  };

  const formatTime = (date) => {
    if (!date) return "";

    const parsedDate = new Date(date);
    if (Number.isNaN(parsedDate.getTime())) return "";

    return parsedDate.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const filteredConversations = conversations.filter((conversation) =>
    getParticipantName(conversation)
      .toLowerCase()
      .includes(conversationSearch.trim().toLowerCase()),
  );

  // Search is performed over the messages currently loaded for this chat.
  const filteredMessages = messages.filter((item) =>
    (item.message || "")
      .toLowerCase()
      .includes(messageSearch.trim().toLowerCase()),
  );

  const loadConversations = async () => {
    try {
      const data = await getConversations();
      setConversations(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Conversation error:", err);
      setError(err.response?.data?.message || "Unable to load conversations.");
    } finally {
      setLoading(false);
    }
  };

  const loadMessages = async (conversationId, showLoader = false) => {
    try {
      if (showLoader) setMessagesLoading(true);

      const data = await getMessages(conversationId);

      if (
        Number(selectedConversationIdRef.current) !== Number(conversationId)
      ) {
        return;
      }

      setMessages(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Message loading error:", err);
      setError(err.response?.data?.message || "Unable to load messages.");
    } finally {
      setMessagesLoading(false);
    }
  };

  const openConversation = (conversation) => {
    selectedConversationIdRef.current = conversation.id;

    setSelectedConversation(conversation);
    setMessages([]);
    setMessage("");
    setMessageSearch("");
    setShowEmojiPicker(false);
    setSelectedFile(null);
    setError("");

    if (fileInputRef.current) fileInputRef.current.value = "";

    loadMessages(conversation.id, true);
  };

  useEffect(() => {
    if (!userId) {
      navigate("/login", { replace: true });
      return;
    }

    if (!didLoadRef.current) {
      didLoadRef.current = true;
      loadConversations();
    }
  }, [userId, navigate]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    return () => recognitionRef.current?.stop();
  }, []);

  const startSpeechRecognition = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert("Speech recognition is not supported. Please use Google Chrome.");
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = speechLanguage;
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => setIsListening(true);

      recognition.onresult = (event) => {
        const transcript = Array.from(event.results)
          .map((result) => result[0].transcript)
          .join(" ");

        setMessage((previous) =>
          `${previous}${previous ? " " : ""}${transcript}`.slice(0, 2000),
        );
      };

      recognition.onerror = (event) => {
        console.error("Speech recognition error:", event.error);
        setIsListening(false);
      };

      recognition.onend = () => setIsListening(false);

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.error("Speech recognition error:", err);
      setIsListening(false);
    }
  };

  const stopSpeechRecognition = () => {
    recognitionRef.current?.stop();
    setIsListening(false);
  };
  useEffect(() => {
    if (!showEmojiPicker) return;

    const handleOutsideClick = (event) => {
      if (!emojiPickerRef.current?.contains(event.target)) {
        setShowEmojiPicker(false);
      }
    };

    document.addEventListener("pointerdown", handleOutsideClick);

    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
    };
  }, [showEmojiPicker]);

  const handleFileSelection = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 50 * 1024 * 1024) {
      alert("File size cannot exceed 50 MB");
      event.target.value = "";
      return;
    }

    if (
      !["image/", "audio/", "video/"].some((type) => file.type.startsWith(type))
    ) {
      alert("Please select an image, audio or video file.");
      event.target.value = "";
      return;
    }

    setSelectedFile(file);
    setError("");
  };

  const removeSelectedFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleEmojiClick = (emojiData) => {
    const emoji = emojiData.emoji;

    setMessage((previous) =>
      previous.length + emoji.length <= 2000 ? previous + emoji : previous,
    );

    messageInputRef.current?.focus();
  };

  const handleSendMessage = async (event) => {
    event.preventDefault();

    const text = message.trim();
    if ((!text && !selectedFile) || !selectedConversation || sending) return;

    try {
      setSending(true);
      setError("");

      const response = selectedFile
        ? await sendAttachment(selectedConversation.id, selectedFile, text)
        : await sendMessage(selectedConversation.id, text);

      if (response) setMessages((previous) => [...previous, response]);

      setMessage("");
      setShowEmojiPicker(false);
      removeSelectedFile();

      await loadConversations();
    } catch (err) {
      console.error("Send message error:", err);
      setError(err.response?.data?.message || "Unable to send message.");
    } finally {
      setSending(false);
    }
  };

  if (!userId) return null;

  return (
    <div className="owner-chat-page">
      <header className="owner-chat-header">
        <button
          type="button"
          className="owner-chat-back-button"
          onClick={() => navigate("/owner/dashboard")}
          aria-label="Back to dashboard"
        >
          ←
        </button>

        <div>
          <h2>Messages</h2>
          <p>Connect with farmers</p>
        </div>
      </header>

      <main className="owner-chat-main">
        <aside className="owner-chat-sidebar">
          <div className="owner-chat-sidebar-heading">
            <h3>Conversations</h3>
          </div>

          <div className="owner-chat-search-box">
            <span aria-hidden="true">🔍</span>
            <input
              type="search"
              value={conversationSearch}
              onChange={(event) => setConversationSearch(event.target.value)}
              placeholder="Search conversations..."
              aria-label="Search conversations"
            />
            {conversationSearch && (
              <button
                type="button"
                onClick={() => setConversationSearch("")}
                aria-label="Clear conversation search"
              >
                ✕
              </button>
            )}
          </div>

          {loading ? (
            <p className="owner-chat-info">Loading conversations...</p>
          ) : conversations.length === 0 ? (
            <div className="owner-chat-empty">
              <span>💬</span>
              <h3>No conversations yet</h3>
              <p>
                Farmer messages will appear here when they contact you about
                your equipment.
              </p>
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="owner-chat-empty">
              <p>No conversations match “{conversationSearch}”.</p>
            </div>
          ) : (
            filteredConversations.map((conversation) => (
              <button
                type="button"
                key={conversation.id}
                className={`owner-conversation-item ${
                  Number(selectedConversation?.id) === Number(conversation.id)
                    ? "selected"
                    : ""
                }`}
                onClick={() => openConversation(conversation)}
              >
                <div className="owner-conversation-avatar">👤</div>

                <div className="owner-conversation-details">
                  <strong>{getParticipantName(conversation)}</strong>
                  <small>{formatTime(conversation.updatedAt)}</small>
                </div>
              </button>
            ))
          )}
        </aside>

        <section className="owner-chat-window">
          {selectedConversation ? (
            <>
              <div className="owner-chat-conversation-header">
                <div className="owner-conversation-avatar">👤</div>

                <div className="owner-chat-participant-info">
                  <h3>{getParticipantName(selectedConversation)}</h3>
                  <small>Farmer</small>
                </div>

                <div className="owner-chat-header-tools">
                  <input
                    type="search"
                    className="owner-chat-message-search"
                    value={messageSearch}
                    onChange={(event) => setMessageSearch(event.target.value)}
                    placeholder="Search messages..."
                    aria-label="Search messages in this conversation"
                  />

                  <button
                    type="button"
                    className="owner-chat-call-button audio-call"
                    onClick={() => call.startCall("audio")}
                    disabled={!call.connected || call.callState !== "idle"}
                    title="Audio Call"
                  >
                    📞 <span>Audio</span>
                  </button>

                  <button
                    type="button"
                    className="owner-chat-call-button video-call"
                    onClick={() => call.startCall("video")}
                    disabled={!call.connected || call.callState !== "idle"}
                    title="Video Call"
                  >
                    🎥 <span>Video</span>
                  </button>
                </div>
              </div>

              <div className="owner-chat-messages">
                {messagesLoading ? (
                  <p className="owner-chat-info">Loading messages...</p>
                ) : messages.length === 0 ? (
                  <div className="owner-chat-empty">
                    <p>Start your conversation.</p>
                  </div>
                ) : filteredMessages.length === 0 ? (
                  <div className="owner-chat-empty">
                    <p>No messages match “{messageSearch}”.</p>
                  </div>
                ) : (
                  filteredMessages.map((item) => {
                    const isMine = Number(item.senderId) === Number(userId);

                    return (
                      <div
                        key={item.id}
                        className={`owner-message-row ${
                          isMine ? "mine" : "theirs"
                        }`}
                      >
                        <div className="owner-message-bubble">
                          {item.message && <p>{item.message}</p>}

                          {item.attachmentUrl && (
                            <AttachmentPreview
                              attachmentUrl={item.attachmentUrl}
                            />
                          )}

                          <small>
                            {formatTime(item.createdAt)}
                            {isMine && (
                              <span>
                                {" "}
                                {item.status === "READ" ? "✓✓" : "✓"}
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
                className="owner-chat-input-area"
                onSubmit={handleSendMessage}
              >
                {selectedFile && (
                  <div className="owner-chat-selected-file">
                    <span>📎 {selectedFile.name}</span>
                    <button
                      type="button"
                      onClick={removeSelectedFile}
                      disabled={sending}
                    >
                      Remove ✕
                    </button>
                  </div>
                )}

                <div className="owner-chat-message-composer">
                  <div
                    className="owner-chat-input-wrapper"
                    ref={emojiPickerRef}
                  >
                    <input
                      ref={messageInputRef}
                      type="text"
                      value={message}
                      onChange={(event) => setMessage(event.target.value)}
                      placeholder="Type your message..."
                      maxLength={2000}
                      disabled={sending}
                      aria-label="Message"
                    />

                    <button
                      type="button"
                      className="owner-chat-emoji-button"
                      onClick={() =>
                        setShowEmojiPicker((previous) => !previous)
                      }
                      disabled={sending}
                      title="Choose emoji"
                      aria-label="Choose emoji"
                      aria-expanded={showEmojiPicker}
                    >
                      😊
                    </button>

                    {showEmojiPicker && (
                      <div className="owner-chat-emoji-picker">
                        <EmojiPicker
                          onEmojiClick={handleEmojiClick}
                          height={350}
                          width="100%"
                        />
                      </div>
                    )}
                  </div>

                  <select
                    value={speechLanguage}
                    onChange={(event) => setSpeechLanguage(event.target.value)}
                    className="owner-chat-language-select"
                    disabled={sending || isListening}
                    aria-label="Speech language"
                    title="Speech language"
                  >
                    <option value="en-IN">EN</option>
                    <option value="hi-IN">HI</option>
                  </select>

                  <label
                    htmlFor="owner-chat-file-upload"
                    className="owner-chat-circle-button"
                    title="Attach image, audio or video"
                    aria-label="Attach file"
                  >
                    <span>📎</span>
                  </label>

                  <input
                    id="owner-chat-file-upload"
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,audio/*,video/*"
                    onChange={handleFileSelection}
                    disabled={sending}
                    hidden
                  />

                  <button
                    type="button"
                    onClick={
                      isListening
                        ? stopSpeechRecognition
                        : startSpeechRecognition
                    }
                    className={`owner-chat-circle-button ${
                      isListening ? "listening" : ""
                    }`}
                    disabled={sending}
                    title={
                      isListening ? "Stop voice typing" : "Start voice typing"
                    }
                    aria-label={
                      isListening ? "Stop voice typing" : "Voice typing"
                    }
                  >
                    <span>{isListening ? "⏹" : "🎤"}</span>
                  </button>

                  <button
                    type="submit"
                    className="owner-chat-send-button"
                    disabled={(!message.trim() && !selectedFile) || sending}
                    title="Send message"
                    aria-label="Send message"
                  >
                    <span>{sending ? "..." : "➤"}</span>
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="owner-chat-placeholder">
              <span>💬</span>
              <h3>Select a conversation</h3>
              <p>Choose a farmer to view and reply to messages.</p>
            </div>
          )}
        </section>
      </main>

      {error && <div className="owner-chat-error">{error}</div>}
      {selectedConversation && <CallPanel call={call} />}
    </div>
  );
};

export default OwnerChat;
