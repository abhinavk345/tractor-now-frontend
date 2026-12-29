
import React, { useState, useEffect, useRef } from "react";
import "./CallPanel.css";

// ============================================
// Custom ringtone
// ============================================

const useCallRingtone = (enabled) => {
  const audioRef = useRef(null);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const ringtone = new Audio("/IphoneRingtone.mp3");

    ringtone.loop = true;
    ringtone.volume = 1;
    ringtone.preload = "auto";

    audioRef.current = ringtone;

    ringtone.play().catch((error) => {
      console.warn("Ringtone playback blocked:", error);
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
  // Normalize call state
  // ============================================

  const normalizedState = String(
    callState || "idle"
  ).toLowerCase();

  // ============================================
  // Call state conditions
  // ============================================

  const isIncomingRinging =
    Boolean(incomingCall) &&
    normalizedState === "ringing";

  const isOutgoingCalling =
    normalizedState === "calling";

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

  const isCompleted =
    isBusy || isRejected || isEnded;

  const isActiveCall =
    isIncomingRinging ||
    isOutgoingCalling ||
    isConnecting ||
    isConnected;

  // ============================================
  // Ringtone
  // ============================================

  const shouldPlayRingtone =
    isIncomingRinging ||
    isOutgoingCalling ||
    (
      normalizedState === "ringing" &&
      !isConnected
    );

  useCallRingtone(shouldPlayRingtone);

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
    endCall?.();
    setMinimized(false);
  };

  const handleMinimize = () => {
    setMinimized(true);
  };

  const handleMaximize = () => {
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
    >
      {/* ========================================
          Header
      ======================================== */}

      <div className="call-window-header">

        <span className="call-window-title">
          {getCallStatus()}
        </span>

        <div className="call-window-controls">

          {!isCompleted && (
            <button
              type="button"
              title="Minimize"
              onClick={handleMinimize}
            >
              −
            </button>
          )}

          {!isCompleted && (
            <button
              type="button"
              title="Maximize"
              onClick={handleMaximize}
            >
              □
            </button>
          )}

          <button
            type="button"
            title={isCompleted ? "Close" : "End call"}
            className="call-close-button"
            onClick={
              isCompleted
                ? handleClose
                : handleEndCall
            }
          >
            ×
          </button>

        </div>
      </div>

      {/* ========================================
          Main Content
      ======================================== */}

      {!minimized && (
        <div className="call-window-content">

          {/* ====================================
              Incoming Call
          ==================================== */}

          {isIncomingRinging ? (

            <div className="incoming-call">

              <div className="incoming-call-icon">
                {callType === "video" ? "📹" : "📞"}
              </div>

              <h2>
                Incoming {callType} call
              </h2>

              <p>
                Someone is calling you.
              </p>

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

            /* ==================================
               Completed Call Screen
            ================================== */

            <div className="active-call call-completed">

              <div className="incoming-call-icon">
                {isBusy
                  ? "📵"
                  : isRejected
                    ? "☎️"
                    : "📞"}
              </div>

              <h3>
                {getCallStatus()}
              </h3>

              <p>
                {getStatusDescription()}
              </p>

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

            /* ==================================
               Active / Outgoing Call Screen
            ================================== */

            <div className="active-call">

              <h3>
                {getCallStatus()}
              </h3>

              <p className="call-status-description">
                {getStatusDescription()}
              </p>

              {/* Video Area */}

              <div className="call-video-container">

                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  className="remote-video"
                />

                {callType === "video" && (
                  <video
                    ref={localVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className="local-video"
                  />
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

              {/* =================================
                  Call Controls
              ================================= */}

              <div className="call-actions">

                {/* Mute */}

                <button
                  type="button"
                  onClick={toggleMute}
                  className={
                    isMuted ? "call-control-active" : ""
                  }
                  title={isMuted ? "Unmute" : "Mute"}
                  disabled={!call?.localStream}
                >
                  {isMuted ? "Unmute" : "Mute"}
                </button>

                {/* Video Controls */}

                {callType === "video" && (
                  <>

                    <button
                      type="button"
                      onClick={toggleCamera}
                      title="Toggle camera"
                      disabled={!call?.localStream}
                    >
                      {isCameraOff
                        ? "Camera On"
                        : "Camera Off"}
                    </button>

                    <button
                      type="button"
                      onClick={switchCamera}
                      disabled={
                        isScreenSharing ||
                        !call?.localStream
                      }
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
                      disabled={!call?.localStream}
                      title="Share screen"
                    >
                      {isScreenSharing
                        ? "Stop Sharing"
                        : "Share Screen"}
                    </button>

                  </>
                )}

                {/* End Call */}

                <button
                  type="button"
                  className="end-call-button"
                  onClick={handleEndCall}
                >
                  End Call
                </button>

              </div>

              {/* Error */}

              {error && (
                <p className="call-error" role="alert">
                  {error}
                </p>
              )}

            </div>
          )}

        </div>
      )}

      {/* ========================================
          Minimized Screen
      ======================================== */}

      {minimized && (
        <div className="minimized-call-content">

          <span>
            {getCallStatus()}
          </span>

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
                disabled={!call?.localStream}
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
