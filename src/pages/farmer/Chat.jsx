
import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import useWebRTCCall from "../../hooks/useWebRTCCall";
import CallPanel from "../../components/chat/CallPanel.jsx";
import EmojiPicker from "emoji-picker-react";

import {
  getOwnerProfile,
  getConversations,
  getMessages,
  sendMessage,
  sendAttachment,
} from "../../services/ChatService";

import "./Chat.css";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api";

const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");

const getMediaUrl = (image) => {
  if (!image) return "";

  if (
    image.startsWith("http://") ||
    image.startsWith("https://") ||
    image.startsWith("data:")
  ) {
    return image;
  }

  return `${API_ORIGIN}/${image.replace(/^\/+/, "")}`;
};

const getInitials = (name = "") => {
  const parts = name.trim().split(/\s+/).filter(Boolean);

  if (!parts.length) return "U";

  return parts
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
};

const ProfileAvatar = ({ name, image, className = "" }) => {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [image]);

  const imageUrl = getMediaUrl(image);

  return (
    <div className={`conversation-avatar ${className}`}>
      {imageUrl && !imageFailed ? (
        <img
          src={imageUrl}
          alt={`${name || "User"} profile`}
          onError={() => setImageFailed(true)}
          loading="lazy"
        />
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </div>
  );
};

const AttachmentPreview = ({ attachmentUrl }) => {
  if (!attachmentUrl) return null;

  const url = getMediaUrl(attachmentUrl);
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
        className="chat-attachment-image"
        onClick={() => window.open(url, "_blank", "noopener,noreferrer")}
        loading="lazy"
      />
    );
  }

  if (audioExtensions.includes(extension)) {
    return (
      <audio controls className="chat-attachment-audio">
        <source src={url} />
        Your browser does not support audio playback.
      </audio>
    );
  }

  if (videoExtensions.includes(extension)) {
    return (
      <video controls className="chat-attachment-video">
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
      className="chat-attachment-link"
    >
      📎 Open attachment
    </a>
  );
};

