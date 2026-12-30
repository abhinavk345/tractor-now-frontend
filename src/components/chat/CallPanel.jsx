
import React, { useEffect, useRef, useState } from "react";
import "./CallPanel.css";
import GroupCallInvite from "./GroupCallInvite";

// ============================================
// Custom ringtone
// ============================================

const useCallRingtone = (enabled) => {
  const audioRef = useRef(null);

  useEffect(() => {
    if (!enabled) return undefined;

    const ringtone = new Audio("/IphoneRingtone.mp3");

    ringtone.loop = true;
    ringtone.volume = 0.8;
    ringtone.preload = "auto";

    audioRef.current = ringtone;

    ringtone.play().catch((error) => {
      console.warn("[CALL] Ringtone playback blocked:", error);
    });

    return () => {
      ringtone.pause();
      ringtone.currentTime = 0;
      ringtone.src = "";
      audioRef.current = null;
    };
  }, [enabled]);
};

// ============================================
// Video stream attachment
// ============================================

const useVideoStream = (videoRef, stream, muted = false) => {
  useEffect(() => {
    const video = videoRef?.current;
    if (!video) return undefined;

    video.srcObject = stream || null;
    video.muted = muted;

    if (stream) {
      video.play().catch((error) => {
        console.warn("[CALL] Video playback failed:", error);
      });
    }

    return () => {
      if (video.srcObject === stream) {
        video.srcObject = null;
      }
    };
  }, [videoRef, stream, muted]);
};

// ============================================
// Audio stream attachment
// ============================================

const useAudioStream = (audioRef, stream, enabled) => {
  useEffect(() => {
    const audio = audioRef.current;

    if (!audio) return undefined;

    if (!enabled || !stream) {
      audio.pause();
      audio.srcObject = null;
      return undefined;
    }

    console.log("[CALL AUDIO] Attaching remote audio stream", {
      streamId: stream.id,
      active: stream.active,
      audioTracks: stream.getAudioTracks().map((track) => ({
        id: track.id,
        enabled: track.enabled,
        muted: track.muted,
        readyState: track.readyState,
      })),
    });

    audio.srcObject = stream;
    audio.muted = false;
    audio.volume = 1;

    const playAudio = async () => {
      try {
        await audio.play();
        console.log("[CALL AUDIO] Remote audio playback started");
      } catch (error) {
        console.error(
          "[CALL AUDIO] Remote audio playback failed:",
          error
        );
      }
    };

    playAudio();

    return () => {
      audio.pause();

      if (audio.srcObject === stream) {
        audio.srcObject = null;
      }
    };
  }, [audioRef, stream, enabled]);
};

// ============================================
// Call Panel
// ============================================

