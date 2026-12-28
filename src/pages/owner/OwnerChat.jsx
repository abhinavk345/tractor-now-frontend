import React, { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import useWebRTCCall from "../../hooks/useWebRTCCall";
import CallPanel from "../../components/chat/CallPanel.jsx";
import EmojiPicker from "emoji-picker-react";
import ParticipantProfileModal from "../../components/chat/ParticipantProfileModal";
import ConversationContextMenu from "../../components/chat/ConversationContextMenu";
import Swal from "sweetalert2";

import {
  getConversations,
  getMessages,
  sendMessage,
  sendAttachment,
  getFarmerProfile,
  deleteMessages,
  clearConversation,
  deleteConversation,
  setConversationBlocked,
  setConversationPinned,
  setConversationMuted,
} from "../../services/ChatService";

import "./OwnerChat.css";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api";

const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");

const getMediaUrl = (image) => {
  if (!image || typeof image !== "string") return "";

  const value = image.trim();

  if (!value) return "";

  if (/^(https?:\/\/|data:|blob:)/i.test(value)) {
    return value;
  }

  return `${API_ORIGIN}/${value.replace(/^\/+/, "")}`;
};

const getInitials = (name = "") => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);

  if (!parts.length) return "U";

  return parts
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
};

// ======================================================
// PROFILE AVATAR
// ======================================================

