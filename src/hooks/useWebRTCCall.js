
import { useCallback, useEffect, useRef, useState } from "react";
import { Client } from "@stomp/stompjs";

const WS_URL =
  import.meta.env.VITE_WS_URL || "ws://localhost:8080/ws";

const ICE_SERVERS = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

const TERMINAL_STATES = ["busy", "rejected", "ended"];

export default function useWebRTCCall({ enabled }) {
  const clientRef = useRef(null);
  const peerRef = useRef(null);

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
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((track) => {
        track.onended = null;
        track.stop();
      });
    }

    screenStreamRef.current = null;

    localStreamRef.current?.getTracks().forEach((track) => {
      track.stop();
    });

    peerRef.current?.close();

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

      setError(message);
    },
    [stopMedia, updateCallState],
  );

  // =========================================
  // GET MEDIA
  // =========================================

  const getMedia = useCallback(async (type) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error(
        "Camera and microphone access is not supported.",
      );
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: type === "video",
    });

    localStreamRef.current = stream;

    cameraTrackRef.current =
      stream.getVideoTracks()[0] || null;

    setLocalStream(stream);

    return stream;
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

      const cameras = devices.filter(
        (device) => device.kind === "videoinput",
      );

      if (cameras.length < 2) {
        setError("No alternative camera found.");
        return;
      }

      const currentTrack = cameraTrackRef.current;
      const currentDeviceId = currentTrack?.getSettings()?.deviceId;

      const currentIndex = cameras.findIndex(
        (camera) => camera.deviceId === currentDeviceId,
      );

      const nextCamera =
        cameras[(currentIndex + 1) % cameras.length];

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

      setError(
        "Unable to restore camera after screen sharing.",
      );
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
        throw new Error(
          "Screen sharing is not supported by this browser.",
        );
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
        await pc.addIceCandidate(
          new RTCIceCandidate(candidate),
        );
      } catch (err) {
        console.error("[CALL] ICE candidate error:", err);
      }
    }
  }, []);

  // =========================================
  // CREATE PEER CONNECTION
  // =========================================

  const createPeerConnection = useCallback(() => {
    if (peerRef.current) {
      return peerRef.current;
    }

    const pc = new RTCPeerConnection(ICE_SERVERS);

    peerRef.current = pc;

    const remote = new MediaStream();

    remoteStreamRef.current = remote;

    setRemoteStream(remote);

    localStreamRef.current?.getTracks().forEach((track) => {
      pc.addTrack(track, localStreamRef.current);
    });

    pc.ontrack = (event) => {
      const streams = event.streams?.[0];

      if (streams) {
        streams.getTracks().forEach((track) => {
          if (
            !remote.getTracks().some(
              (existing) => existing.id === track.id,
            )
          ) {
            remote.addTrack(track);
          }
        });
      } else if (
        event.track &&
        !remote.getTracks().some(
          (existing) => existing.id === event.track.id,
        )
      ) {
        remote.addTrack(event.track);
      }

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

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") {
        updateCallState("connected");
        setError("");
      }

      if (pc.connectionState === "failed") {
        setError("Connection failed. Check your network.");
      }

      if (pc.connectionState === "disconnected") {
        setError("Connection interrupted.");
      }
    };

    return pc;
  }, [sendSignal, updateCallState]);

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

        const sent = sendSignal(
          "INVITE",
          callId,
          { callType: type },
        );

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

    // Prevent multiple clicks or duplicate acceptance.
    if (callStateRef.current !== "ringing") {
      console.warn(
        "[CALL] Accept ignored. Current state:",
        callStateRef.current,
      );
      return;
    }

    const { callId, payload, conversationId } = incomingCall;

    try {
      setError("");

      // Reserve the call before requesting media.
      updateCallState("connecting");

      activeCallIdRef.current = callId;
      activeConversationIdRef.current = conversationId;

      const type =
        payload?.callType === "video" ? "video" : "audio";

      setCallType(type);

      console.log("[CALL] Accepting incoming call:", {
        callId,
        conversationId,
      });

      await getMedia(type);

      createPeerConnection();

      const sent = sendSignal("ACCEPT", callId);

      if (!sent) {
        resetCall();
        return;
      }

      setIncomingCall(null);
    } catch (err) {
      console.error("[CALL] Accept call error:", err);

      setError(err.message || "Unable to accept the call.");

      resetCall();
    }
  }, [
    incomingCall,
    getMedia,
    createPeerConnection,
    sendSignal,
    resetCall,
    updateCallState,
  ]);

  // =========================================
  // REJECT INCOMING CALL
  // =========================================

  const rejectCall = useCallback(() => {
    if (!incomingCall) return;

    const { callId, conversationId } = incomingCall;

    sendSignal(
      "REJECT",
      callId,
      {},
      conversationId,
    );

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
    const tracks =
      localStreamRef.current?.getAudioTracks() || [];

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
    const tracks =
      localStreamRef.current?.getVideoTracks() || [];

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

        client.subscribe(
          "/user/queue/calls",
          async (message) => {
            try {
              const event = JSON.parse(message.body);

              const {
                conversationId,
                callId,
                type,
                payload = {},
              } = event;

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
                const currentCallId =
                  activeCallIdRef.current;

                const currentConversationId =
                  activeConversationIdRef.current;

                const currentState =
                  callStateRef.current;

                const inviteKey =
                  `${conversationId}:${callId}`;

                // Ignore duplicate delivery for this call.
                if (
                  handledInvitesRef.current.has(inviteKey)
                ) {
                  console.warn(
                    "[CALL] Duplicate INVITE ignored:",
                    inviteKey,
                  );
                  return;
                }

                // Ignore the same currently active call.
                if (
                  currentCallId &&
                  String(currentCallId) === String(callId) &&
                  Number(currentConversationId) ===
                    Number(conversationId)
                ) {
                  handledInvitesRef.current.add(inviteKey);

                  console.warn(
                    "[CALL] Active INVITE ignored:",
                    callId,
                  );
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
    inviteKey,
    handledBefore: handledInvitesRef.current.has(inviteKey),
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
                  const firstKey =
                    handledInvitesRef.current.values().next().value;

                  handledInvitesRef.current.delete(firstKey);
                }

                activeCallIdRef.current = callId;
                activeConversationIdRef.current = conversationId;

                setCallType(
                  payload.callType === "video"
                    ? "video"
                    : "audio",
                );

                setIncomingCall(event);

                updateCallState("ringing");

                console.log(
                  "[CALL] Incoming invitation registered:",
                  {
                    callId,
                    conversationId,
                  },
                );

                return;
              }

              // =================================
              // IGNORE UNRELATED CALLS
              // =================================

              if (
                String(callId) !==
                  String(activeCallIdRef.current) ||
                Number(conversationId) !==
                  Number(activeConversationIdRef.current)
              ) {
                console.warn(
                  "[CALL] Ignoring unrelated signal:",
                  {
                    type,
                    callId,
                    activeCallId: activeCallIdRef.current,
                  },
                );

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
                  console.warn(
                    "[CALL] Duplicate ACCEPT ignored.",
                  );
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
                finishCallWithStatus(
                  "busy",
                  "The other user is currently busy.",
                );

                return;
              }

              // =================================
              // HANGUP
              // =================================

              if (type === "HANGUP") {
                finishCallWithStatus(
                  "ended",
                  "The call has ended.",
                );

                return;
              }

              // =================================
              // OFFER
              // =================================

              if (type === "OFFER") {
                const pc = peerRef.current;

                if (!pc) {
                  console.error(
                    "[CALL] OFFER received without peer connection.",
                  );
                  return;
                }

                await pc.setRemoteDescription(
                  new RTCSessionDescription(payload),
                );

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

                await pc.setRemoteDescription(
                  new RTCSessionDescription(payload),
                );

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
                  await pc.addIceCandidate(
                    new RTCIceCandidate(candidate),
                  );
                }
              }
            } catch (err) {
              console.error(
                "[CALL] Signaling processing error:",
                err,
              );

              setError(
                err.message ||
                  "Unable to process call signaling.",
              );
            }
          },
        );
      },

      onDisconnect: () => {
        if (disposed) return;

        console.warn("[CALL] WebSocket disconnected.");

        setConnected(false);
      },

      onStompError: (frame) => {
        console.error(
          "[CALL] STOMP error:",
          frame.headers?.message,
        );

        setError("Call signaling connection error.");
      },

      onWebSocketError: (event) => {
        console.error("[CALL] WebSocket error:", event);

        setConnected(false);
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