const CallPanel = ({ call }) => {
  const [minimized, setMinimized] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [position, setPosition] = useState(null);

  const [showGroupInvite, setShowGroupInvite] = useState(false);
  const [invitedUserIds, setInvitedUserIds] = useState([]);

  const dragRef = useRef(null);

  // Dedicated audio element for audio calls
  const remoteAudioRef = useRef(null);

  const {
    callState = "idle",
    callType = "audio",
    incomingCall,

    localVideoRef,
    remoteVideoRef,

    localStream,
    remoteStream,

    isMuted = false,
    isCameraOff = false,
    isScreenSharing = false,

    error,

    acceptCall,
    rejectCall,
    endCall,

    toggleMute,
    toggleCamera,
    switchCamera,

    startScreenShare,
    stopScreenShare,
  } = call || {};

  const normalizedState = String(callState || "idle").toLowerCase();

  // ============================================
  // Call conditions
  // ============================================

  const isIncomingRinging =
    Boolean(incomingCall) && normalizedState === "ringing";

  const isOutgoingCalling = normalizedState === "calling";

  const isConnecting =
    normalizedState === "connecting" ||
    normalizedState === "accepted";

  const isConnected =
    normalizedState === "connected" ||
    normalizedState === "in-call" ||
    normalizedState === "active";

  const isBusy = normalizedState === "busy";
  const isRejected = normalizedState === "rejected";
  const isEnded = normalizedState === "ended";

  const isCompleted = isBusy || isRejected || isEnded;

  const isActiveCall =
    isIncomingRinging ||
    isOutgoingCalling ||
    isConnecting ||
    isConnected;

  const isAudioCall = callType === "audio";

  // ============================================
  // Attach media
  // ============================================

  useVideoStream(localVideoRef, localStream, true);

  // Video element plays remote audio in video calls.
  useVideoStream(
    remoteVideoRef,
    isAudioCall ? null : remoteStream,
    false
  );

  // Dedicated audio element plays audio calls.
  useAudioStream(
    remoteAudioRef,
    remoteStream,
    isAudioCall && isActiveCall
  );

  // ============================================
  // Ringtone
  // ============================================

  useCallRingtone(isIncomingRinging || isOutgoingCalling);

  // ============================================
  // Reset on new call
  // ============================================

  useEffect(() => {
    if (isIncomingRinging || isOutgoingCalling) {
      setMinimized(false);
      setMaximized(false);
      setPosition(null);
      setShowGroupInvite(false);
      setInvitedUserIds([]);
    }
  }, [incomingCall?.callId, isIncomingRinging, isOutgoingCalling]);

  // ============================================
  // Reset group invite UI
  // ============================================

  useEffect(() => {
    if (!isActiveCall) {
      setShowGroupInvite(false);
      setInvitedUserIds([]);
    }
  }, [isActiveCall]);

  // ============================================
  // Group participant selection
  // ============================================

  const handleInviteUser = (user) => {
    if (!user?.id) return;

    setInvitedUserIds((previous) => {
      if (previous.includes(user.id)) return previous;
      return [...previous, user.id];
    });

    console.log("[GROUP CALL] Selected participant:", user);
  };

  // ============================================
  // Drag / Move window
  // ============================================

  const handleDragStart = (event) => {
    if (
      maximized ||
      event.button !== 0 ||
      event.target.closest("button")
    ) {
      return;
    }

    const rect =
      event.currentTarget.parentElement.getBoundingClientRect();

    dragRef.current = {
      pointerId: event.pointerId,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
    };

    setPosition({ x: rect.left, y: rect.top });

    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleDragMove = (event) => {
    if (
      !dragRef.current ||
      dragRef.current.pointerId !== event.pointerId
    ) {
      return;
    }

    const panel = event.currentTarget.parentElement;
    const rect = panel.getBoundingClientRect();

    const maxX = Math.max(0, window.innerWidth - rect.width);
    const maxY = Math.max(0, window.innerHeight - rect.height);

    const x = Math.min(
      maxX,
      Math.max(0, event.clientX - dragRef.current.offsetX)
    );

    const y = Math.min(
      maxY,
      Math.max(0, event.clientY - dragRef.current.offsetY)
    );

    setPosition({ x, y });
  };

  const handleDragEnd = (event) => {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
    }
  };

  // ============================================
  // Window controls
  // ============================================

  const handleMinimize = () => {
    dragRef.current = null;
    setMaximized(false);
    setMinimized(true);
  };

  const handleMaximize = () => {
    dragRef.current = null;

    if (maximized) {
      setMaximized(false);
      setPosition(null);
    } else {
      setMaximized(true);
      setMinimized(false);
    }
  };

  const handleRestore = () => {
    setMinimized(false);
    setMaximized(false);
    setPosition(null);
  };

  // ============================================
  // Call handlers
  // ============================================

  const handleAccept = () => {
    setMinimized(false);
    acceptCall?.();
  };

  const handleReject = () => {
    rejectCall?.();
    setMinimized(false);
  };

  const handleEndCall = () => {
    if (isIncomingRinging) {
      rejectCall?.();
    } else {
      endCall?.();
    }

    setShowGroupInvite(false);
    setInvitedUserIds([]);
    setMinimized(false);
    setMaximized(false);
  };

  const handleClose = () => {
    if (isActiveCall) {
      endCall?.();
    }

    setShowGroupInvite(false);
    setInvitedUserIds([]);
    setMinimized(false);
    setMaximized(false);
  };

  // ============================================
  // Status
  // ============================================

  const getCallStatus = () => {
    if (isIncomingRinging) {
      return `Incoming ${callType} call`;
    }

    switch (normalizedState) {
      case "calling":
        return "Calling...";
      case "ringing":
        return "Ringing...";
      case "accepted":
      case "connecting":
        return "Connecting...";
      case "connected":
      case "in-call":
      case "active":
        return "Call connected";
      case "busy":
        return "User is busy";
      case "rejected":
        return "Call rejected";
      case "ended":
        return "Call ended";
      default:
        return "TractorNow Call";
    }
  };

  const getStatusDescription = () => {
    switch (normalizedState) {
      case "calling":
        return "Waiting for the other user to respond...";
      case "ringing":
        return "Your phone is ringing.";
      case "connecting":
      case "accepted":
        return "Establishing your connection...";
      case "connected":
      case "in-call":
      case "active":
        return "You are now connected.";
      case "busy":
        return "The other user is currently on another call.";
      case "rejected":
        return "The other user declined your call.";
      case "ended":
        return "The call has been disconnected.";
      default:
        return "";
    }
  };

  // ============================================
  // Position styles
  // ============================================

  const positionStyle =
    position && !maximized
      ? {
          left: `${position.x}px`,
          top: `${position.y}px`,
          right: "auto",
          bottom: "auto",
          transform: "none",
        }
      : {};

  // ============================================
  // Do not render when idle
  // ============================================

  if (!call || normalizedState === "idle") {
    return null;
  }

  // ============================================
  // Render
  // ============================================

  return (
    <div
      className={[
        "call-window",
        minimized ? "call-window-minimized" : "",
        maximized ? "call-window-maximized" : "",
      ].filter(Boolean).join(" ")}
      style={positionStyle}
      role="dialog"
      aria-label="TractorNow call"
      aria-live="polite"
    >
      {/* Hidden audio receiver */}

      <audio
        ref={remoteAudioRef}
        autoPlay
        playsInline
        controls={false}
        style={{ display: "none" }}
      />

      {/* Header */}

      <div
        className="call-window-header"
        onPointerDown={handleDragStart}
        onPointerMove={handleDragMove}
        onPointerUp={handleDragEnd}
        onPointerCancel={handleDragEnd}
      >
        <span className="call-window-title">
          {getCallStatus()}
        </span>

        <div className="call-window-controls">
          {!isCompleted && (
            <>
              {!minimized && (
                <button
                  type="button"
                  title="Minimize"
                  aria-label="Minimize call window"
                  onClick={handleMinimize}
                >
                  −
                </button>
              )}

              {!minimized && (
                <button
                  type="button"
                  title={maximized ? "Restore" : "Maximize"}
                  aria-label={
                    maximized
                      ? "Restore call window"
                      : "Maximize call window"
                  }
                  onClick={handleMaximize}
                >
                  {maximized ? "❐" : "□"}
                </button>
              )}

              {minimized && (
                <button
                  type="button"
                  title="Restore"
                  aria-label="Restore call window"
                  onClick={handleRestore}
                >
                  □
                </button>
              )}
            </>
          )}

          <button
            type="button"
            title={isCompleted ? "Close" : "End call"}
            aria-label={isCompleted ? "Close call window" : "End call"}
            className="call-close-button"
            onClick={isCompleted ? handleClose : handleEndCall}
          >
            ×
          </button>
        </div>
      </div>

      {/* Main content */}

      {!minimized && (
        <div className="call-window-content">
          {isIncomingRinging ? (
            <div className="incoming-call">
              <div className="incoming-call-icon">
                {callType === "video" ? "📹" : "📞"}
              </div>

              <h2>Incoming {callType} call</h2>
              <p>Someone is calling you.</p>

              {error && (
                <p className="call-error" role="alert">{error}</p>
              )}

              <div className="incoming-call-actions">
                <button
                  type="button"
                  className="call-accept-btn"
                  onClick={handleAccept}
                >
                  ✓ Accept
                </button>

                <button
                  type="button"
                  className="call-reject-btn"
                  onClick={handleReject}
                >
                  ✕ Reject
                </button>
              </div>
            </div>
          ) : isCompleted ? (
            <div className="active-call call-completed">
              <div className="incoming-call-icon">
                {isBusy ? "📵" : isRejected ? "☎️" : "📞"}
              </div>

              <h3>{getCallStatus()}</h3>
              <p>{getStatusDescription()}</p>

              {error && (
                <p className="call-error" role="alert">{error}</p>
              )}

              <button
                type="button"
                className="end-call-button"
                onClick={handleClose}
              >
                Close
              </button>
            </div>
          ) : (
            <div className="active-call">
              <h3>{getCallStatus()}</h3>

              <p className="call-status-description">
                {getStatusDescription()}
              </p>

              {/* Video area */}

              <div
                className={`call-video-container ${
                  isAudioCall ? "audio-call-container" : ""
                }`}
              >
                {!isAudioCall ? (
                  <>
                    <video
                      ref={remoteVideoRef}
                      autoPlay
                      playsInline
                      className="remote-video"
                    />

                    <video
                      ref={localVideoRef}
                      autoPlay
                      muted
                      playsInline
                      className={`local-video ${
                        isCameraOff ? "camera-disabled" : ""
                      }`}
                    />

                    {isCameraOff && !isScreenSharing && (
                      <div className="camera-off-overlay">
                        Camera is off
                      </div>
                    )}
                  </>
                ) : (
                  <div className="audio-call-visual">
                    <div className="audio-call-avatar">📞</div>

                    <span>
                      {isConnected
                        ? "Audio connected"
                        : "Audio call"}
                    </span>
                  </div>
                )}

                {isOutgoingCalling && (
                  <div className="call-waiting-overlay">
                    Calling...
                  </div>
                )}

                {isConnecting && (
                  <div className="call-waiting-overlay">
                    Connecting...
                  </div>
                )}
              </div>

              {/* Controls */}

              <div className="call-actions">
                <button
                  type="button"
                  onClick={toggleMute}
                  className={isMuted ? "call-control-active" : ""}
                  title={isMuted ? "Unmute" : "Mute"}
                  disabled={!localStream}
                >
                  {isMuted ? "Unmute" : "Mute"}
                </button>

                {!isAudioCall && (
                  <>
                    <button
                      type="button"
                      onClick={toggleCamera}
                      title="Toggle camera"
                      disabled={!localStream}
                    >
                      {isCameraOff ? "Camera On" : "Camera Off"}
                    </button>

                    <button
                      type="button"
                      onClick={switchCamera}
                      disabled={isScreenSharing || !localStream}
                      title="Switch camera"
                    >
                      Switch Camera
                    </button>

                    <button
                      type="button"
                      onClick={
                        isScreenSharing
                          ? stopScreenShare
                          : startScreenShare
                      }
                      disabled={!localStream}
                      title="Share screen"
                    >
                      {isScreenSharing
                        ? "Stop Sharing"
                        : "Share Screen"}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() =>
                    setShowGroupInvite((previous) => !previous)
                  }
                  className={
                    showGroupInvite ? "call-control-active" : ""
                  }
                  title="Add call participants"
                  disabled={!isConnected}
                >
                  {showGroupInvite
                    ? "Close Participants"
                    : "Add Participants"}
                </button>

                <button
                  type="button"
                  className="end-call-button"
                  onClick={handleEndCall}
                >
                  End Call
                </button>
              </div>

              {/* Group participant search */}

              {showGroupInvite && isConnected && (
                <div className="call-group-invite-container">
                  <GroupCallInvite
                    invitedUserIds={invitedUserIds}
                    onInvite={handleInviteUser}
                  />

                  <p className="group-invite-note">
                    Selected participants: {invitedUserIds.length}
                  </p>
                </div>
              )}

              {error && (
                <p className="call-error" role="alert">{error}</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Minimized content */}

      {minimized && (
        <div className="minimized-call-content">
          <span>{getCallStatus()}</span>

          {isIncomingRinging ? (
            <>
              <button
                type="button"
                className="call-accept-btn"
                onClick={handleAccept}
              >
                Accept
              </button>

              <button
                type="button"
                className="call-reject-btn"
                onClick={handleReject}
              >
                Reject
              </button>
            </>
          ) : isCompleted ? (
            <button
              type="button"
              className="end-call-button"
              onClick={handleClose}
            >
              Close
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={toggleMute}
                disabled={!localStream}
              >
                {isMuted ? "Unmute" : "Mute"}
              </button>

              <button
                type="button"
                className="end-call-button"
                onClick={handleEndCall}
              >
                End
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default CallPanel;
