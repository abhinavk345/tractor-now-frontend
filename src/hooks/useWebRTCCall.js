import { useCallback, useEffect, useRef, useState } from "react";
import { Client } from "@stomp/stompjs";

// const WS_URL = import.meta.env.VITE_WS_URL || "ws://localhost:8080/ws";
const WS_URL =
  import.meta.env.VITE_WS_URL ||
  `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${window.location.host}/ws`;
const turnUrls = import.meta.env.VITE_TURN_URL;
const turnUsername = import.meta.env.VITE_TURN_USERNAME;
const turnCredential = import.meta.env.VITE_TURN_CREDENTIAL;

const iceServers = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

if (turnUrls && turnUsername && turnCredential) {
  iceServers.push({
    urls: turnUrls.split(",").map((url) => url.trim()),
    username: turnUsername,
    credential: turnCredential,
  });
}

const ICE_SERVERS = {
  iceServers,
  iceCandidatePoolSize: 10,
};

const TERMINAL_STATES = ["busy", "rejected", "ended"];


export default function useWebRTCCall({ enabled }) {
  const clientRef = useRef(null);
  const peerRef = useRef(null);
const peerFailureHandledRef = useRef(false);

  const screenStreamRef = useRef(null);
  const cameraTrackRef = useRef(null);

  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);

  const activeCallIdRef = useRef(null);
  const activeConversationIdRef = useRef(null);

  const pendingCandidatesRef = useRef([]);

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);

  const callStateRef = useRef("idle");

  // Prevent duplicate processing of invitations.
  const handledInvitesRef = useRef(new Set());

  // Prevent duplicate offer generation.
  const offerInProgressRef = useRef(false);
const disconnectTimerRef = useRef(null);

  const [connected, setConnected] = useState(false);
  const [callState, setCallState] = useState("idle");
  const [callType, setCallType] = useState("audio");

  const [incomingCall, setIncomingCall] = useState(null);

  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);

  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);

  const [error, setError] = useState("");

  // =========================================
  // SYNCHRONOUS CALL STATE UPDATE
  // =========================================

  const updateCallState = useCallback((nextState) => {
    callStateRef.current = nextState;
    setCallState(nextState);
  }, []);

  // =========================================
  // SEND SIGNAL
  // =========================================

  const sendSignal = useCallback(
    (type, callId, payload = {}, conversationId) => {
      const client = clientRef.current;

      const targetConversationId =
        conversationId ?? activeConversationIdRef.current;

      if (!client?.connected) {
        console.error("[CALL] Cannot send signal. WebSocket disconnected.", {
          type,
          callId,
        });

        setError("Call signaling is not connected.");
        return false;
      }

      if (!targetConversationId) {
        setError("Conversation information is missing.");
        return false;
      }

      try {
        console.log("[CALL] Sending signal:", {
          type,
          callId,
          conversationId: targetConversationId,
        });

        client.publish({
          destination: "/app/calls.signal",
          body: JSON.stringify({
            conversationId: targetConversationId,
            callId,
            type,
            payload,
          }),
        });

        return true;
      } catch (err) {
        console.error("[CALL] Signal sending failed:", err);
        setError("Unable to send call signal.");
        return false;
      }
    },
    [],
  );

  // =========================================
  // STOP MEDIA
  // =========================================

  const stopMedia = useCallback(() => {
  if (disconnectTimerRef.current) {
    clearTimeout(disconnectTimerRef.current);
    disconnectTimerRef.current = null;
  }
peerFailureHandledRef.current = false;

  if (screenStreamRef.current) {
    screenStreamRef.current.getTracks().forEach((track) => {
      track.onended = null;
      track.stop();
    });
  }

  screenStreamRef.current = null;

  localStreamRef.current?.getTracks().forEach((track) => {
    track.onended = null;
    track.stop();
  });

  if (peerRef.current) {
    peerRef.current.ontrack = null;
    peerRef.current.onicecandidate = null;
    peerRef.current.onconnectionstatechange = null;
    peerRef.current.oniceconnectionstatechange = null;
    peerRef.current.close();
  }

  peerRef.current = null;
  cameraTrackRef.current = null;
  localStreamRef.current = null;
  remoteStreamRef.current = null;

  pendingCandidatesRef.current = [];
  offerInProgressRef.current = false;

  setLocalStream(null);
  setRemoteStream(null);

  setIsMuted(false);
  setIsCameraOff(false);
  setIsScreenSharing(false);
}, []);

  // =========================================
  // RESET CALL
  // =========================================

  const resetCall = useCallback(() => {
    stopMedia();

    activeCallIdRef.current = null;
    activeConversationIdRef.current = null;

    setIncomingCall(null);

    updateCallState("idle");

    setError("");
  }, [stopMedia, updateCallState]);

  // =========================================
  // FINISH CALL
  // =========================================

