import React, { useEffect } from "react";
import "./ConversationContextMenu.css";

const ConversationContextMenu = ({
  conversation,
  x,
  y,
  onClose,
  onViewProfile,
  onClear,
  onDelete,
  onBlock,
  onPin,
  onMute,
}) => {
  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (!event.target.closest(".conversation-context-menu")) {
        onClose();
      }
    };

    const closeOnEscape = (event) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);

    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [onClose]);

  if (!conversation) return null;

  const left = Math.max(8, Math.min(x, window.innerWidth - 224));

  const top = Math.max(8, Math.min(y, window.innerHeight - 330));

  return (
    <div
      className="conversation-context-menu"
      style={{
        position: "fixed",
        left,
        top,
        zIndex: 99999,
      }}
      role="menu"
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <button role="menuitem" onClick={onViewProfile}>
        <span>👤</span> View profile
      </button>

      <button role="menuitem" onClick={onClear}>
        <span>🧹</span> Clear chat
      </button>

      <button role="menuitem" onClick={onDelete}>
        <span>🗑️</span> Delete conversation
      </button>

      <div className="conversation-context-divider" />

      <button role="menuitem" onClick={onPin}>
        <span>📌</span>
        {conversation.pinned ? "Unpin conversation" : "Pin conversation"}
      </button>

      <button role="menuitem" onClick={onMute}>
        <span>🔕</span>
        {conversation.muted ? "Unmute notifications" : "Mute notifications"}
      </button>

      <div className="conversation-context-divider" />

      <button
        role="menuitem"
        className="conversation-context-danger"
        onClick={onBlock}
      >
        <span>🚫</span>
        {conversation.blockedByMe ? "Unblock user" : "Block user"}
      </button>
    </div>
  );
};

export default ConversationContextMenu;
