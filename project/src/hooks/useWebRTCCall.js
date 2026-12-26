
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

export default function useWebRTCCall({ conversationId }) {
  const clientRef = useRef(null);
  const peerRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const pendingCandidatesRef = useRef([]);

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);

  const [connected, setConnected] = useState(false);
  const [callState, setCallState] = useState("idle");
  const [callType, setCallType] = useState("audio");
  const [incomingCall, setIncomingCall] = useState(null);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [error, setError] = useState("");

  const sendSignal = useCallback((type, callId, payload = {}) => {
    const client = clientRef.current;

    if (!client?.connected) {
      setError("Call signaling is not connected. Please try again.");
      return false;
    }

    client.publish({
      destination: "/app/calls.signal",
      body: JSON.stringify({
        conversationId,
        callId,
        type,
        payload,
      }),
    });

    return true;
  }, [conversationId]);

  const stopMedia = useCallback(() => {
    localStreamRef.current?.getTracks().forEach(track => track.stop());

    peerRef.current?.close();

    peerRef.current = null;
    localStreamRef.current = null;
    remoteStreamRef.current = null;
    pendingCandidatesRef.current = [];

    setLocalStream(null);
    setRemoteStream(null);
    setIsMuted(false);
    setIsCameraOff(false);
  }, []);

  const resetCall = useCallback(() => {
    stopMedia();
    setIncomingCall(null);
    setCallState("idle");
    setError("");
  }, [stopMedia]);

  const getMedia = useCallback(async (type) => {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: type === "video",
    });

    localStreamRef.current = stream;
    setLocalStream(stream);

    return stream;
  }, []);

  const flushPendingCandidates = useCallback(async () => {
    const pc = peerRef.current;

    if (!pc?.remoteDescription) return;

    const candidates = [...pendingCandidatesRef.current];
    pendingCandidatesRef.current = [];

    for (const candidate of candidates) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        console.error("Unable to add queued ICE candidate:", err);
      }
    }
  }, []);

  const createPeerConnection = useCallback((callId) => {
    if (peerRef.current) return peerRef.current;

    const pc = new RTCPeerConnection(ICE_SERVERS);
    peerRef.current = pc;

    const remote = new MediaStream();
    remoteStreamRef.current = remote;
    setRemoteStream(remote);

    localStreamRef.current?.getTracks().forEach(track => {
      pc.addTrack(track, localStreamRef.current);
    });

    pc.ontrack = (event) => {
      event.streams[0]?.getTracks().forEach(track => {
        if (!remote.getTracks().some(t => t.id === track.id)) {
          remote.addTrack(track);
        }
      });

      setRemoteStream(remote);
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendSignal("ICE_CANDIDATE", callId, {
          candidate: event.candidate.toJSON(),
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") {
        setCallState("connected");
        setError("");
      }

      if (
        pc.connectionState === "failed" ||
        pc.connectionState === "disconnected"
      ) {
        setError("Connection interrupted. Check your network.");
      }
    };

    return pc;
  }, [sendSignal]);

  const startCall = useCallback(async (type = "audio") => {
    if (callState !== "idle") return;

    try {
      setError("");
      setCallType(type);
      setCallState("calling");

      const stream = await getMedia(type);
      const callId = crypto.randomUUID();
      activeCallIdRef.current = callId;
      createPeerConnection(callId);

      sendSignal("INVITE", callId, {
        callType: type,
      });

    } catch (err) {
      console.error("Unable to start call:", err);
      setError(err.message || "Unable to access microphone or camera.");
      resetCall();
    }
  }, [
    callState,
    getMedia,
    createPeerConnection,
    sendSignal,
    resetCall,
  ]);

  const acceptCall = useCallback(async () => {
    if (!incomingCall) return;

    try {
      setError("");

      const { callId, payload } = incomingCall;
      const type = payload?.callType === "video" ? "video" : "audio";

      setCallType(type);
      setCallState("connecting");

      await getMedia(type);
      createPeerConnection(callId);

      sendSignal("ACCEPT", callId);
      setIncomingCall(null);

    } catch (err) {
      console.error("Unable to accept call:", err);
      setError(err.message || "Unable to access microphone or camera.");
      resetCall();
    }
  }, [
    incomingCall,
    getMedia,
    createPeerConnection,
    sendSignal,
    resetCall,
  ]);

  const rejectCall = useCallback(() => {
    if (incomingCall) {
      sendSignal("REJECT", incomingCall.callId);
    }

    resetCall();
  }, [incomingCall, sendSignal, resetCall]);

  const endCall = useCallback(() => {
    const pc = peerRef.current;
    const callId = incomingCall?.callId || activeCallIdRef.current;

    if (callId) {
      sendSignal("HANGUP", callId);
    }

    activeCallIdRef.current = null;
    resetCall();
  }, [incomingCall, sendSignal, resetCall]);

  const activeCallIdRef = useRef(null);

  const toggleMute = useCallback(() => {
    const tracks = localStreamRef.current?.getAudioTracks() || [];
    if (!tracks.length) return;

    const nextMuted = !isMuted;
    tracks.forEach(track => {
      track.enabled = !nextMuted;
    });

    setIsMuted(nextMuted);
  }, [isMuted]);

  const toggleCamera = useCallback(() => {
    const tracks = localStreamRef.current?.getVideoTracks() || [];
    if (!tracks.length) return;

    const nextOff = !isCameraOff;
    tracks.forEach(track => {
      track.enabled = !nextOff;
    });

    setIsCameraOff(nextOff);
  }, [isCameraOff]);

  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!token || !conversationId) return;

    const client = new Client({
      brokerURL: WS_URL,
      connectHeaders: {
        Authorization: `Bearer ${token}`,
      },
      reconnectDelay: 5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,

      onConnect: () => {
        setConnected(true);

        client.subscribe("/user/queue/calls", async (message) => {
          try {
            const event = JSON.parse(message.body);

            if (
              Number(event.conversationId) !== Number(conversationId)
            ) {
              return;
            }

            const { type, callId, payload = {} } = event;

            if (type === "INVITE") {
              if (callStateRef.current !== "idle") {
                sendSignal("BUSY", callId);
                return;
              }

              activeCallIdRef.current = callId;
              setCallType(payload.callType === "video" ? "video" : "audio");
              setIncomingCall(event);
              setCallState("ringing");
              return;
            }

            if (callId !== activeCallIdRef.current) return;

            if (type === "ACCEPT") {
              setCallState("connecting");

              const pc = peerRef.current;
              if (!pc) return;

              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);

              sendSignal("OFFER", callId, {
                type: offer.type,
                sdp: offer.sdp,
              });
              return;
            }

            if (type === "REJECT" || type === "BUSY" || type === "HANGUP") {
              resetCall();
              return;
            }

            if (type === "OFFER") {
              const pc = peerRef.current;
              if (!pc) return;

              await pc.setRemoteDescription(
                new RTCSessionDescription(payload)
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

            if (type === "ANSWER") {
              const pc = peerRef.current;
              if (!pc) return;

              await pc.setRemoteDescription(
                new RTCSessionDescription(payload)
              );

              await flushPendingCandidates();
              setCallState("connecting");
              return;
            }

            if (type === "ICE_CANDIDATE") {
              const candidate = payload.candidate;
              if (!candidate) return;

              const pc = peerRef.current;

              if (!pc || !pc.remoteDescription) {
                pendingCandidatesRef.current.push(candidate);
              } else {
                await pc.addIceCandidate(
                  new RTCIceCandidate(candidate)
                );
              }
            }
          } catch (err) {
            console.error("Call signaling error:", err);
            setError("Unable to process call signaling event.");
          }
        });
      },

      onDisconnect: () => setConnected(false),

      onStompError: (frame) => {
        console.error("STOMP error:", frame.headers?.message);
        setError("Call signaling connection error.");
      },

      onWebSocketError: (event) => {
        console.error("WebSocket error:", event);
        setConnected(false);
      },
    });

    clientRef.current = client;
    client.activate();

    return () => {
      client.deactivate();
      clientRef.current = null;
      setConnected(false);
      stopMedia();
    };
  }, [
    conversationId,
    sendSignal,
    resetCall,
    flushPendingCandidates,
    stopMedia,
  ]);

  const callStateRef = useRef(callState);

  useEffect(() => {
    callStateRef.current = callState;
  }, [callState]);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }

    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [localStream, remoteStream]);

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
    error,
    startCall,
    acceptCall,
    rejectCall,
    endCall,
    toggleMute,
    toggleCamera,
  };
}