const ProfileAvatar = ({ name, image, className = "" }) => {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [image]);

  const imageUrl = getMediaUrl(image);

  return (
    <div className={`owner-conversation-avatar ${className}`}>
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

// ======================================================
// ATTACHMENT PREVIEW
// ======================================================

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

// ======================================================
// OWNER CHAT
// ======================================================

const OwnerChat = () => {
  const navigate = useNavigate();

  let user = {};

  try {
    user = JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    user = {};
  }

  const userId = user.id;

  // ======================================================
  // CHAT STATE
  // ======================================================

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

  const [lastMessages, setLastMessages] = useState({});

  const [selectedMessageIds, setSelectedMessageIds] = useState([]);
  const [selectionMode, setSelectionMode] = useState(false);
  const [deletingMessages, setDeletingMessages] = useState(false);

  const [selectedFile, setSelectedFile] = useState(null);
  const [speechLanguage, setSpeechLanguage] = useState("en-IN");
  const [isListening, setIsListening] = useState(false);

  // ======================================================
  // CONTEXT MENU STATE
  // ======================================================

  const [contextMenu, setContextMenu] = useState(null);

  const closeConversationContextMenu = () => {
    setContextMenu(null);
  };

  const openConversationContextMenu = (event, conversation) => {
    event.preventDefault();
    event.stopPropagation();

    setContextMenu({
      conversation,
      x: event.clientX,
      y: event.clientY,
    });
  };

  // ======================================================
  // RESIZABLE SIDEBAR
  // ======================================================

  const [sidebarWidth, setSidebarWidth] = useState(320);

  const isResizingRef = useRef(false);
  const layoutRef = useRef(null);

  const startResizing = useCallback((event) => {
    event.preventDefault();

    isResizingRef.current = true;

    document.body.classList.add("owner-chat-resizing");
  }, []);

  useEffect(() => {
    const handlePointerMove = (event) => {
      if (!isResizingRef.current || !layoutRef.current) return;

      const layoutRect = layoutRef.current.getBoundingClientRect();
      const newWidth = event.clientX - layoutRect.left;

      setSidebarWidth(Math.min(600, Math.max(240, newWidth)));
    };

    const stopResizing = () => {
      if (!isResizingRef.current) return;

      isResizingRef.current = false;

      document.body.classList.remove("owner-chat-resizing");
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopResizing);
    window.addEventListener("pointercancel", stopResizing);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopResizing);
      window.removeEventListener("pointercancel", stopResizing);

      stopResizing();
    };
  }, []);

  // ======================================================
  // PROFILE STATE
  // ======================================================

  const [profileOpen, setProfileOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [participantProfile, setParticipantProfile] = useState(null);
  const [profileConversation, setProfileConversation] = useState(null);

  // ======================================================
  // REFS
  // ======================================================

  const fileInputRef = useRef(null);
  const messageInputRef = useRef(null);
  const emojiPickerRef = useRef(null);
  const recognitionRef = useRef(null);
  const messagesEndRef = useRef(null);

  const selectedConversationIdRef = useRef(null);
  const didLoadRef = useRef(false);
  const profileRequestRef = useRef(0);

  // ======================================================
  // WEBRTC
  // ======================================================

  const call = useWebRTCCall({
    conversationId: selectedConversation?.id,
  });

  // ======================================================
  // PARTICIPANT DETAILS
  // ======================================================

  const getParticipantName = (conversation) => {
    if (!conversation) return "Farmer";

    if (Number(conversation.ownerId) === Number(userId)) {
      return (
        conversation.farmerName ||
        conversation.farmer?.fullName ||
        "Farmer"
      );
    }

    return (
      conversation.ownerName ||
      conversation.owner?.fullName ||
      "Equipment Owner"
    );
  };

  const getParticipantImage = (conversation) => {
    if (!conversation) return "";

    if (Number(conversation.ownerId) === Number(userId)) {
      return (
        conversation.farmerProfileImage ||
        conversation.farmer?.profileImage ||
        conversation.farmerImage ||
        ""
      );
    }

    return (
      conversation.ownerProfileImage ||
      conversation.owner?.profileImage ||
      conversation.ownerImage ||
      ""
    );
  };

  // ======================================================
  // PROFILE HANDLERS
  // ======================================================

  const openParticipantProfile = async (conversation) => {
    if (!conversation) return;

    const participantId = conversation.farmerId;
    const requestId = ++profileRequestRef.current;

    setProfileConversation(conversation);
    setProfileOpen(true);
    setProfileLoading(false);
    setProfileError("");
    setParticipantProfile(null);

    if (!participantId) {
      setProfileError("Farmer information is unavailable.");
      return;
    }

    setProfileLoading(true);

    try {
      const profile = await getFarmerProfile(participantId);

      if (requestId !== profileRequestRef.current) return;

      if (!profile) {
        throw new Error("Farmer profile was not returned.");
      }

      setParticipantProfile(profile);
    } catch (err) {
      if (requestId !== profileRequestRef.current) return;

      console.error("Farmer profile error:", err);

      setProfileError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load farmer profile."
      );
    } finally {
      if (requestId === profileRequestRef.current) {
        setProfileLoading(false);
      }
    }
  };

  const closeParticipantProfile = () => {
    profileRequestRef.current += 1;

    setProfileOpen(false);
    setProfileLoading(false);
    setProfileError("");
    setParticipantProfile(null);
    setProfileConversation(null);
  };

  const retryParticipantProfile = () => {
    if (profileConversation) {
      openParticipantProfile(profileConversation);
    }
  };

  // ======================================================
  // MESSAGE SELECTION
  // ======================================================

  const toggleMessageSelection = (messageId) => {
    setSelectedMessageIds((previous) =>
      previous.includes(messageId)
        ? previous.filter((id) => id !== messageId)
        : [...previous, messageId]
    );
  };

  const selectAllMessages = () => {
    setSelectedMessageIds(messages.map((item) => item.id));
  };

  const clearMessageSelection = () => {
    setSelectedMessageIds([]);
    setSelectionMode(false);
  };

  const isAllMessagesSelected =
    messages.length > 0 &&
    selectedMessageIds.length === messages.length;

  // ======================================================
  // DELETE SELECTED MESSAGES
  // ======================================================

  const handleDeleteSelectedMessages = async () => {
    if (
      !selectedConversation ||
      selectedMessageIds.length === 0 ||
      deletingMessages
    ) {
      return;
    }

    const selectedMessages = messages.filter((item) =>
      selectedMessageIds.includes(item.id)
    );

    const ownMessages = selectedMessages.filter(
      (item) => Number(item.senderId) === Number(userId)
    );

    const receivedMessages = selectedMessages.length - ownMessages.length;
    const count = selectedMessages.length;

    const confirmation = await Swal.fire({
      title: `Delete ${count} selected ${
        count === 1 ? "message" : "messages"
      }?`,

      html: `
        <div style="text-align:left">
          <p>Choose how you want to delete these messages.</p>

          <p>
            <strong>Delete for me:</strong>
            Hide all selected messages only from your chat.
          </p>

          <p>
            <strong>Delete for everyone:</strong>
            Hide your sent messages from both participants.
          </p>

          ${
            receivedMessages > 0
              ? `<p style="color:#d97706">
                  ${receivedMessages} received messages will
                  only be deleted for you.
                </p>`
              : ""
          }
        </div>
      `,

      icon: "warning",
      showCancelButton: true,
      showDenyButton: true,
      confirmButtonText: "Delete for me",
      denyButtonText: "Delete for everyone",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#64748b",
      denyButtonColor: "#dc2626",
      reverseButtons: true,
    });

    if (!confirmation.isConfirmed && !confirmation.isDenied) {
      return;
    }

    const deleteForEveryone = confirmation.isDenied;

    try {
      setDeletingMessages(true);

      const result = await deleteMessages(
        selectedConversation.id,
        selectedMessageIds,
        deleteForEveryone
      );

      const updatedMessages = await getMessages(
        selectedConversation.id
      );

      setMessages(
        Array.isArray(updatedMessages) ? updatedMessages : []
      );

      clearMessageSelection();

      await Swal.fire({
        icon: "success",
        title: "Messages deleted",
        text: deleteForEveryone
          ? `${result.deletedForEveryone ?? 0} messages deleted for everyone. ${
              result.hiddenForMe
                ? `${result.hiddenForMe} hidden only for you.`
                : ""
            }`
          : "Selected messages were deleted from your chat.",
        timer: 2200,
        showConfirmButton: false,
      });
    } catch (error) {
      console.error("Message deletion error:", error);

      Swal.fire({
        icon: "error",
        title: "Deletion failed",
        text:
          error.response?.data?.message ||
          "Unable to delete selected messages.",
      });
    } finally {
      setDeletingMessages(false);
    }
  };

  // ======================================================
  // TIME HELPERS
  // ======================================================

  const formatTime = (date) => {
    if (!date) return "";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) return "";

    return parsedDate.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // ======================================================
  // LATEST MESSAGE HELPERS
  // ======================================================

  const getLatestMessage = (conversation) => {
    return lastMessages[conversation.id] || null;
  };

  const getLastMessagePreview = (conversation) => {
    const latestMessage = getLatestMessage(conversation);

    if (!latestMessage) {
      return Number(conversation.messageCount || 0) > 0
        ? "Message unavailable"
        : "No messages yet";
    }

    const preview = latestMessage.message?.trim()
      ? latestMessage.message
      : latestMessage.attachmentUrl
        ? "📎 Attachment"
        : "Message";

    const isMine =
      Number(latestMessage.senderId) === Number(userId);

    return isMine ? `You: ${preview}` : preview;
  };

  const getConversationTime = (conversation) => {
    const latestMessage = getLatestMessage(conversation);

    return formatTime(
      latestMessage?.createdAt || conversation.updatedAt
    );
  };

  const getUnreadCount = (conversation) => {
    return Math.max(0, Number(conversation.unreadCount || 0));
  };

  const findLatestMessage = (messageList) => {
    if (!Array.isArray(messageList) || messageList.length === 0) {
      return null;
    }

    return messageList.reduce((latest, current) => {
      if (!latest) return current;

      return new Date(current.createdAt).getTime() >
        new Date(latest.createdAt).getTime()
        ? current
        : latest;
    }, null);
  };

  // ======================================================
  // SEARCH
  // ======================================================

  const filteredConversations = conversations
    .filter((conversation) =>
      getParticipantName(conversation)
        .toLowerCase()
        .includes(conversationSearch.trim().toLowerCase())
    )
    .sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) {
        return a.pinned ? -1 : 1;
      }

      return (
        new Date(b.updatedAt || 0).getTime() -
        new Date(a.updatedAt || 0).getTime()
      );
    });

  const filteredMessages = messages.filter((item) =>
    (item.message || "")
      .toLowerCase()
      .includes(messageSearch.trim().toLowerCase())
  );

  // ======================================================
  // LOAD CONVERSATIONS
  // ======================================================

  const loadConversations = async () => {
    try {
      const data = await getConversations();

      const conversationList = Array.isArray(data) ? data : [];

      setConversations(conversationList);

      const previews = await Promise.all(
        conversationList.map(async (conversation) => {
          try {
            const response = await getMessages(conversation.id);

            const messageList = Array.isArray(response)
              ? response
              : [];

            return [
              conversation.id,
              findLatestMessage(messageList),
            ];
          } catch (err) {
            console.error(
              `Unable to load preview for conversation ${conversation.id}:`,
              err
            );

            return [conversation.id, null];
          }
        })
      );

      setLastMessages(Object.fromEntries(previews));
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

  // ======================================================
  // LOAD MESSAGES
  // ======================================================

  const loadMessages = async (conversationId, showLoader = false) => {
    try {
      if (showLoader) {
        setMessagesLoading(true);
      }

      const data = await getMessages(conversationId);

      if (
        Number(selectedConversationIdRef.current) !==
        Number(conversationId)
      ) {
        return;
      }

      const messageList = Array.isArray(data) ? data : [];

      setMessages(messageList);

      const latestMessage = findLatestMessage(messageList);

      setLastMessages((previous) => ({
        ...previous,
        [conversationId]: latestMessage,
      }));
    } catch (err) {
      console.error("Message loading error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to load messages."
      );
    } finally {
      if (
        Number(selectedConversationIdRef.current) ===
        Number(conversationId)
      ) {
        setMessagesLoading(false);
      }
    }
  };

  // ======================================================
  // OPEN / CLOSE CONVERSATION
  // ======================================================

  const openConversation = (conversation) => {
    selectedConversationIdRef.current = conversation.id;

    setConversations((previous) =>
      previous.map((item) =>
        Number(item.id) === Number(conversation.id)
          ? { ...item, unreadCount: 0 }
          : item
      )
    );

    setSelectedConversation({
      ...conversation,
      unreadCount: 0,
    });

    setMessages([]);
    setSelectedMessageIds([]);
    setSelectionMode(false);
    setMessage("");
    setMessageSearch("");
    setShowEmojiPicker(false);
    setSelectedFile(null);
    setError("");
    setContextMenu(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    loadMessages(conversation.id, true);
  };

  const backToConversations = () => {
    selectedConversationIdRef.current = null;

    setSelectedMessageIds([]);
    setSelectionMode(false);
    setSelectedConversation(null);
    setMessages([]);
    setMessage("");
    setSelectedFile(null);
    setMessageSearch("");
    setShowEmojiPicker(false);
    setMessagesLoading(false);
    setContextMenu(null);
  };

  // ======================================================
  // CONVERSATION CONTEXT MENU ACTIONS
  // ======================================================

const handleClearConversation = async (conversation) => {
  const result = await Swal.fire({
    title: "Clear conversation?",
    text: "All messages in this conversation will be cleared for you.",
    icon: "warning",
    showCancelButton: true,
    confirmButtonText: "Yes, clear it",
    cancelButtonText: "Cancel",
    confirmButtonColor: "#d33",
    reverseButtons: true,
  });

  if (!result.isConfirmed) return;

  try {
    await clearConversation(conversation.id);

    await Swal.fire({
      title: "Cleared!",
      text: "Conversation cleared successfully.",
      icon: "success",
      timer: 1800,
      showConfirmButton: false,
    });

    await loadConversations();
  } catch (error) {
    Swal.fire({
      title: "Error",
      text: error.response?.data?.message || "Unable to clear conversation.",
      icon: "error",
    });
  }
};

 const handleDeleteConversation = async (conversation) => {
  const result = await Swal.fire({
    title: "Delete conversation?",
    text: "This conversation will be removed from your chat list. This action cannot be undone.",
    icon: "warning",
    showCancelButton: true,
    confirmButtonText: "Delete",
    cancelButtonText: "Cancel",
    confirmButtonColor: "#d33",
    reverseButtons: true,
  });

  if (!result.isConfirmed) return;

  try {
    await deleteConversation(conversation.id);

    await Swal.fire({
      title: "Deleted!",
      text: "Conversation deleted successfully.",
      icon: "success",
      timer: 1800,
      showConfirmButton: false,
    });

    await loadConversations();
  } catch (error) {
    Swal.fire({
      title: "Error",
      text: error.response?.data?.message || "Unable to delete conversation.",
      icon: "error",
    });
  }
};

  const handleTogglePin = async (conversation) => {
    if (!conversation) return;

    const newPinnedState = !Boolean(conversation.pinned);

    try {
      await setConversationPinned(
        conversation.id,
        newPinnedState
      );

      setConversations((previous) =>
        previous.map((item) =>
          Number(item.id) === Number(conversation.id)
            ? { ...item, pinned: newPinnedState }
            : item
        )
      );

      setSelectedConversation((previous) =>
        previous &&
        Number(previous.id) === Number(conversation.id)
          ? { ...previous, pinned: newPinnedState }
          : previous
      );

      setContextMenu(null);
    } catch (error) {
      console.error("Pin conversation error:", error);

      Swal.fire({
        icon: "error",
        title: "Unable to update pin",
        text:
          error.response?.data?.message ||
          "Unable to update conversation pin status.",
      });
    }
  };

  const handleToggleMute = async (conversation) => {
    if (!conversation) return;

    const newMutedState = !Boolean(conversation.muted);

    try {
      await setConversationMuted(
        conversation.id,
        newMutedState
      );

      setConversations((previous) =>
        previous.map((item) =>
          Number(item.id) === Number(conversation.id)
            ? { ...item, muted: newMutedState }
            : item
        )
      );

      setSelectedConversation((previous) =>
        previous &&
        Number(previous.id) === Number(conversation.id)
          ? { ...previous, muted: newMutedState }
          : previous
      );

      setContextMenu(null);
    } catch (error) {
      console.error("Mute conversation error:", error);

      Swal.fire({
        icon: "error",
        title: "Unable to update notifications",
        text:
          error.response?.data?.message ||
          "Unable to update mute status.",
      });
    }
  };

 const handleToggleBlock = async (conversation) => {
  const currentlyBlocked = Boolean(conversation.blockedByMe);
  const action = currentlyBlocked ? "unblock" : "block";

  const result = await Swal.fire({
    title: `${currentlyBlocked ? "Unblock" : "Block"} user?`,
    text: currentlyBlocked
      ? "This user will be able to contact you again."
      : "Are you sure you want to block this user?",
    icon: "warning",
    showCancelButton: true,
    confirmButtonText: currentlyBlocked ? "Yes, unblock" : "Yes, block",
    cancelButtonText: "Cancel",
    confirmButtonColor: currentlyBlocked ? "#3085d6" : "#d33",
    reverseButtons: true,
  });

  if (!result.isConfirmed) return;

  try {
    await setConversationBlocked(conversation.id, !currentlyBlocked);

    await Swal.fire({
      title: "Success!",
      text: `User ${action}ed successfully.`,
      icon: "success",
      timer: 1800,
      showConfirmButton: false,
    });

    await loadConversations();
  } catch (error) {
    Swal.fire({
      title: "Error",
      text: error.response?.data?.message || `Unable to ${action} user.`,
      icon: "error",
    });
  }
};
  // ======================================================
  // AUTH AND INITIAL LOAD
  // ======================================================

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

  // ======================================================
  // MESSAGE AUTO SCROLL
  // ======================================================

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages]);

  // ======================================================
  // SPEECH RECOGNITION CLEANUP
  // ======================================================

  useEffect(() => {
    return () => recognitionRef.current?.stop();
  }, []);

  // ======================================================
  // SPEECH RECOGNITION
  // ======================================================

  const startSpeechRecognition = () => {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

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

      recognition.onstart = () => {
        setIsListening(true);
      };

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
        console.error(
          "Speech recognition error:",
          event.error
        );

        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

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

  // ======================================================
  // EMOJI OUTSIDE CLICK
  // ======================================================

  useEffect(() => {
    if (!showEmojiPicker) return;

    const handleOutsideClick = (event) => {
      if (!emojiPickerRef.current?.contains(event.target)) {
        setShowEmojiPicker(false);
      }
    };

    document.addEventListener(
      "pointerdown",
      handleOutsideClick
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        handleOutsideClick
      );
    };
  }, [showEmojiPicker]);

  // ======================================================
  // FILE SELECTION
  // ======================================================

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

  // ======================================================
  // EMOJI HANDLER
  // ======================================================

  const handleEmojiClick = (emojiData) => {
    const emoji = emojiData.emoji;

    setMessage((previous) =>
      previous.length + emoji.length <= 2000
        ? previous + emoji
        : previous
    );

    setShowEmojiPicker(false);
    messageInputRef.current?.focus();
  };

  // ======================================================
  // SEND MESSAGE
  // ======================================================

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

    if (
      selectedConversation.blockedByMe ||
      selectedConversation.blockedByOther
    ) {
      setError(
        "Messaging is unavailable because this conversation is blocked."
      );
      return;
    }

    try {
      setSending(true);
      setError("");

      const conversationId = selectedConversation.id;

      const response = selectedFile
        ? await sendAttachment(
            conversationId,
            selectedFile,
            text
          )
        : await sendMessage(conversationId, text);

      if (response) {
        setMessages((previous) => [
          ...previous,
          response,
        ]);

        setLastMessages((previous) => ({
          ...previous,
          [conversationId]: response,
        }));
      }

      setMessage("");
      setShowEmojiPicker(false);
      removeSelectedFile();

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

  if (!userId) return null;

  // ======================================================
  // MAIN UI
  // ======================================================

  return (
    <div className="owner-chat-page">
      {/* PAGE HEADER */}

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

      {/* CHAT LAYOUT */}

      <main
        ref={layoutRef}
        className={`owner-chat-main ${
          selectedConversation
            ? "has-selected-conversation"
            : ""
        }`}
      >
        {/* CONVERSATION SIDEBAR */}

        <aside
          className="owner-chat-sidebar"
          style={{
            "--owner-chat-sidebar-width": `${sidebarWidth}px`,
          }}
        >
          <div className="owner-chat-sidebar-heading">
            <h3>Conversations</h3>
          </div>

          {/* SEARCH */}

          <div className="owner-chat-search-box">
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

          {/* CONVERSATION LIST */}

          <div className="owner-chat-conversation-list">
            {loading ? (
              <p className="owner-chat-info">
                Loading conversations...
              </p>
            ) : conversations.length === 0 ? (
              <div className="owner-chat-empty">
                <span>💬</span>
                <h3>No conversations yet</h3>
                <p>
                  Farmer messages will appear here when they
                  contact you about your equipment.
                </p>
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="owner-chat-empty">
                <p>
                  No conversations match “{conversationSearch}”.
                </p>
              </div>
            ) : (
              filteredConversations.map((conversation) => {
                const participantName =
                  getParticipantName(conversation);

                const participantImage =
                  getParticipantImage(conversation);

                const unreadCount =
                  getUnreadCount(conversation);

                const isSelected =
                  Number(selectedConversation?.id) ===
                  Number(conversation.id);

                return (
                  <div
                    key={conversation.id}
                    className={`owner-conversation-item ${
                      isSelected ? "selected" : ""
                    } ${
                      unreadCount > 0 ? "unread" : ""
                    }`}
                    onClick={() =>
                      openConversation(conversation)
                    }
                    onContextMenu={(event) =>
                      openConversationContextMenu(
                        event,
                        conversation
                      )
                    }
                    onKeyDown={(event) => {
                      if (
                        event.target === event.currentTarget &&
                        (event.key === "Enter" ||
                          event.key === " ")
                      ) {
                        event.preventDefault();
                        openConversation(conversation);
                      }
                    }}
                    role="button"
                    tabIndex={0}
                    aria-label={`Open conversation with ${participantName}`}
                  >
                    <button
                      type="button"
                      className="owner-chat-list-profile-button"
                      onClick={(event) => {
                        event.stopPropagation();
                        openParticipantProfile(conversation);
                      }}
                      title="View farmer profile"
                      aria-label={`View ${participantName}'s profile`}
                    >
                      <ProfileAvatar
                        name={participantName}
                        image={participantImage}
                      />
                    </button>

                    <div className="owner-conversation-details">
                      <div className="owner-conversation-top">
                        <strong className="owner-conversation-name">
                          {participantName}
                        </strong>

                        <small className="owner-conversation-time">
                          {getConversationTime(conversation)}
                        </small>
                      </div>

                      <div className="owner-conversation-bottom">
                        <span
                          className="owner-conversation-last-message"
                          title={getLastMessagePreview(conversation)}
                        >
                          {getLastMessagePreview(conversation)}
                        </span>

                        <div className="owner-conversation-indicators">
                          {conversation.pinned && (
                            <span
                              title="Pinned conversation"
                              aria-label="Pinned"
                            >
                              📌
                            </span>
                          )}

                          {conversation.muted && (
                            <span
                              title="Muted conversation"
                              aria-label="Muted"
                            >
                              🔕
                            </span>
                          )}

                          {unreadCount > 0 && (
                            <span
                              className="owner-conversation-unread-count"
                              aria-label={`${unreadCount} unread messages`}
                            >
                              {unreadCount > 99
                                ? "99+"
                                : unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* RESIZABLE DIVIDER */}

        <div
          className="owner-chat-resizer"
          onPointerDown={startResizing}
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize conversation list"
          aria-valuemin={240}
          aria-valuemax={600}
          aria-valuenow={Math.round(sidebarWidth)}
          tabIndex={0}
          title="Drag to resize conversation list"
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft") {
              setSidebarWidth((width) =>
                Math.max(240, width - 20)
              );
            }

            if (event.key === "ArrowRight") {
              setSidebarWidth((width) =>
                Math.min(600, width + 20)
              );
            }
          }}
        />

        {/* CHAT WINDOW */}

        <section className="owner-chat-window">
          {selectedConversation ? (
            <>
              {/* CHAT HEADER */}

              <div className="owner-chat-conversation-header">
                <button
                  type="button"
                  className="owner-chat-mobile-back"
                  onClick={backToConversations}
                  aria-label="Back to conversations"
                >
                  ←
                </button>

                <button
                  type="button"
                  className="owner-chat-header-profile-button"
                  onClick={() =>
                    openParticipantProfile(
                      selectedConversation
                    )
                  }
                  title="View farmer profile"
                  aria-label={`View ${getParticipantName(
                    selectedConversation
                  )}'s profile`}
                >
                  <ProfileAvatar
                    name={getParticipantName(
                      selectedConversation
                    )}
                    image={getParticipantImage(
                      selectedConversation
                    )}
                  />
                </button>

                <div className="owner-chat-participant-info">
                  <strong>
                    {getParticipantName(selectedConversation)}
                  </strong>
                  <small>Farmer</small>
                </div>

                {/* HEADER TOOLS */}

                <div className="owner-chat-header-tools">
                  <input
                    type="search"
                    className="owner-chat-message-search"
                    value={messageSearch}
                    onChange={(event) =>
                      setMessageSearch(event.target.value)
                    }
                    placeholder="Search messages..."
                    aria-label="Search messages in this conversation"
                  />

                  <button
                    type="button"
                    className="owner-chat-call-button audio-call"
                    onClick={() => call.startCall("audio")}
                    disabled={
                      !call.connected ||
                      call.callState !== "idle" ||
                      selectedConversation.blockedByMe ||
                      selectedConversation.blockedByOther
                    }
                    title="Audio Call"
                  >
                    📞 <span>Audio</span>
                  </button>

                  <button
                    type="button"
                    className="owner-chat-call-button video-call"
                    onClick={() => call.startCall("video")}
                    disabled={
                      !call.connected ||
                      call.callState !== "idle" ||
                      selectedConversation.blockedByMe ||
                      selectedConversation.blockedByOther
                    }
                    title="Video Call"
                  >
                    🎥 <span>Video</span>
                  </button>
                </div>

                {/* MESSAGE SELECTION TOOLBAR */}

                <div className="owner-chat-selection-toolbar">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectionMode((previous) => !previous);
                      setSelectedMessageIds([]);
                    }}
                  >
                    {selectionMode
                      ? "Cancel selection"
                      : "Select messages"}
                  </button>

                  {selectionMode && (
                    <>
                      <label>
                        <input
                          type="checkbox"
                          checked={isAllMessagesSelected}
                          onChange={(event) => {
                            setSelectedMessageIds(
                              event.target.checked
                                ? messages.map((item) => item.id)
                                : []
                            );
                          }}
                        />
                        Select all
                      </label>

                      <span>
                        {selectedMessageIds.length} selected
                      </span>

                      <button
                        type="button"
                        disabled={
                          selectedMessageIds.length === 0 ||
                          deletingMessages
                        }
                        onClick={handleDeleteSelectedMessages}
                      >
                        {deletingMessages
                          ? "Deleting..."
                          : "Delete selected"}
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* MESSAGES */}

              <div className="owner-chat-messages">
                {messagesLoading ? (
                  <p className="owner-chat-info">
                    Loading messages...
                  </p>
                ) : messages.length === 0 ? (
                  <div className="owner-chat-empty">
                    <p>Start your conversation.</p>
                  </div>
                ) : filteredMessages.length === 0 ? (
                  <div className="owner-chat-empty">
                    <p>
                      No messages match “{messageSearch}”.
                    </p>
                  </div>
                ) : (
                  filteredMessages.map((item) => {
                    const isMine =
                      Number(item.senderId) === Number(userId);

                    return (
                      <div
                        key={item.id}
                        className={`owner-message-row ${
                          isMine ? "mine" : "theirs"
                        } ${
                          selectedMessageIds.includes(item.id)
                            ? "message-selected"
                            : ""
                        }`}
                      >
                        {selectionMode && (
                          <input
                            type="checkbox"
                            className="chat-message-checkbox"
                            checked={selectedMessageIds.includes(
                              item.id
                            )}
                            onChange={() =>
                              toggleMessageSelection(item.id)
                            }
                            aria-label={`Select message ${item.id}`}
                          />
                        )}

                        <div className="owner-message-bubble">
                          {item.message && (
                            <p>{item.message}</p>
                          )}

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

              {/* MESSAGE COMPOSER */}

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
                      onChange={(event) =>
                        setMessage(event.target.value)
                      }
                      placeholder="Type your message..."
                      maxLength={2000}
                      disabled={
                        sending ||
                        selectedConversation.blockedByMe ||
                        selectedConversation.blockedByOther
                      }
                      aria-label="Message"
                    />

                    <button
                      type="button"
                      className="owner-chat-emoji-button"
                      onClick={() =>
                        setShowEmojiPicker((previous) => !previous)
                      }
                      disabled={
                        sending ||
                        selectedConversation.blockedByMe ||
                        selectedConversation.blockedByOther
                      }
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
                    onChange={(event) =>
                      setSpeechLanguage(event.target.value)
                    }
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
                    disabled={
                      sending ||
                      selectedConversation.blockedByMe ||
                      selectedConversation.blockedByOther
                    }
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
                    className="owner-chat-send-button"
                    disabled={
                      (!message.trim() && !selectedFile) ||
                      sending ||
                      selectedConversation.blockedByMe ||
                      selectedConversation.blockedByOther
                    }
                    title="Send message"
                    aria-label="Send message"
                  >
                    <span>{sending ? "..." : "➤"}</span>
                  </button>
                </div>

                {(selectedConversation.blockedByMe ||
                  selectedConversation.blockedByOther) && (
                  <p className="owner-chat-info">
                    {selectedConversation.blockedByMe
                      ? "You have blocked this farmer. Unblock them to continue messaging."
                      : "This farmer has blocked you. Messaging is unavailable."}
                  </p>
                )}
              </form>
            </>
          ) : (
            <div className="owner-chat-placeholder">
              <span>💬</span>
              <h3>Select a conversation</h3>
              <p>
                Choose a farmer to view and reply to messages.
              </p>
            </div>
          )}
        </section>
      </main>

      {/* ERROR */}

      {error && (
        <div className="owner-chat-error">
          {error}
        </div>
      )}

      {/* CALL PANEL */}

      {selectedConversation && (
        <CallPanel call={call} />
      )}

      {/* CONVERSATION CONTEXT MENU */}

      {contextMenu && (
        <ConversationContextMenu
          conversation={contextMenu.conversation}
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={closeConversationContextMenu}
          onViewProfile={() => {
            const conversation = contextMenu.conversation;

            setContextMenu(null);

            openParticipantProfile(conversation);
          }}
          onClear={() =>
            handleClearConversation(contextMenu.conversation)
          }
          onDelete={() =>
            handleDeleteConversation(contextMenu.conversation)
          }
          onBlock={() =>
            handleToggleBlock(contextMenu.conversation)
          }
          onPin={() =>
            handleTogglePin(contextMenu.conversation)
          }
          onMute={() =>
            handleToggleMute(contextMenu.conversation)
          }
        />
      )}

      {/* SHARED FARMER PROFILE MODAL */}

      <ParticipantProfileModal
        open={profileOpen}
        loading={profileLoading}
        error={profileError}
        profile={participantProfile}
        onClose={closeParticipantProfile}
        onRetry={retryParticipantProfile}
        title="Farmer Profile"
        roleLabel="FARMER"
      />
    </div>
  );
};

export default OwnerChat;