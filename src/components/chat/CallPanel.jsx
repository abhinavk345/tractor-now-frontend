
import React, { useEffect, useRef, useState } from "react";
import "./CallPanel.css";

// ============================================
// Custom ringtone
// ============================================

const testReceiverDevices = async () => {
  // Test microphone independently
  try {
    const audio = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: false,
    });

    console.log("[TEST] Microphone WORKING");

    audio.getTracks().forEach((track) => track.stop());
  } catch (error) {
    console.error("[TEST] Microphone FAILED:", {
      name: error.name,
      message: error.message,
    });
  }

  // Test camera independently
  try {
    const video = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: true,
    });

    console.log("[TEST] Camera WORKING");

    video.getTracks().forEach((track) => track.stop());
  } catch (error) {
    console.error("[TEST] Camera FAILED:", {
      name: error.name,
      message: error.message,
    });
  }
};

const useCallRingtone = (enabled) => {
  const audioRef = useRef(null);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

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
// Video attachment
// ============================================

const useVideoStream = (videoRef, stream, muted = false) => {
  useEffect(() => {
    const video = videoRef?.current;

    if (!video) return undefined;

    video.srcObject = stream || null;
    video.muted = muted;

    if (stream) {
      video.play().catch((error) => {
        console.warn("[CALL] Video autoplay blocked:", error);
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
// Call Panel
// ============================================

const CallPanel = ({ call }) => {
  const [minimized, setMinimized] = useState(false);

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

  // ============================================
  // Normalize state
  // ============================================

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

  // ============================================
  // Attach video streams
  // ============================================

  // Local preview must be muted to avoid audio feedback.
  useVideoStream(localVideoRef, localStream, true);

  // Remote video must NOT be muted.
  useVideoStream(remoteVideoRef, remoteStream, false);

  // ============================================
  // Ringtone
  // ============================================

  const shouldPlayRingtone =
    isIncomingRinging || isOutgoingCalling;

  useCallRingtone(shouldPlayRingtone);

  // ============================================
  // Reset minimized state on new call
  // ============================================

  useEffect(() => {
    if (isIncomingRinging || isOutgoingCalling) {
      setMinimized(false);
    }
  }, [incomingCall?.callId, isIncomingRinging, isOutgoingCalling]);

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

    setMinimized(false);
  };

  const handleClose = () => {
    if (isActiveCall) {
      endCall?.();
    }

    setMinimized(false);
  };

  // ============================================
  // Status text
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

  // ============================================
  // Status description
  // ============================================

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
      className={`call-window ${
        minimized ? "call-window-minimized" : ""
      }`}
      role="dialog"
      aria-label="TractorNow call"
      aria-live="polite"
    >
      {/* Header */}

      <div className="call-window-header">
        <span className="call-window-title">
          {getCallStatus()}
        </span>

        <div className="call-window-controls">
          {!isCompleted && (
            <button
              type="button"
              title="Minimize"
              aria-label="Minimize call window"
              onClick={() => setMinimized(true)}
            >
              −
            </button>
          )}

          {minimized && !isCompleted && (
            <button
              type="button"
              title="Maximize"
              aria-label="Maximize call window"
              onClick={() => setMinimized(false)}
            >
              □
            </button>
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
          {/* Incoming call */}

          {isIncomingRinging ? (
            <div className="incoming-call">
              <div className="incoming-call-icon">
                {callType === "video" ? "📹" : "📞"}
              </div>

              <h2>Incoming {callType} call</h2>

              <p>Someone is calling you.</p>

              {error && (
                <p className="call-error" role="alert">
                  {error}
                </p>
              )}

              <div className="incoming-call-actions">
                <button
                  type="button"
                  className="call-accept-btn"
                  onClick={handleAccept}
                >
                  <span>✓</span>
                  Accept
                </button>

                <button
                  type="button"
                  className="call-reject-btn"
                  onClick={handleReject}
                >
                  <span>✕</span>
                  Reject
                </button>
              </div>
            </div>
          ) : isCompleted ? (
            /* Completed call */

            <div className="active-call call-completed">
              <div className="incoming-call-icon">
                {isBusy ? "📵" : isRejected ? "☎️" : "📞"}
              </div>

              <h3>{getCallStatus()}</h3>

              <p>{getStatusDescription()}</p>

              {error && (
                <p className="call-error" role="alert">
                  {error}
                </p>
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
            /* Active / outgoing call */

            <div className="active-call">
              <h3>{getCallStatus()}</h3>

              <p className="call-status-description">
                {getStatusDescription()}
              </p>

              {/* Video area */}

              <div
                className={`call-video-container ${
                  callType === "audio" ? "audio-call-container" : ""
                }`}
              >
                {callType === "video" ? (
                  <>
                    {/* Remote video: main screen */}

                    <video
                      ref={remoteVideoRef}
                      autoPlay
                      playsInline
                      className="remote-video"
                    />

                    {/* Local video: small preview */}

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
                    <div className="audio-call-avatar">
                      📞
                    </div>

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

              {/* Call controls */}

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

                {callType === "video" && (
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
                      {isScreenSharing ? "Stop Sharing" : "Share Screen"}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  className="end-call-button"
                  onClick={handleEndCall}
                >
                  End Call
                </button>
              </div>

              {error && (
                <p className="call-error" role="alert">
                  {error}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Minimized screen */}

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
                onClick={() => setMinimized(false)}
              >
                Open
              </button>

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