const Chat = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialConversationId = searchParams.get("conversationId");

  const [profileOpen, setProfileOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [participantProfile, setParticipantProfile] = useState(null);
  const [profileConversation, setProfileConversation] = useState(null);

  const profileModalRef = useRef(null);
  const profileRequestRef = useRef(0);

  let user = {};

  try {
    user = JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    user = {};
  }

  const userId = user.id;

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
  const emojiPickerRef = useRef(null);
  const recognitionRef = useRef(null);
  const messagesEndRef = useRef(null);
  const openedInitialConversationRef = useRef(null);
  const didLoadConversationsRef = useRef(false);
  const selectedConversationIdRef = useRef(null);

  // Determine the other participant.
  const getParticipantName = (conversation) => {
    if (Number(conversation.farmerId) === Number(userId)) {
      return (
        conversation.ownerName ||
        conversation.owner?.fullName ||
        "Equipment Owner"
      );
    }

    return (
      conversation.farmerName ||
      conversation.farmer?.fullName ||
      "Farmer"
    );
  };

  // Get the other participant's photo from conversation data.
  const getParticipantImage = (conversation) => {
    if (!conversation) return "";

    if (Number(conversation.farmerId) === Number(userId)) {
      return (
        conversation.owner?.profileImage ||
        conversation.ownerProfileImage ||
        conversation.ownerImage ||
        ""
      );
    }

    return (
      conversation.farmer?.profileImage ||
      conversation.farmerProfileImage ||
      conversation.farmerImage ||
      ""
    );
  };

  const openParticipantProfile = async (conversation) => {
    if (!conversation) return;

    const participantId = conversation.ownerId;

    setProfileConversation(conversation);
    setProfileOpen(true);
    setProfileLoading(true);
    setProfileError("");
    setParticipantProfile(null);

    const requestId = ++profileRequestRef.current;

    if (!participantId) {
      setProfileLoading(false);
      setProfileError("Owner information is unavailable.");
      return;
    }

    try {
      const profile = await getOwnerProfile(participantId);

      if (requestId !== profileRequestRef.current) return;

      setParticipantProfile(profile);
    } catch (err) {
      if (requestId !== profileRequestRef.current) return;

      console.error("Owner profile error:", err);

      setProfileError(
        err.response?.data?.message ||
          "Unable to load owner profile."
      );
    } finally {
      if (requestId === profileRequestRef.current) {
        setProfileLoading(false);
      }
    }
  };

  const closeProfile = () => {
    profileRequestRef.current += 1;
    setProfileOpen(false);
    setProfileLoading(false);
  };

  useEffect(() => {
    if (!profileOpen) return;

    const handleOutsideClick = (event) => {
      if (!profileModalRef.current?.contains(event.target)) {
        closeProfile();
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        closeProfile();
      }
    };

    document.addEventListener("pointerdown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [profileOpen]);

  const call = useWebRTCCall({
    conversationId: selectedConversation?.id,
  });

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
      .includes(conversationSearch.trim().toLowerCase())
  );

  const filteredMessages = messages.filter((item) =>
    (item.message || "")
      .toLowerCase()
      .includes(messageSearch.trim().toLowerCase())
  );

  const loadConversations = async () => {
    try {
      const data = await getConversations();
      setConversations(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Conversation error:", err);
      setError(
        err.response?.data?.message || "Unable to load conversations."
      );
    } finally {
      setLoading(false);
    }
  };

  const loadMessages = async (conversationId, showLoader = false) => {
    try {
      if (showLoader) setMessagesLoading(true);

      const data = await getMessages(conversationId);

      if (
        Number(selectedConversationIdRef.current) !==
        Number(conversationId)
      ) {
        return;
      }

      setMessages(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Message loading error:", err);
      setError(
        err.response?.data?.message || "Unable to load messages."
      );
    } finally {
      setMessagesLoading(false);
    }
  };

  const openConversation = (conversation) => {
    selectedConversationIdRef.current = conversation.id;

    setConversations((previous) =>
      previous.map((item) =>
        Number(item.id) === Number(conversation.id)
          ? { ...item, unreadCount: 0 }
          : item
      )
    );

    setSelectedConversation(conversation);
    setMessages([]);
    setSelectedFile(null);
    setMessage("");
    setMessageSearch("");
    setShowEmojiPicker(false);
    setError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    loadMessages(conversation.id, true);
  };

  useEffect(() => {
    if (!userId) {
      navigate("/login", { replace: true });
      return;
    }

    if (!didLoadConversationsRef.current) {
      didLoadConversationsRef.current = true;
      loadConversations();
    }
  }, [userId, navigate]);

  useEffect(() => {
    if (!initialConversationId || conversations.length === 0) return;

    if (
      openedInitialConversationRef.current === initialConversationId
    ) {
      return;
    }

    const conversation = conversations.find(
      (item) => Number(item.id) === Number(initialConversationId)
    );

    if (conversation) {
      openedInitialConversationRef.current = initialConversationId;
      openConversation(conversation);
    }
  }, [initialConversationId, conversations]);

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
      alert(
        "Speech recognition is not supported. Please use Google Chrome."
      );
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
          `${previous}${previous ? " " : ""}${transcript}`.slice(
            0,
            2000
          )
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

  const stopSpeechRecognition = () => {
    recognitionRef.current?.stop();
    setIsListening(false);
  };

  const handleFileSelection = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 50 * 1024 * 1024) {
      alert("File size cannot exceed 50 MB");
      event.target.value = "";
      return;
    }

    if (
      !["image/", "audio/", "video/"].some((type) =>
        file.type.startsWith(type)
      )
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

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleEmojiClick = (emojiData) => {
    const emoji = emojiData.emoji;

    setMessage((previous) =>
      previous.length + emoji.length <= 2000
        ? previous + emoji
        : previous
    );

    messageInputRef.current?.focus();
  };

  const handleSendMessage = async (event) => {
    event.preventDefault();

    const text = message.trim();

    if (
      (!text && !selectedFile) ||
      !selectedConversation ||
      sending
    ) {
      return;
    }

    try {
      setSending(true);
      setError("");

      const response = selectedFile
        ? await sendAttachment(
            selectedConversation.id,
            selectedFile,
            text
          )
        : await sendMessage(selectedConversation.id, text);

      if (response) {
        setMessages((previous) => [...previous, response]);
      }

      setMessage("");
      setShowEmojiPicker(false);
      removeSelectedFile();

      await loadConversations();
    } catch (err) {
      console.error("Send message error:", err);

      setError(
        err.response?.data?.message || "Unable to send message."
      );
    } finally {
      setSending(false);
    }
  };

  const renderProfileField = (label, value) => {
    if (!value) return null;

    return (
      <div className="chat-profile-field" key={label}>
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
    );
  };

  if (!userId) return null;

  return (
    <div className="chat-page">
      <header className="chat-header">
        <button
          type="button"
          className="chat-back-button"
          onClick={() => navigate("/farmer/home")}
          aria-label="Back to home"
        >
          ←
        </button>

        <div>
          <h2>Messages</h2>
          <p>Connect with equipment owners</p>
        </div>
      </header>

      <main className="chat-main">
        <aside className="chat-sidebar">
          <div className="chat-sidebar-heading">
            <h3>Conversations</h3>
          </div>

          <div className="chat-search-box">
            <span aria-hidden="true">🔍</span>

            <input
              type="search"
              value={conversationSearch}
              onChange={(event) =>
                setConversationSearch(event.target.value)
              }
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
            <p className="chat-info">Loading conversations...</p>
          ) : conversations.length === 0 ? (
            <div className="chat-empty">
              <span>💬</span>
              <h3>No conversations yet</h3>
              <p>
                Contact an equipment owner from the equipment details
                page to start chatting.
              </p>
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="chat-empty">
              <p>No conversations match “{conversationSearch}”.</p>
            </div>
          ) : (
            filteredConversations.map((conversation) => {
              const participantName = getParticipantName(conversation);
              const participantImage =
                getParticipantImage(conversation);

              return (
                <div
                  key={conversation.id}
                  className={`conversation-item ${
                    Number(selectedConversation?.id) ===
                    Number(conversation.id)
                      ? "selected"
                      : ""
                  }`}
                  role="button"
                  tabIndex={0}
                  onClick={() => openConversation(conversation)}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" ||
                      event.key === " "
                    ) {
                      event.preventDefault();
                      openConversation(conversation);
                    }
                  }}
                >
                  <button
                    type="button"
                    className="chat-profile-avatar-button"
                    onClick={(event) => {
                      event.stopPropagation();
                      openParticipantProfile(conversation);
                    }}
                    title="View owner profile"
                    aria-label={`View ${participantName}'s profile`}
                  >
                    <ProfileAvatar
                      name={participantName}
                      image={participantImage}
                    />
                  </button>

                  <div className="conversation-details">
                    <strong>{participantName}</strong>
                    <small>
                      {formatTime(conversation.updatedAt)}
                    </small>
                  </div>
                </div>
              );
            })
          )}
        </aside>

        <section className="chat-window">
          {selectedConversation ? (
            <>
              <div className="chat-conversation-header">
                <button
                  type="button"
                  className="chat-profile-avatar-button"
                  onClick={() =>
                    openParticipantProfile(selectedConversation)
                  }
                  title="View owner profile"
                  aria-label="View participant profile"
                >
                  <ProfileAvatar
                    name={getParticipantName(selectedConversation)}
                    image={getParticipantImage(selectedConversation)}
                  />
                </button>

                <div className="chat-participant-info">
                  <h3>
                    {getParticipantName(selectedConversation)}
                  </h3>
                  <small>Equipment Owner / Farmer</small>
                </div>

                <div className="chat-header-tools">
                  <input
                    type="search"
                    className="chat-message-search"
                    value={messageSearch}
                    onChange={(event) =>
                      setMessageSearch(event.target.value)
                    }
                    placeholder="Search messages..."
                    aria-label="Search messages in this conversation"
                  />

                  <button
                    type="button"
                    className="chat-call-button audio-call"
                    onClick={() => call.startCall("audio")}
                    disabled={
                      !call.connected || call.callState !== "idle"
                    }
                    title="Audio Call"
                  >
                    📞 <span>Audio</span>
                  </button>

                  <button
                    type="button"
                    className="chat-call-button video-call"
                    onClick={() => call.startCall("video")}
                    disabled={
                      !call.connected || call.callState !== "idle"
                    }
                    title="Video Call"
                  >
                    🎥 <span>Video</span>
                  </button>
                </div>
              </div>

              <div className="chat-messages">
                {messagesLoading ? (
                  <p className="chat-info">Loading messages...</p>
                ) : messages.length === 0 ? (
                  <div className="chat-empty">
                    <p>Start your conversation.</p>
                  </div>
                ) : filteredMessages.length === 0 ? (
                  <div className="chat-empty">
                    <p>No messages match “{messageSearch}”.</p>
                  </div>
                ) : (
                  filteredMessages.map((item) => {
                    const isMine =
                      Number(item.senderId) === Number(userId);

                    return (
                      <div
                        key={item.id}
                        className={`message-row ${
                          isMine ? "mine" : "theirs"
                        }`}
                      >
                        <div className="message-bubble">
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
                className="chat-input-area"
                onSubmit={handleSendMessage}
              >
                {selectedFile && (
                  <div className="chat-selected-file">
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

                <div className="chat-message-composer">
                  <div
                    className="chat-input-wrapper"
                    ref={emojiPickerRef}
                  >
                    <input
                      ref={messageInputRef}
                      type="text"
                      value={message}
                      onChange={(event) =>
                        setMessage(event.target.value)
                      }
                      placeholder="Type your message..."
                      maxLength={2000}
                      disabled={sending}
                      aria-label="Message"
                    />

                    <button
                      type="button"
                      className="chat-emoji-button"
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
                      <div className="chat-emoji-picker">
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
                    onChange={(event) =>
                      setSpeechLanguage(event.target.value)
                    }
                    className="chat-language-select"
                    disabled={sending || isListening}
                    aria-label="Speech language"
                    title="Speech language"
                  >
                    <option value="en-IN">EN</option>
                    <option value="hi-IN">HI</option>
                  </select>

                  <label
                    htmlFor="farmer-chat-file-upload"
                    className="chat-circle-button"
                    title="Attach image, audio or video"
                    aria-label="Attach file"
                  >
                    <span>📎</span>
                  </label>

                  <input
                    id="farmer-chat-file-upload"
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
                    className={`chat-circle-button ${
                      isListening ? "listening" : ""
                    }`}
                    disabled={sending}
                    title={
                      isListening
                        ? "Stop voice typing"
                        : "Start voice typing"
                    }
                    aria-label={
                      isListening
                        ? "Stop voice typing"
                        : "Voice typing"
                    }
                  >
                    <span>{isListening ? "⏹" : "🎤"}</span>
                  </button>

                  <button
                    type="submit"
                    className="chat-send-button"
                    disabled={
                      (!message.trim() && !selectedFile) || sending
                    }
                    title="Send message"
                    aria-label="Send message"
                  >
                    <span>{sending ? "..." : "➤"}</span>
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="chat-placeholder">
              <span>💬</span>
              <h3>Select a conversation</h3>
              <p>Choose an equipment owner to view messages.</p>
            </div>
          )}
        </section>
      </main>

      {error && <div className="chat-error">{error}</div>}

      {selectedConversation && <CallPanel call={call} />}

      {/* Participant Profile Popup */}
      {profileOpen && (
        <div className="chat-profile-overlay">
          <div
            className="chat-profile-modal"
            ref={profileModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="chat-profile-title"
          >
            <div className="chat-profile-header">
              <h3 id="chat-profile-title">Owner Profile</h3>

              <button
                type="button"
                onClick={closeProfile}
                aria-label="Close profile"
              >
                ✕
              </button>
            </div>

            {profileLoading ? (
              <div className="chat-profile-loading">
                <div className="chat-profile-spinner" />
                <p>Loading owner profile...</p>
              </div>
            ) : profileError ? (
              <div className="chat-profile-error">
                <p>{profileError}</p>

                <button
                  type="button"
                  onClick={() =>
                    openParticipantProfile(profileConversation)
                  }
                >
                  Retry
                </button>
              </div>
            ) : participantProfile ? (
              <div className="chat-profile-content">
                <ProfileAvatar
                  name={
                    participantProfile.fullName ||
                    getParticipantName(profileConversation)
                  }
                  image={
                    participantProfile.profileImage ||
                    getParticipantImage(profileConversation)
                  }
                  className="chat-profile-large-avatar"
                />

                <h3>
                  {participantProfile.fullName ||
                    getParticipantName(profileConversation)}
                </h3>

                <span className="chat-profile-role">
                  {participantProfile.role || "EQUIPMENT OWNER"}
                </span>

                <div className="chat-profile-fields">
                  {renderProfileField(
                    "Mobile",
                    participantProfile.mobile
                  )}

                  {renderProfileField(
                    "Email",
                    participantProfile.email
                  )}

                  {renderProfileField(
                    "Village",
                    participantProfile.village
                  )}

                  {renderProfileField(
                    "District",
                    participantProfile.district
                  )}

                  {renderProfileField(
                    "State",
                    participantProfile.state
                  )}

                  {renderProfileField(
                    "PIN Code",
                    participantProfile.pincode
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};

export default Chat;