const finishCallWithStatus = useCallback(
  (status, message) => {
    stopMedia();

    activeCallIdRef.current = null;
    activeConversationIdRef.current = null;

    setIncomingCall(null);

    updateCallState(status);
    setError(message || "");
  },
  [stopMedia, updateCallState],
);

useEffect(() => {
  if (!TERMINAL_STATES.includes(callState)) {
    return;
  }

  const timer = setTimeout(() => {
    if (TERMINAL_STATES.includes(callStateRef.current)) {
      resetCall();
    }
  }, 3500);

  return () => clearTimeout(timer);
}, [callState, resetCall]);

  // =========================================
  // GET MEDIA
  // =========================================

const getMedia = useCallback(async (type) => {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Camera and microphone access is not supported.");
  }

  // Reuse an existing compatible stream.
  const existingStream = localStreamRef.current;

  const hasAudio = existingStream
    ?.getAudioTracks()
    .some((track) => track.readyState === "live");

  const hasVideo = existingStream
    ?.getVideoTracks()
    .some((track) => track.readyState === "live");

  if (
    existingStream?.active &&
    hasAudio &&
    (type !== "video" || hasVideo)
  ) {
    console.log("[CALL] Reusing existing stream");
    return existingStream;
  }

  // Stop old stream before acquiring new devices.
  if (existingStream) {
    existingStream.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    cameraTrackRef.current = null;
    setLocalStream(null);
  }

  let audioStream = null;
  let videoStream = null;

  try {
    console.log("[CALL] Acquiring microphone...");

    audioStream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: false,
    });

    console.log("[CALL] Microphone acquired");

    if (type === "video") {
      console.log("[CALL] Acquiring camera...");

      videoStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: true,
      });

      console.log("[CALL] Camera acquired");
    }

    const combinedStream = new MediaStream([
      ...audioStream.getAudioTracks(),
      ...(videoStream?.getVideoTracks() || []),
    ]);

    localStreamRef.current = combinedStream;
    cameraTrackRef.current =
      combinedStream.getVideoTracks()[0] || null;

    setLocalStream(combinedStream);

    console.log("[CALL] Combined media acquired:", {
      audio: combinedStream.getAudioTracks().length,
      video: combinedStream.getVideoTracks().length,
      active: combinedStream.active,
    });

    return combinedStream;

  } catch (err) {
    console.error("[CALL] Media acquisition failed:", {
      name: err.name,
      message: err.message,
      type,
    });

    audioStream?.getTracks().forEach((track) => track.stop());
    videoStream?.getTracks().forEach((track) => track.stop());

    localStreamRef.current = null;
    cameraTrackRef.current = null;
    setLocalStream(null);

    if (err.name === "NotReadableError") {
      throw new Error(
        "Unable to start the microphone or camera. Check whether another application is using the device."
      );
    }

    if (err.name === "NotAllowedError") {
      throw new Error(
        "Microphone or camera permission denied."
      );
    }

    throw err;
  }
}, []);

  // =========================================
  // SWITCH CAMERA
  // =========================================

  const switchCamera = useCallback(async () => {
    if (callType !== "video") {
      setError("Camera switching is available during video calls.");
      return;
    }

    if (isScreenSharing) {
      setError("Stop screen sharing before switching cameras.");
      return;
    }

    const pc = peerRef.current;

    if (!pc || !localStreamRef.current) {
      setError("Camera is not available.");
      return;
    }

    let newStream;

    try {
      setError("");

      const devices = await navigator.mediaDevices.enumerateDevices();

      const cameras = devices.filter((device) => device.kind === "videoinput");

      if (cameras.length < 2) {
        setError("No alternative camera found.");
        return;
      }

      const currentTrack = cameraTrackRef.current;
      const currentDeviceId = currentTrack?.getSettings()?.deviceId;

      const currentIndex = cameras.findIndex(
        (camera) => camera.deviceId === currentDeviceId,
      );

      const nextCamera = cameras[(currentIndex + 1) % cameras.length];

      newStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          deviceId: {
            exact: nextCamera.deviceId,
          },
        },
      });

      const newTrack = newStream.getVideoTracks()[0];

      if (!newTrack) {
        throw new Error("Unable to access the selected camera.");
      }

      const sender = pc
        .getSenders()
        .find((item) => item.track?.kind === "video");

      if (!sender) {
        throw new Error("Video connection is not available.");
      }

      await sender.replaceTrack(newTrack);

      const oldTrack = cameraTrackRef.current;

      const updatedStream = new MediaStream([
        ...localStreamRef.current.getAudioTracks(),
        newTrack,
      ]);

      localStreamRef.current = updatedStream;
      cameraTrackRef.current = newTrack;

      setLocalStream(updatedStream);
      setIsCameraOff(false);

      oldTrack?.stop();
    } catch (err) {
      newStream?.getTracks().forEach((track) => track.stop());

      console.error("[CALL] Camera switching failed:", err);

      setError(err.message || "Unable to switch camera.");
    }
  }, [callType, isScreenSharing]);

  // =========================================
  // STOP SCREEN SHARING
  // =========================================

  const stopScreenShare = useCallback(async () => {
    const screenStream = screenStreamRef.current;

    if (!screenStream) return;

    screenStreamRef.current = null;

    const screenTrack = screenStream.getVideoTracks()[0];

    if (screenTrack) {
      screenTrack.onended = null;
    }

    try {
      const pc = peerRef.current;
      const cameraTrack = cameraTrackRef.current;

      const sender = pc
        ?.getSenders()
        .find((item) => item.track?.kind === "video");

      if (sender && cameraTrack?.readyState === "live") {
        await sender.replaceTrack(cameraTrack);
      }

      if (localStreamRef.current) {
        setLocalStream(localStreamRef.current);
      }

      setIsScreenSharing(false);
      setError("");
    } catch (err) {
      console.error("[CALL] Unable to restore camera:", err);

      setError("Unable to restore camera after screen sharing.");
    } finally {
      screenStream.getTracks().forEach((track) => track.stop());
    }
  }, []);

  // =========================================
  // START SCREEN SHARING
  // =========================================

  const startScreenShare = useCallback(async () => {
    if (callType !== "video") {
      setError("Screen sharing is available during video calls.");
      return;
    }

    if (isScreenSharing) return;

    const pc = peerRef.current;

    if (!pc || !localStreamRef.current) {
      setError("An active video call is required.");
      return;
    }

    let displayStream;

    try {
      setError("");

      if (!navigator.mediaDevices?.getDisplayMedia) {
        throw new Error("Screen sharing is not supported by this browser.");
      }

      displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });

      const screenTrack = displayStream.getVideoTracks()[0];

      if (!screenTrack) {
        throw new Error("Unable to capture screen.");
      }

      const sender = pc
        .getSenders()
        .find((item) => item.track?.kind === "video");

      if (!sender) {
        throw new Error("Video connection is not available.");
      }

      await sender.replaceTrack(screenTrack);

      screenStreamRef.current = displayStream;

      const previewStream = new MediaStream([
        ...localStreamRef.current.getAudioTracks(),
        screenTrack,
      ]);

      setLocalStream(previewStream);
      setIsScreenSharing(true);

      screenTrack.onended = () => {
        stopScreenShare();
      };
    } catch (err) {
      displayStream?.getTracks().forEach((track) => track.stop());

      console.error("[CALL] Screen sharing failed:", err);

      setError(err.message || "Unable to share screen.");
    }
  }, [callType, isScreenSharing, stopScreenShare]);

  // =========================================
  // FLUSH ICE CANDIDATES
  // =========================================

  const flushPendingCandidates = useCallback(async () => {
    const pc = peerRef.current;

    if (!pc?.remoteDescription) return;

    const candidates = [...pendingCandidatesRef.current];

    pendingCandidatesRef.current = [];

    for (const candidate of candidates) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        console.error("[CALL] ICE candidate error:", err);
      }
    }
  }, []);

  // =========================================
  // CREATE PEER CONNECTION
  // =========================================

