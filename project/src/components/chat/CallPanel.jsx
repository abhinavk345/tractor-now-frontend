import React from "react";
import "./CallPanel.css";

const CallPanel = ({ call }) => {
  if (!call) return null;

  const {
    callState,
    callType,
    incomingCall,
    localVideoRef,
    remoteVideoRef,
    isMuted,
    isCameraOff,
    error,
    acceptCall,
    rejectCall,
    endCall,
    toggleMute,
    toggleCamera,
  } = call;

  return (
    <div className="call-panel">
      {incomingCall && (
        <div className="incoming-call">
          <h3>Incoming {callType} call</h3>
          <p>Someone is calling you.</p>

          <button onClick={acceptCall}>
            Accept
          </button>

          <button onClick={rejectCall}>
            Reject
          </button>
        </div>
      )}

      {callState !== "idle" && !incomingCall && (
        <div className="active-call">
          <h3>
            {callState === "calling" && "Calling..."}
            {callState === "ringing" && "Incoming call"}
            {callState === "connecting" && "Connecting..."}
            {callState === "connected" && "Connected"}
          </h3>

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

          <div className="call-actions">
            <button onClick={toggleMute}>
              {isMuted ? "Unmute" : "Mute"}
            </button>

            {callType === "video" && (
              <button onClick={toggleCamera}>
                {isCameraOff ? "Camera On" : "Camera Off"}
              </button>
            )}

            <button onClick={endCall}>
              End Call
            </button>
          </div>

          {error && <p className="call-error">{error}</p>}
        </div>
      )}
    </div>
  );
};

export default CallPanel;