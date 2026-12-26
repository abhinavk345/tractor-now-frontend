package com.sita.enterprises.TractorNow.dto.calling;

import lombok.Data;

import java.util.Map;

@Data
public class CallSignalRequest {

    private Long conversationId;

    private String callId;

    /*
     * Supported types:
     * INVITE, ACCEPT, REJECT, BUSY,
     * OFFER, ANSWER, ICE_CANDIDATE, HANGUP
     */
    private String type;

    /*
     * Contains WebRTC SDP or ICE candidate data.
     * May be null for events such as HANGUP.
     */
    private Map<String, Object> payload;
}