const createPeerConnection = useCallback(() => {
  // Reuse only a valid existing peer connection.
  if (
    peerRef.current &&
    peerRef.current.signalingState !== "closed" &&
    peerRef.current.connectionState !== "closed"
  ) {
    console.warn("[CALL] Reusing existing peer connection");
    return peerRef.current;
  }

  peerRef.current = null;
  peerFailureHandledRef.current = false;

  const localStream = localStreamRef.current;

  if (!localStream?.active) {
    throw new Error("Local media stream is not available.");
  }

  const pc = new RTCPeerConnection(ICE_SERVERS);

  peerRef.current = pc;

  const remote = new MediaStream();

  remoteStreamRef.current = remote;
  setRemoteStream(remote);

  // Add local tracks exactly once to this peer connection.
  localStream.getTracks().forEach((track) => {
    if (track.readyState === "live") {
      pc.addTrack(track, localStream);
    }
  });

  pc.ontrack = (event) => {
    const tracks = event.streams?.[0]?.getTracks() || [
      event.track,
    ];

    tracks.forEach((track) => {
      const alreadyAdded = remote
        .getTracks()
        .some((existingTrack) => existingTrack.id === track.id);

      if (!alreadyAdded) {
        remote.addTrack(track);
      }
    });

    setRemoteStream(remote);
  };

  pc.onicecandidate = (event) => {
    if (!event.candidate) return;

    const callId = activeCallIdRef.current;

    if (!callId) return;

    sendSignal("ICE_CANDIDATE", callId, {
      candidate: event.candidate.toJSON(),
    });
  };

  const handleConnectionFailure = (message) => {
    if (peerFailureHandledRef.current) return;

    peerFailureHandledRef.current = true;

    if (disconnectTimerRef.current) {
      clearTimeout(disconnectTimerRef.current);
      disconnectTimerRef.current = null;
    }

    const callId = activeCallIdRef.current;

    if (callId) {
      sendSignal("HANGUP", callId);
    }

    finishCallWithStatus("ended", message);
  };

  pc.onconnectionstatechange = () => {
    console.log(
      "[CALL] Peer connection state:",
      pc.connectionState
    );

    if (pc.connectionState === "connected") {
      if (disconnectTimerRef.current) {
        clearTimeout(disconnectTimerRef.current);
        disconnectTimerRef.current = null;
      }

      peerFailureHandledRef.current = false;
      updateCallState("connected");
      setError("");

      return;
    }

    if (pc.connectionState === "disconnected") {
      setError("Connection interrupted. Trying to reconnect...");

      if (!disconnectTimerRef.current) {
        disconnectTimerRef.current = setTimeout(() => {
          if (
            peerRef.current === pc &&
            pc.connectionState === "disconnected"
          ) {
            handleConnectionFailure(
              "The call was disconnected."
            );
          }
        }, 10000);
      }

      return;
    }

    if (pc.connectionState === "failed") {
      handleConnectionFailure(
        "Connection failed. Check your network and try again."
      );
    }
  };

  pc.oniceconnectionstatechange = () => {
    console.log(
      "[CALL] ICE connection state:",
      pc.iceConnectionState
    );

    if (pc.iceConnectionState === "failed") {
      handleConnectionFailure(
        "Network connection failed. Please try again."
      );
    }
  };

  return pc;
}, [
  sendSignal,
  updateCallState,
  finishCallWithStatus,
]);

  // =========================================
  // START OUTGOING CALL
  // =========================================

  const startCall = useCallback(
    async (type = "audio", conversationId) => {
      if (callStateRef.current !== "idle") {
        console.warn(
          "[CALL] Cannot start. Current state:",
          callStateRef.current,
        );
        return;
      }

      if (!connected) {
        setError("Call signaling is disconnected.");
        return;
      }

      if (!conversationId) {
        setError("Please select a conversation first.");
        return;
      }

      try {
        setError("");

        activeConversationIdRef.current = conversationId;

        const callId = crypto.randomUUID();

        activeCallIdRef.current = callId;

        setCallType(type);

        // IMPORTANT: Do not reset this state before INVITE.
        updateCallState("calling");

        console.log("[CALL] Starting outgoing call:", {
          callId,
          conversationId,
          type,
        });

        await getMedia(type);

        createPeerConnection();

        const sent = sendSignal("INVITE", callId, { callType: type });

        if (!sent) {
          resetCall();
        }
      } catch (err) {
        console.error("[CALL] Start call error:", err);

        setError(err.message || "Unable to start the call.");

        resetCall();
      }
    },
    [
      connected,
      getMedia,
      createPeerConnection,
      sendSignal,
      resetCall,
      updateCallState,
    ],
  );

  // =========================================
  // ACCEPT INCOMING CALL
  // =========================================

