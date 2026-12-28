
import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import useWebRTCCall from "../../hooks/useWebRTCCall";
import CallPanel from "../../components/chat/CallPanel.jsx";
import EmojiPicker from "emoji-picker-react";
import ParticipantProfileModal from "../../components/chat/ParticipantProfileModal";
import ConversationContextMenu from "../../components/chat/ConversationContextMenu";

import {
  getOwnerProfile,
  getConversations,
  getMessages,
  sendMessage,
  sendAttachment,
  deleteMessages,
  clearConversation,
  deleteConversation,
  setConversationBlocked,
  setConversationPinned,
  setConversationMuted,
} from "../../services/ChatService";

import Swal from "sweetalert2";

import "./Chat.css";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api";

const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");

const getMediaUrl = (image) => {
  if (!image || typeof image !== "string") return "";

  const value = image.trim();
  if (!value) return "";

  if (/^(https?:|data:|blob:)/i.test(value)) {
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

  // =========================================
  // CURRENT USER
  // =========================================

  let user = {};

  try {
    user = JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    user = {};
  }

  const userId = user.id;

  // =========================================
  // CHAT STATE
  // =========================================

  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [lastMessages, setLastMessages] = useState({});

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

  // =========================================
  // MESSAGE SELECTION
  // =========================================

  const [selectedMessageIds, setSelectedMessageIds] = useState([]);
  const [deletingMessages, setDeletingMessages] = useState(false);

  // =========================================
  // CONTEXT MENU
  // =========================================

  const [contextMenu, setContextMenu] = useState(null);

  // =========================================
  // RESPONSIVE SIDEBAR
  // =========================================

  const [sidebarWidth, setSidebarWidth] = useState(320);

  const isResizingRef = useRef(false);
  const chatMainRef = useRef(null);

  // =========================================
  // PROFILE STATE
  // =========================================

  const [profileOpen, setProfileOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [participantProfile, setParticipantProfile] = useState(null);
  const [profileConversation, setProfileConversation] = useState(null);

  // =========================================
  // REFS
  // =========================================

  const profileRequestRef = useRef(0);
  const fileInputRef = useRef(null);
  const messageInputRef = useRef(null);
  const emojiPickerRef = useRef(null);
  const recognitionRef = useRef(null);

  const chatMessagesRef = useRef(null);

  const openedInitialConversationRef = useRef(null);
  const didLoadConversationsRef = useRef(false);
  const selectedConversationIdRef = useRef(null);

  // =========================================
  // WEBRTC
  // =========================================

  const call = useWebRTCCall({
    conversationId: selectedConversation?.id,
  });

  // =========================================
  // PARTICIPANT DETAILS
  // =========================================

  const getParticipantName = (conversation) => {
    if (!conversation) return "Equipment Owner";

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

  const getParticipantImage = (conversation) => {
    if (!conversation) return "";

    const isFarmer =
      Number(conversation.farmerId) === Number(userId);

    if (isFarmer) {
      return (
        conversation.ownerProfileImage ||
        conversation.owner?.profileImage ||
        conversation.ownerImage ||
        ""
      );
    }

    return (
      conversation.farmerProfileImage ||
      conversation.farmer?.profileImage ||
      conversation.farmerImage ||
      ""
    );
  };

  // =========================================
  // OPEN OWNER PROFILE
  // =========================================

  const openParticipantProfile = async (conversation) => {
    if (!conversation) return;

    const participantId = conversation.ownerId;
    const requestId = ++profileRequestRef.current;

    setProfileConversation(conversation);
    setProfileOpen(true);
    setProfileLoading(false);
    setProfileError("");
    setParticipantProfile(null);

    if (!participantId) {
      setProfileError("Owner information is unavailable.");
      return;
    }

    setProfileLoading(true);

    try {
      const profile = await getOwnerProfile(participantId);

      if (requestId !== profileRequestRef.current) return;

      if (!profile) {
        throw new Error("Owner profile was not returned.");
      }

      setParticipantProfile(profile);
    } catch (err) {
      if (requestId !== profileRequestRef.current) return;

      console.error("Owner profile error:", err);

      setProfileError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load owner profile."
      );
    } finally {
      if (requestId === profileRequestRef.current) {
        setProfileLoading(false);
      }
    }
  };

  // =========================================
  // CLOSE OWNER PROFILE
  // =========================================

  const closeProfile = () => {
    profileRequestRef.current += 1;
    setProfileOpen(false);
    setProfileLoading(false);
    setProfileError("");
    setParticipantProfile(null);
    setProfileConversation(null);
  };

  // =========================================
  // CONVERSATION CONTEXT MENU
  // =========================================

  const openConversationContextMenu = (event, conversation) => {
    event.preventDefault();
    event.stopPropagation();

    setContextMenu({
      conversation,
      x: event.clientX,
      y: event.clientY,
    });
  };

  const closeConversationContextMenu = () => {
    setContextMenu(null);
  };

  // =========================================
  // MESSAGE SELECTION
  // =========================================

 
const toggleMessageSelection = (messageId) => {
  const normalizedId = String(messageId);

  setSelectedMessageIds((previous) =>
    previous.some((id) => String(id) === normalizedId)
      ? previous.filter((id) => String(id) !== normalizedId)
      : [...previous, messageId]
  );
};


  const clearMessageSelection = () => {
    setSelectedMessageIds([]);
  };

  const selectAllMessages = () => {
    setSelectedMessageIds((previous) => {
      const visibleIds = filteredMessages.map((item) => item.id);
      const allSelected =
        visibleIds.length > 0 &&
        visibleIds.every((id) => previous.includes(id));

      if (allSelected) {
        return previous.filter((id) => !visibleIds.includes(id));
      }

      return [
        ...new Set([...previous, ...visibleIds]),
      ];
    });
  };

  // =========================================
  // DELETE SELECTED MESSAGES
  // =========================================

  const handleDeleteSelectedMessages = async (deleteForEveryone) => {
    if (
      !selectedConversation ||
      selectedMessageIds.length === 0 ||
      deletingMessages
    ) {
      return;
    }

    const conversationId = selectedConversation.id;

    const selectedMessages = messages.filter((item) =>
      selectedMessageIds.includes(item.id)
    );

    if (!selectedMessages.length) {
      clearMessageSelection();
      return;
    }

    if (
      deleteForEveryone &&
      selectedMessages.some(
        (item) => Number(item.senderId) !== Number(userId)
      )
    ) {
      window.alert(
        "You can delete only your own messages for everyone. Select only messages sent by you."
      );
      return;
    }

    const actionText = deleteForEveryone
      ? "delete these messages for everyone"
      : "delete these messages only for you";

    const confirmed = window.confirm(
      `Are you sure you want to ${actionText}? This action cannot be undone.`
    );

    if (!confirmed) return;

    try {
      setDeletingMessages(true);
      setError("");

      const messageIds = selectedMessages.map((item) => item.id);

      await deleteMessages(
        conversationId,
        messageIds,
        deleteForEveryone
      );

      // Update the visible message list.
      setMessages((previous) =>
        previous.filter((item) => !messageIds.includes(item.id))
      );

      clearMessageSelection();

      // Calculate preview from messages remaining in this conversation.
      const remainingMessages = messages.filter(
        (item) => !messageIds.includes(item.id)
      );

      setLastMessages((previous) => ({
        ...previous,
        [conversationId]: findLatestMessage(remainingMessages),
      }));

      // Refresh conversation list and latest previews.
      await loadConversations();
    } catch (err) {
      console.error("Delete selected messages error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to delete selected messages."
      );
    } finally {
      setDeletingMessages(false);
    }
  };

  // =========================================
  // CLEAR CONVERSATION
  // =========================================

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
  // =========================================
  // DELETE CONVERSATION
  // =========================================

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
  // =========================================
  // PIN / UNPIN CONVERSATION
  // =========================================

  const handleTogglePin = async (conversation) => {
    if (!conversation) return;

    const nextPinned = !Boolean(conversation.pinned);

    try {
      await setConversationPinned(conversation.id, nextPinned);

      setConversations((previous) =>
        previous.map((item) =>
          Number(item.id) === Number(conversation.id)
            ? { ...item, pinned: nextPinned }
            : item
        )
      );

      setSelectedConversation((previous) =>
        previous && Number(previous.id) === Number(conversation.id)
          ? { ...previous, pinned: nextPinned }
          : previous
      );

      setContextMenu(null);
    } catch (err) {
      console.error("Pin conversation error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to update pin status."
      );
    }
  };

  // =========================================
  // MUTE / UNMUTE CONVERSATION
  // =========================================

  const handleToggleMute = async (conversation) => {
    if (!conversation) return;

    const nextMuted = !Boolean(conversation.muted);

    try {
      await setConversationMuted(conversation.id, nextMuted);

      setConversations((previous) =>
        previous.map((item) =>
          Number(item.id) === Number(conversation.id)
            ? { ...item, muted: nextMuted }
            : item
        )
      );

      setSelectedConversation((previous) =>
        previous && Number(previous.id) === Number(conversation.id)
          ? { ...previous, muted: nextMuted }
          : previous
      );

      setContextMenu(null);
    } catch (err) {
      console.error("Mute conversation error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to update mute status."
      );
    }
  };

  // =========================================
  // BLOCK / UNBLOCK USER
  // =========================================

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

  // =========================================
  // SIDEBAR RESIZING
  // =========================================

  const startResizing = (event) => {
    if (window.matchMedia("(max-width: 768px)").matches) return;

    event.preventDefault();
    isResizingRef.current = true;

    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  };

  useEffect(() => {
    const handlePointerMove = (event) => {
      if (!isResizingRef.current || !chatMainRef.current) return;

      const bounds = chatMainRef.current.getBoundingClientRect();
      const availableWidth = bounds.width - 320;
      const maxWidth = Math.min(600, availableWidth);
      const nextWidth = event.clientX - bounds.left;

      setSidebarWidth(
        Math.max(240, Math.min(maxWidth, nextWidth))
      );
    };

    const stopResizing = () => {
      isResizingRef.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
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

  // =========================================
  // TIME AND MESSAGE HELPERS
  // =========================================

  const formatTime = (date) => {
    if (!date) return "";

    const parsedDate = new Date(date);
    if (Number.isNaN(parsedDate.getTime())) return "";

    return parsedDate.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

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

  // =========================================
  // SEARCH
  // =========================================

  const filteredConversations = conversations
    .filter((conversation) =>
      getParticipantName(conversation)
        .toLowerCase()
        .includes(conversationSearch.trim().toLowerCase())
    )
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));

  const filteredMessages = messages.filter((item) =>
    (item.message || "")
      .toLowerCase()
      .includes(messageSearch.trim().toLowerCase())
  );

  const selectedVisibleMessageCount = filteredMessages.filter((item) =>
    selectedMessageIds.includes(item.id)
  ).length;

  const allVisibleMessagesSelected =
    filteredMessages.length > 0 &&
    selectedVisibleMessageCount === filteredMessages.length;

  const canDeleteForEveryone =
    selectedMessageIds.length > 0 &&
    messages
      .filter((item) => selectedMessageIds.includes(item.id))
      .every((item) => Number(item.senderId) === Number(userId));

  // =========================================
  // FIND LATEST MESSAGE
  // =========================================

  const findLatestMessage = (messageList) => {
    if (!Array.isArray(messageList) || messageList.length === 0) {
      return null;
    }

    return messageList.reduce((latest, current) => {
      if (!latest) return current;

      const latestTime = new Date(latest.createdAt).getTime();
      const currentTime = new Date(current.createdAt).getTime();

      return currentTime > latestTime ? current : latest;
    }, null);
  };

  // =========================================
  // LOAD CONVERSATIONS
  // =========================================

  const loadConversations = async () => {
    try {
      const data = await getConversations();
      const conversationList = Array.isArray(data) ? data : [];

      setConversations(conversationList);

      const previews = await Promise.all(
        conversationList.map(async (conversation) => {
          try {
            const response = await getMessages(conversation.id);
            const messageList = Array.isArray(response) ? response : [];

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

  // =========================================
  // LOAD MESSAGES
  // =========================================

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

  // =========================================
  // OPEN CONVERSATION
  // =========================================

  const openConversation = (conversation) => {
    closeConversationContextMenu();
    clearMessageSelection();

    selectedConversationIdRef.current = conversation.id;

    if (chatMessagesRef.current) {
      chatMessagesRef.current.scrollTop = 0;
    }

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

  // =========================================
  // BACK TO CONVERSATION LIST
  // =========================================

  const backToConversations = () => {
    selectedConversationIdRef.current = null;

    setSelectedConversation(null);
    setMessages([]);
    setMessageSearch("");
    setShowEmojiPicker(false);
    setSelectedFile(null);
    setError("");
    setContextMenu(null);
    clearMessageSelection();

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // =========================================
  // AUTHENTICATION AND INITIAL LOAD
  // =========================================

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

  // =========================================
  // OPEN CONVERSATION FROM URL
  // =========================================

  useEffect(() => {
    if (!initialConversationId || conversations.length === 0) {
      return;
    }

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

  // =========================================
  // AUTO SCROLL
  // =========================================

  useEffect(() => {
    const container = chatMessagesRef.current;

    if (!container) return;

    container.scrollTop = container.scrollHeight;
  }, [messages, messagesLoading]);

  // =========================================
  // SPEECH RECOGNITION CLEANUP
  // =========================================

  useEffect(() => {
    return () => recognitionRef.current?.stop();
  }, []);

  // =========================================
  // SPEECH RECOGNITION
  // =========================================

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

  const stopSpeechRecognition = () => {
    recognitionRef.current?.stop();
    setIsListening(false);
  };

  // =========================================
  // CLOSE EMOJI PICKER ON OUTSIDE CLICK
  // =========================================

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

  // =========================================
  // FILE SELECTION
  // =========================================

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

  // =========================================
  // EMOJI HANDLER
  // =========================================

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

  // =========================================
  // SEND MESSAGE
  // =========================================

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

    if (selectedConversation.blocked) {
      setError("You cannot send messages while this user is blocked.");
      return;
    }

    try {
      setSending(true);
      setError("");

      const conversationId = selectedConversation.id;

      const response = selectedFile
        ? await sendAttachment(conversationId, selectedFile, text)
        : await sendMessage(conversationId, text);

      if (response) {
        setMessages((previous) => [...previous, response]);

        setLastMessages((previous) => ({
          ...previous,
          [conversationId]: response,
        }));
      }

      setMessage("");
      setShowEmojiPicker(false);
      removeSelectedFile();

      await loadConversations();

      setSelectedConversation((previous) =>
        previous && Number(previous.id) === Number(conversationId)
          ? { ...previous }
          : previous
      );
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

  // =========================================
  // AUTH CHECK
  // =========================================

  if (!userId) return null;

  // =========================================
  // RENDER
  // =========================================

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

      <main
        ref={chatMainRef}
        className={`chat-main ${
          selectedConversation ? "has-selected-conversation" : ""
        }`}
        style={{
          "--chat-sidebar-width": `${sidebarWidth}px`,
        }}
      >
        {/* SIDEBAR */}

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

          <div className="chat-conversation-list">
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
                    className={`conversation-item ${
                      isSelected ? "selected" : ""
                    } ${unreadCount > 0 ? "unread" : ""}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => openConversation(conversation)}
                    onContextMenu={(event) =>
                      openConversationContextMenu(event, conversation)
                    }
                    onKeyDown={(event) => {
                      if (
                        event.target === event.currentTarget &&
                        (event.key === "Enter" || event.key === " ")
                      ) {
                        event.preventDefault();
                        openConversation(conversation);
                      }
                    }}
                    aria-label={`Open conversation with ${participantName}`}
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
                      <div className="conversation-top">
                        <strong className="conversation-name">
                          {participantName}
                        </strong>

                        <small className="conversation-time">
                          {getConversationTime(conversation)}
                        </small>

                        <button
                          type="button"
                          className="conversation-menu-trigger"
                          title="Conversation options"
                          aria-label={`Options for ${participantName}`}
                          onClick={(event) =>
                            openConversationContextMenu(
                              event,
                              conversation
                            )
                          }
                        >
                          ⋮
                        </button>
                      </div>

                      <div className="conversation-bottom">
                        <span
                          className="conversation-last-message"
                          title={getLastMessagePreview(conversation)}
                        >
                          {getLastMessagePreview(conversation)}
                        </span>

                        <span className="conversation-status-icons">
                          {conversation.pinned && <span title="Pinned">📌</span>}
                          {conversation.muted && <span title="Muted">🔕</span>}
                          {conversation.blocked && <span title="Blocked">🚫</span>}
                        </span>

                        {unreadCount > 0 && (
                          <span
                            className="conversation-unread-count"
                            aria-label={`${unreadCount} unread messages`}
                          >
                            {unreadCount > 99 ? "99+" : unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* SIDEBAR RESIZER */}

        <div
          className="chat-resizer"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize conversation list"
          aria-valuenow={sidebarWidth}
          tabIndex={0}
          onPointerDown={startResizing}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft") {
              setSidebarWidth((width) => Math.max(240, width - 20));
            }

            if (event.key === "ArrowRight") {
              setSidebarWidth((width) => Math.min(600, width + 20));
            }
          }}
        />

        {/* CHAT WINDOW */}

        <section className="chat-window">
          {selectedConversation ? (
            <>
              <div className="chat-conversation-header">
                <button
                  type="button"
                  className="chat-back-button"
                  onClick={backToConversations}
                  aria-label="Back to conversations"
                >
                  <span aria-hidden="true">&lt;</span>
                </button>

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
                  <small>
                    {selectedConversation.blocked
                      ? "Blocked"
                      : "Equipment Owner"}
                  </small>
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
                      !call.connected ||
                      call.callState !== "idle" ||
                      selectedConversation.blocked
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
                      !call.connected ||
                      call.callState !== "idle" ||
                      selectedConversation.blocked
                    }
                    title="Video Call"
                  >
                    🎥 <span>Video</span>
                  </button>
                </div>
              </div>

              {/* MESSAGE SELECTION TOOLBAR */}

              {selectedMessageIds.length > 0 && (
                <div className="chat-selection-toolbar">
                  <span>
                    {selectedMessageIds.length} selected
                  </span>

                  <button
                    type="button"
                    onClick={selectAllMessages}
                    disabled={deletingMessages}
                  >
                    {allVisibleMessagesSelected
                      ? "Deselect visible"
                      : "Select all"}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleDeleteSelectedMessages(false)
                    }
                    disabled={deletingMessages}
                  >
                    {deletingMessages ? "Deleting..." : "Delete for me"}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleDeleteSelectedMessages(true)
                    }
                    disabled={
                      deletingMessages || !canDeleteForEveryone
                    }
                    title={
                      !canDeleteForEveryone
                        ? "Select only your own messages"
                        : "Delete selected messages for everyone"
                    }
                  >
                    Delete for everyone
                  </button>

                  <button
                    type="button"
                    onClick={clearMessageSelection}
                    disabled={deletingMessages}
                  >
                    Cancel
                  </button>
                </div>
              )}

              {/* MESSAGE LIST */}

              <div
                className="chat-messages"
                ref={chatMessagesRef}
              >
                {messagesLoading ? (
                  <p className="chat-info">Loading messages...</p>
                ) : messages.length === 0 ? (
                  <div className="chat-empty">
                    <p>Start your conversation.</p>
                  </div>
                ) : filteredMessages.length === 0 ? (
                  <div className="chat-empty">
                    <p>
                      No messages match “{messageSearch}”.
                    </p>
                  </div>
                ) : (
                  filteredMessages.map((item) => {
                    const isMine =
                      Number(item.senderId) === Number(userId);

                    const isSelected =
                      selectedMessageIds.includes(item.id);

                    return (
                      <div
                        key={item.id}
                        className={`message-row ${
                          isMine ? "mine" : "theirs"
                        } ${isSelected ? "message-selected" : ""}`}
                        onContextMenu={(event) => {
                          event.preventDefault();
                          toggleMessageSelection(item.id);
                        }}
                      >
                        <label
                          className="message-select-checkbox"
                          title="Select message"
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() =>
                              toggleMessageSelection(item.id)
                            }
                            aria-label="Select message"
                          />
                        </label>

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
              </div>

              {/* MESSAGE COMPOSER */}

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

                {selectedConversation.blocked && (
                  <div className="chat-blocked-notice" role="status">
                    This conversation is blocked. Unblock the user to send
                    messages.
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
                      placeholder={
                        selectedConversation.blocked
                          ? "Unblock user to send a message"
                          : "Type your message..."
                      }
                      maxLength={2000}
                      disabled={sending || selectedConversation.blocked}
                      aria-label="Message"
                    />

                    <button
                      type="button"
                      className="chat-emoji-button"
                      onClick={() =>
                        setShowEmojiPicker((previous) => !previous)
                      }
                      disabled={sending || selectedConversation.blocked}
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
                    disabled={
                      sending ||
                      isListening ||
                      selectedConversation.blocked
                    }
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
                    disabled={sending || selectedConversation.blocked}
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
                    disabled={sending || selectedConversation.blocked}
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
                      (!message.trim() && !selectedFile) ||
                      sending ||
                      selectedConversation.blocked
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
              <p>
                Choose an equipment owner to view messages.
              </p>
            </div>
          )}
        </section>
      </main>

      {/* ERROR MESSAGE */}

      {error && (
        <div className="chat-error" role="alert">
          {error}
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            ✕
          </button>
        </div>
      )}

      {/* CONTEXT MENU */}

      {contextMenu && (
        <ConversationContextMenu
          conversation={contextMenu.conversation}
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={closeConversationContextMenu}
          onViewProfile={() => {
            const conversation = contextMenu.conversation;
            closeConversationContextMenu();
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

      {/* WEBRTC CALL PANEL */}

      {selectedConversation && <CallPanel call={call} />}

      {/* PARTICIPANT PROFILE MODAL */}

      <ParticipantProfileModal
        open={profileOpen}
        loading={profileLoading}
        error={profileError}
        profile={participantProfile}
        onClose={closeProfile}
        onRetry={() => {
          if (profileConversation) {
            openParticipantProfile(profileConversation);
          }
        }}
        title="Owner Profile"
        roleLabel="OWNER"
      />
    </div>
  );
};

export default Chat;