const acceptCall = useCallback(async () => {
  if (!incomingCall) return;

  if (callStateRef.current !== "ringing") {
    console.warn(
      "[CALL] Accept ignored. Current state:",
      callStateRef.current
    );
    return;
  }

  const { callId, payload, conversationId } = incomingCall;

  const type = payload?.callType === "video" ? "video" : "audio";

  try {
    setError("");

    // Set call references
    activeCallIdRef.current = callId;
    activeConversationIdRef.current = conversationId;

    setCallType(type);
    updateCallState("connecting");

    console.log("[CALL] Accepting incoming call:", {
      callId,
      conversationId,
      type,
    });

    // Acquire microphone/camera
    const stream = await getMedia(type);

    if (!stream?.active) {
      throw new Error("Unable to start microphone or camera.");
    }

    console.log("[CALL] Receiver media acquired:", {
      audioTracks: stream.getAudioTracks().length,
      videoTracks: stream.getVideoTracks().length,
    });

    // Create peer connection after media acquisition
    createPeerConnection();

    // Notify caller that receiver accepted
    const sent = sendSignal(
      "ACCEPT",
      callId,
      {},
      conversationId
    );

    if (!sent) {
      throw new Error("Unable to notify caller that the call was accepted.");
    }

    setIncomingCall(null);

    console.log("[CALL] Call accepted successfully.");

  } catch (err) {
    console.error("[CALL] Receiver acceptance failed:", {
      name: err.name,
      message: err.message,
    });

    const message =
      err.name === "NotReadableError" ||
      err.name === "TrackStartError"
        ? "Your microphone or camera is being used by another application."
        : err.message || "Unable to accept the call.";

    // Do not send REJECT here. This is a technical failure,
    // not an intentional user rejection.
    finishCallWithStatus("ended", message);
  }
}, [
  incomingCall,
  getMedia,
  createPeerConnection,
  sendSignal,
  updateCallState,
  finishCallWithStatus,
]);
  // =========================================
  // REJECT INCOMING CALL
  // =========================================

  const rejectCall = useCallback(() => {
    if (!incomingCall) return;

    const { callId, conversationId } = incomingCall;

    sendSignal("REJECT", callId, {}, conversationId);

    resetCall();
  }, [incomingCall, sendSignal, resetCall]);

  // =========================================
  // END CALL
  // =========================================

  const endCall = useCallback(() => {
    const callId = activeCallIdRef.current;

    if (callId) {
      sendSignal("HANGUP", callId);
    }

    resetCall();
  }, [sendSignal, resetCall]);

  // =========================================
  // MUTE
  // =========================================

  const toggleMute = useCallback(() => {
    const tracks = localStreamRef.current?.getAudioTracks() || [];

    if (!tracks.length) return;

    const next = !isMuted;

    tracks.forEach((track) => {
      track.enabled = !next;
    });

    setIsMuted(next);
  }, [isMuted]);

  // =========================================
  // CAMERA
  // =========================================

  const toggleCamera = useCallback(() => {
    const tracks = localStreamRef.current?.getVideoTracks() || [];

    if (!tracks.length) return;

    const next = !isCameraOff;

    tracks.forEach((track) => {
      track.enabled = !next;
    });

    setIsCameraOff(next);
  }, [isCameraOff]);

  // =========================================
  // GLOBAL WEBSOCKET CONNECTION
  // =========================================

  useEffect(() => {
  if (!TERMINAL_STATES.includes(callState)) {
    return;
  }

  const timer = window.setTimeout(() => {
    if (TERMINAL_STATES.includes(callStateRef.current)) {
      resetCall();
    }
  }, 4000);

  return () => window.clearTimeout(timer);
}, [callState, resetCall]);


  useEffect(() => {
    if (!enabled) {
      resetCall();
      setConnected(false);
      return;
    }

    const token = localStorage.getItem("token");

    if (!token) return;

    let disposed = false;

    const client = new Client({
      brokerURL: WS_URL,

      connectHeaders: {
        Authorization: `Bearer ${token}`,
      },

      reconnectDelay: 5000,

      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,

      onConnect: () => {
        if (disposed) return;

        console.log("[CALL] WebSocket connected.");

        setConnected(true);

        client.subscribe("/user/queue/calls", async (message) => {
          try {
            const event = JSON.parse(message.body);

            const { conversationId, callId, type, payload = {} } = event;

            console.log("[CALL] Received signal:", {
              type,
              callId,
              conversationId,
              currentState: callStateRef.current,
              activeCallId: activeCallIdRef.current,
            });

            // =================================
            // INCOMING INVITATION
            // =================================

            if (type === "INVITE") {
              const currentCallId = activeCallIdRef.current;

              const currentConversationId = activeConversationIdRef.current;

              const currentState = callStateRef.current;

              const inviteKey = `${conversationId}:${callId}`;

              // Ignore duplicate delivery for this call.
              if (handledInvitesRef.current.has(inviteKey)) {
                console.warn("[CALL] Duplicate INVITE ignored:", inviteKey);
                return;
              }

              // Ignore the same currently active call.
              if (
                currentCallId &&
                String(currentCallId) === String(callId) &&
                Number(currentConversationId) === Number(conversationId)
              ) {
                handledInvitesRef.current.add(inviteKey);

                console.warn("[CALL] Active INVITE ignored:", callId);
                return;
              }

              // A previous call has completed.
              if (TERMINAL_STATES.includes(currentState)) {
                console.log(
                  "[CALL] Clearing previous completed call:",
                  currentState,
                );

                resetCall();
              } else if (currentState !== "idle") {
  console.error("[CALL][BUSY DIAGNOSTIC]", {
    currentState,
    currentCallId,
    incomingCallId: callId,
    currentConversationId,
    incomingConversationId: conversationId,
    timestamp: new Date().toISOString(),
  });

  sendSignal(
    "BUSY",
    callId,
    {
      reason: "RECEIVER_ALREADY_IN_ANOTHER_CALL",
      currentState,
      currentCallId,
    },
    conversationId,
  );

  return;
}

              // Register this invitation before updating UI.
              handledInvitesRef.current.add(inviteKey);

              // Keep the set bounded.
              if (handledInvitesRef.current.size > 100) {
                const firstKey = handledInvitesRef.current
                  .values()
                  .next().value;

                handledInvitesRef.current.delete(firstKey);
              }

              activeCallIdRef.current = callId;
              activeConversationIdRef.current = conversationId;

              setCallType(payload.callType === "video" ? "video" : "audio");

              setIncomingCall(event);

              updateCallState("ringing");

              console.log("[CALL] Incoming invitation registered:", {
                callId,
                conversationId,
              });

              return;
            }

            // =================================
            // IGNORE UNRELATED CALLS
            // =================================

            if (
              String(callId) !== String(activeCallIdRef.current) ||
              Number(conversationId) !== Number(activeConversationIdRef.current)
            ) {
              console.warn("[CALL] Ignoring unrelated signal:", {
                type,
                callId,
                activeCallId: activeCallIdRef.current,
              });

              return;
            }

            // =================================
            // ACCEPT
            // =================================

            if (type === "ACCEPT") {
              updateCallState("connecting");

              setError("");

              const pc = peerRef.current;

              if (!pc) {
                setError("Peer connection is unavailable.");
                return;
              }

              // Avoid creating multiple offers.
              if (offerInProgressRef.current) {
                console.warn("[CALL] Duplicate ACCEPT ignored.");
                return;
              }

              offerInProgressRef.current = true;

              try {
                const offer = await pc.createOffer();

                await pc.setLocalDescription(offer);

                sendSignal("OFFER", callId, {
                  type: offer.type,
                  sdp: offer.sdp,
                });
              } finally {
                offerInProgressRef.current = false;
              }

              return;
            }

            // =================================
            // REJECT
            // =================================

            if (type === "REJECT") {
              finishCallWithStatus(
                "rejected",
                "The other user rejected your call.",
              );

              return;
            }

            // =================================
            // BUSY
            // =================================

            if (type === "BUSY") {
              finishCallWithStatus("busy", "The other user is currently busy.");

              return;
            }

            // =================================
            // HANGUP
            // =================================

            if (type === "HANGUP") {
              finishCallWithStatus("ended", "The call has ended.");

              return;
            }

            // =================================
            // OFFER
            // =================================

            if (type === "OFFER") {
              const pc = peerRef.current;

              if (!pc) {
                console.error("[CALL] OFFER received without peer connection.");
                return;
              }

              await pc.setRemoteDescription(new RTCSessionDescription(payload));

              await flushPendingCandidates();

              const answer = await pc.createAnswer();

              await pc.setLocalDescription(answer);

              sendSignal("ANSWER", callId, {
                type: answer.type,
                sdp: answer.sdp,
              });

              return;
            }

            // =================================
            // ANSWER
            // =================================

            if (type === "ANSWER") {
              const pc = peerRef.current;

              if (!pc) return;

              await pc.setRemoteDescription(new RTCSessionDescription(payload));

              await flushPendingCandidates();

              updateCallState("connecting");

              setError("");

              return;
            }

            // =================================
            // ICE CANDIDATE
            // =================================

            if (type === "ICE_CANDIDATE") {
              const candidate = payload.candidate;

              if (!candidate) return;

              const pc = peerRef.current;

              if (!pc || !pc.remoteDescription) {
                pendingCandidatesRef.current.push(candidate);
              } else {
                await pc.addIceCandidate(new RTCIceCandidate(candidate));
              }
            }
          } catch (err) {
            console.error("[CALL] Signaling processing error:", err);

            setError(err.message || "Unable to process call signaling.");
          }
        });
      },

      onDisconnect: () => {
  if (disposed) return;

  console.warn("[CALL] WebSocket disconnected.");

  setConnected(false);

  if (callStateRef.current !== "idle") {
    finishCallWithStatus(
      "ended",
      "Call signaling disconnected. Please call again.",
    );
  }
},

      onStompError: (frame) => {
        console.error("[CALL] STOMP error:", frame.headers?.message);

        setError("Call signaling connection error.");
      },

      onWebSocketError: (event) => {
  console.error("[CALL] WebSocket error:", event);

  setConnected(false);

  if (callStateRef.current !== "idle") {
    finishCallWithStatus(
      "ended",
      "Call signaling connection was lost.",
    );
  }
},
    });

    clientRef.current = client;

    client.activate();

    return () => {
      disposed = true;

      client.deactivate();

      if (clientRef.current === client) {
        clientRef.current = null;
      }

      setConnected(false);

      resetCall();
    };
  }, [
    enabled,
    sendSignal,
    resetCall,
    flushPendingCandidates,
    finishCallWithStatus,
    updateCallState,
  ]);

  // =========================================
  // ATTACH STREAMS TO VIDEO ELEMENTS
  // =========================================

  useEffect(() => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStream;
    }

    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [localStream, remoteStream, callState]);

  // =========================================
  // RETURN
  // =========================================

  return {
    connected,
    callState,
    callType,
    incomingCall,

    localStream,
    remoteStream,

    localVideoRef,
    remoteVideoRef,

    isMuted,
    isCameraOff,
    isScreenSharing,

    error,

    startCall,
    acceptCall,
    rejectCall,
    endCall,

    toggleMute,
    toggleCamera,
    switchCamera,

    startScreenShare,
    stopScreenShare,

    isCallVisible: callState !== "idle",
  };
}
