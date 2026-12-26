# TractorNow -- Project Information & Setup Guide

**Document purpose:** Keep the current project setup, implemented
functionality, run commands, and important integration notes in one
place.

**Current implementation baseline:** React + Vite frontend, Spring Boot
backend, MySQL database, farmer/ equipment-owner accounts, chat with
attachments and speech-to-text, and browser-based audio/video calling
using WebRTC with Spring WebSocket/STOMP signaling.

> This document describes the functionality and configuration
> established in the current development work. It does not assume that
> every planned TractorNow feature is already implemented. Confirm local
> property names, database credentials, and any additional modules
> against the actual project files before deployment.

------------------------------------------------------------------------

## 1. Project overview

TractorNow is an agriculture equipment discovery and booking platform.
Farmers can connect with equipment owners, discuss equipment/service
requirements, and use the chat system.

### Main application parts

  ----------------------------------------------------------------------------
  Part                    Technology              Responsibility
  ----------------------- ----------------------- ----------------------------
  Frontend                React, Vite,            User interface and
                          JavaScript, React       client-side interactions
                          Router                  

  Backend                 Java 17, Spring Boot    REST APIs, authentication,
                                                  business logic

  Database                MySQL                   Persistent application data

  Security                Spring Security, JWT    Authenticated API access

  ORM                     Spring Data JPA /       Database entity mapping and
                          Hibernate               repository access

  Real-time chat calling  Spring WebSocket, STOMP Authenticated call event
  signaling                                       exchange

  Audio/video media       Browser WebRTC APIs     Peer-to-peer audio/video

  Attachments             React file upload +     Chat
                          backend API             image/audio/video/document
                                                  handling as supported by
                                                  backend

  Speech-to-text          Browser                 Voice typing in the chat
                          SpeechRecognition API   composer
  ----------------------------------------------------------------------------

------------------------------------------------------------------------

## 2. Current major functionality

### 2.1 User accounts and authentication

The project has farmer and equipment-owner roles. The frontend reads the
logged-in user information from browser local storage and uses the JWT
access token for authenticated API requests.

Known frontend conventions:

-   JWT token key: `token`
-   User information key: `user`
-   The chat pages read `user.id` from the stored user object.
-   The frontend API base URL is configured with `VITE_API_BASE_URL`.
-   The backend JWT access token includes the user ID as the subject,
    plus role and token type claims.
-   REST requests use the bearer token through the existing Axios
    service.

**Security note:** Never commit real JWT secrets, database passwords,
OAuth secrets, SMTP passwords, or TURN credentials to source control.

### 2.2 Farmer chat

Frontend page:

`src/pages/farmer/Chat.jsx`

The farmer chat page currently supports:

-   Loading the farmer's conversations.
-   Opening a conversation from the conversation list.
-   Opening a conversation selected by the `conversationId` URL query
    parameter.
-   Loading messages for the selected conversation.
-   Displaying sent and received messages.
-   Showing message timestamps and basic sent/read indicators where
    returned by the API.
-   Sending text messages.
-   Selecting and sending an attachment with an optional text message.
-   Previewing image attachments.
-   Playing audio attachments.
-   Playing video attachments.
-   Opening other supported attachment links.
-   Removing a selected file before sending.
-   Speech-to-text / voice typing in English (India) and Hindi (India).
-   Scrolling to the latest message.
-   Farmer navigation to home, search, bookings, chat, and profile.
-   Audio and video call initiation from the conversation header.

### 2.3 Equipment-owner chat

Frontend page:

`src/pages/owner/OwnerChat.jsx`

The owner page supports the equivalent chat workflow:

-   Loading owner conversations.
-   Selecting a farmer conversation.
-   Loading and displaying messages.
-   Sending text messages.
-   Sending attachments with optional text.
-   Image, audio, and video previews.
-   Removing a selected attachment.
-   Speech-to-text in English (India) and Hindi (India).
-   Scrolling to the latest message.
-   Audio and video call initiation.

### 2.4 Chat attachment behavior

The chat pages currently:

-   Accept image, audio, and video files through the file picker.
-   Enforce a 50 MB maximum file size in the browser UI.
-   Send attachments through `sendAttachment(...)` in `ChatService`.
-   Send text-only messages through `sendMessage(...)`.
-   Allow a text caption with an attachment.
-   Resolve relative attachment paths against the backend origin.
-   Open image attachments in a new browser tab when clicked.

The browser-side file validation is a user-experience check, not a
security boundary. The backend must independently validate file size,
content type, file signature, filename, storage location, and
authorization.

### 2.5 Speech-to-text

The chat pages use:

-   `window.SpeechRecognition`, or
-   `window.webkitSpeechRecognition`

Supported language selections in the current UI:

-   `en-IN` -- English (India)
-   `hi-IN` -- Hindi (India)

Speech recognition depends on browser support and may require a secure
context. Google Chrome is the recommended development browser for this
implementation.

### 2.6 Audio/video calling

The current calling implementation uses:

-   `@stomp/stompjs` for STOMP over WebSocket.
-   Spring WebSocket message broker for signaling.
-   JWT authentication in the STOMP `CONNECT` frame.
-   Browser `getUserMedia()` for microphone/camera access.
-   `RTCPeerConnection` for WebRTC.
-   Public Google STUN servers for initial connectivity testing.
-   A shared calling hook used by both farmer and owner chat pages.
-   A reusable call panel for incoming and active call UI.

Current call events:

  Event             Meaning
  ----------------- ----------------------------------------
  `INVITE`          Start an incoming call invitation
  `ACCEPT`          Accept an invitation
  `REJECT`          Reject an invitation
  `BUSY`            Notify caller that recipient is busy
  `OFFER`           Send WebRTC session description offer
  `ANSWER`          Send WebRTC session description answer
  `ICE_CANDIDATE`   Exchange ICE network candidates
  `HANGUP`          End the call

Current signaling destinations:

  Purpose                              Destination
  ------------------------------------ ---------------------
  WebSocket endpoint                   `/ws`
  Client-to-server STOMP destination   `/app/calls.signal`
  Server-to-user subscription          `/user/queue/calls`

The backend derives the sender ID from the authenticated WebSocket
principal and resolves the other participant using the conversation's
farmer and owner IDs. The client does not choose an arbitrary recipient
ID.

**Current limitation:** Public STUN is suitable for development testing
but does not guarantee connectivity across all NAT/firewall
combinations. Production deployment needs a TURN server (for example,
coturn or a managed TURN provider), secure TURN credentials, and
HTTPS/WSS. The current signaling relay should also be hardened with
call-state validation, call expiry, duplicate invitation handling, rate
limits, and authorization tests before public deployment.

------------------------------------------------------------------------

## 3. Frontend project structure

The following are the key files added or used in the current
chat/calling work. Other folders may exist in the project.

``` text
frontend/
├── src/
│   ├── components/
│   │   └── chat/
│   │       ├── CallPanel.jsx
│   │       └── CallPanel.css
│   ├── context/
│   │   └── LanguageContext.jsx
│   ├── hooks/
│   │   └── useWebRTCCall.js
│   ├── pages/
│   │   ├── farmer/
│   │   │   ├── Chat.jsx
│   │   │   └── Chat.css
│   │   └── owner/
│   │       ├── OwnerChat.jsx
│   │       └── OwnerChat.css
│   └── services/
│       └── ChatService.js
├── .env
├── package.json
└── vite.config.js
```

### Important frontend files

  -------------------------------------------------------------------------
  File                                  Purpose
  ------------------------------------- -----------------------------------
  `src/pages/farmer/Chat.jsx`           Farmer conversation list, messages,
                                        attachments, voice typing, call
                                        controls

  `src/pages/owner/OwnerChat.jsx`       Owner conversation list, messages,
                                        attachments, voice typing, call
                                        controls

  `src/services/ChatService.js`         Existing Axios functions for chat
                                        conversations, messages, and
                                        attachments

  `src/hooks/useWebRTCCall.js`          Shared WebRTC and STOMP calling
                                        logic

  `src/components/chat/CallPanel.jsx`   Incoming call and active call UI

  `src/components/chat/CallPanel.css`   Calling overlay and media display
                                        styles

  `src/context/LanguageContext.jsx`     Existing language context used by
                                        farmer chat
  -------------------------------------------------------------------------

### Frontend dependencies

The calling implementation added:

``` bash
npm install @stomp/stompjs
```

WebRTC itself is provided by modern browsers; no separate npm WebRTC
package is required for this implementation.

Other dependencies are those already present in the project's
`package.json`. Do not replace the package manifest with this list; use
the actual manifest as the source of truth.

------------------------------------------------------------------------

## 4. Backend project structure

Backend Java package:

`com.sita.enterprises.TractorNow`

Key files used or added for WebSocket calling:

``` text
backend/
└── src/
    └── main/
        ├── java/
        │   └── com/sita/enterprises/TractorNow/
        │       ├── config/
        │       │   └── WebSocketConfig.java
        │       ├── controller/
        │       │   └── CallSignalController.java
        │       ├── dto/
        │       │   └── CallSignalRequest.java
        │       ├── entity/
        │       │   └── Conversation.java
        │       ├── repository/
        │       │   └── ConversationRepository.java
        │       ├── security/
        │       │   └── StompAuthInterceptor.java
        │       └── service/
        │           └── JwtService.java
        └── resources/
            └── application.properties
```

### Backend responsibilities

  -----------------------------------------------------------------------
  Component                           Responsibility
  ----------------------------------- -----------------------------------
  `WebSocketConfig`                   Enables STOMP message broker,
                                      registers `/ws`, configures
                                      application and user destinations

  `StompAuthInterceptor`              Validates JWT on STOMP `CONNECT`
                                      and attaches authenticated
                                      principal

  `CallSignalRequest`                 Request DTO containing conversation
                                      ID, call ID, event type, and
                                      optional payload

  `CallSignalController`              Validates the request, verifies
                                      conversation membership, determines
                                      the other participant, relays the
                                      event

  `Conversation`                      Holds farmer and owner participants
                                      for a conversation

  `ConversationRepository`            Loads conversation data from the
                                      database

  `JwtService`                        Validates the access token and
                                      reads claims
  -----------------------------------------------------------------------

### STOMP authentication

The WebSocket handshake endpoint is permitted through the HTTP security
configuration because the browser's native WebSocket handshake does not
conveniently send the application's bearer token as a normal
Authorization header.

Authentication is performed at STOMP `CONNECT` instead:

``` text
Authorization: Bearer <JWT_ACCESS_TOKEN>
```

The interceptor checks the access token type and claims. The
authenticated principal is then used by the signaling controller.

Keep the REST chat APIs authenticated. Do not make `/api/chat/**` public
just to make WebSocket work.

------------------------------------------------------------------------

## 5. Database information

The application uses MySQL with Spring Data JPA/Hibernate.

The chat/call functionality relies on the existing conversation
relationship:

-   A conversation has an ID.
-   A conversation has a farmer participant.
-   A conversation has an equipment-owner participant.
-   Messages belong to a conversation and have a sender.
-   Attachment metadata/path is returned to the frontend by the existing
    chat API.

The calling signaling implementation uses the conversation record to
authorize the two participants. It does not require a separate call
table for the current signaling relay.

### Database setup

1.  Install and start MySQL Server.
2.  Create the database configured in the backend's
    `spring.datasource.url`.
3.  Set the database username and password in local
    configuration/environment variables.
4.  Start the backend and allow JPA to apply the project's configured
    schema strategy, if that is how the project is configured.
5.  Confirm that the application's user, conversation, and message
    tables exist.

Example database creation (change the database name if the project uses
another name):

``` sql
CREATE DATABASE tractornow;
```

Example connection configuration (adapt to the actual project values):

``` properties
spring.datasource.url=jdbc:mysql://localhost:3306/tractornow
spring.datasource.username=${DB_USERNAME}
spring.datasource.password=${DB_PASSWORD}
```

Do not blindly replace the current `application.properties` or
`application.yml`. Preserve all existing configuration, including JWT,
mail, OAuth, file storage, and other integrations.

### Useful database checks

Use the actual table and column names from the entity mappings. Do not
assume that Hibernate's generated names match these illustrative
examples.

``` sql
SHOW DATABASES;
USE tractornow;
SHOW TABLES;
```

To inspect the actual schema:

``` sql
DESCRIBE users;
```

If the project uses another user table name, inspect that mapped table
instead.

------------------------------------------------------------------------

## 6. Environment configuration

### Frontend `.env`

For local development, the frontend needs the backend REST API URL and
WebSocket URL.

Example:

``` env
VITE_API_BASE_URL=http://localhost:8080/api
VITE_WS_URL=ws://localhost:8080/ws
```

The current chat pages derive the backend origin from
`VITE_API_BASE_URL` for relative attachment URLs.

For an HTTPS/ngrok frontend and backend, use the backend's secure public
URLs:

``` env
VITE_API_BASE_URL=https://YOUR-BACKEND-DOMAIN/api
VITE_WS_URL=wss://YOUR-BACKEND-DOMAIN/ws
```

Replace the placeholder with the actual backend tunnel/domain. Do not
use `ws://` from an HTTPS page; browsers will generally block
mixed-content WebSocket connections.

After changing a Vite `.env` file, restart the Vite development server.

### Backend configuration

Check the actual backend configuration for:

-   MySQL URL, username, and password.
-   JWT signing secret and token expiry.
-   CORS allowed frontend origins.
-   WebSocket allowed origin patterns.
-   File upload/storage directory and maximum size.
-   Mail/OTP configuration if authentication flows use email.
-   OAuth configuration if Google login is enabled.
-   Server port.

Use environment variables or a secrets manager for credentials. Do not
publish secrets in `info.md`.

------------------------------------------------------------------------

## 7. How to start the complete application

Start the services in this order.

### Step 1 -- Start MySQL

Start the MySQL service using the operating system's service manager or
your installed MySQL application.

Verify that the database is reachable and the configured database
exists.

### Step 2 -- Start Spring Boot backend

Open a terminal in the backend project directory (the directory
containing `pom.xml`).

Windows:

``` bash
mvnw.cmd spring-boot:run
```

If the Maven wrapper is not present:

``` bash
mvn spring-boot:run
```

Or open the backend project in IntelliJ IDEA and run the main Spring
Boot application class.

Expected local backend base URL:

``` text
http://localhost:8080
```

The WebSocket endpoint is:

``` text
ws://localhost:8080/ws
```

Wait until the Spring Boot application reports that it has started
successfully.

### Step 3 -- Start React/Vite frontend

Open another terminal in the frontend directory (the directory
containing `package.json`).

Install dependencies when setting up a fresh checkout:

``` bash
npm install
```

Start Vite:

``` bash
npm run dev
```

Open the local URL printed by Vite, commonly:

``` text
http://localhost:5173
```

### Step 4 -- Log in and test

1.  Log in using a farmer account in one browser.
2.  Log in using an equipment-owner account in a separate browser
    profile or incognito window.
3.  Open the same conversation from both accounts.
4.  Confirm that text messages work in both directions.
5.  Test an attachment.
6.  Test voice typing.
7.  Test an audio call.
8.  Test a video call.
9.  Test accept, reject, mute, camera toggle, and hang-up.

Use two separate browser sessions so each session can have a different
logged-in user.

------------------------------------------------------------------------

## 8. Local calling test checklist

  Test                          Expected result
  ----------------------------- ------------------------------------------
  Farmer opens chat             Farmer conversations load
  Owner opens chat              Owner conversations load
  Both open same conversation   Both are authorized participants
  WebSocket connects            Calling UI buttons become enabled
  Farmer starts audio call      Owner receives incoming call
  Owner accepts                 WebRTC offer/answer exchange begins
  Audio connection succeeds     Both users can hear each other
  Farmer starts video call      Owner receives video-call invitation
  Owner accepts video call      Remote video is displayed
  Mute                          Local audio track is disabled
  Camera off                    Local video track is disabled
  Reject                        Caller receives rejection
  Hang up                       Other participant receives hang-up event
  Owner initiates call          Farmer receives incoming call

Browser permissions must allow microphone and camera access.
`getUserMedia()` requires a secure context: localhost is accepted for
local development; deployed environments should use HTTPS.

------------------------------------------------------------------------

## 9. Troubleshooting

### Backend does not start

-   Check the first meaningful exception in the backend console.
-   Verify MySQL is running.
-   Verify database name, username, and password.
-   Check that the configured port is not already occupied.
-   Check Maven dependency resolution and Java version.
-   Confirm that the WebSocket starter dependency is present.

### Frontend cannot call backend APIs

-   Check `VITE_API_BASE_URL`.
-   Confirm Spring Boot is running.
-   Check CORS configuration.
-   Check the browser Network tab for the failing request and response.
-   Confirm the JWT token is present and not expired.

### WebSocket does not connect

-   Check `VITE_WS_URL`.
-   Local development should use `ws://localhost:8080/ws`.
-   HTTPS deployments should use `wss://.../ws`.
-   Check that `/ws` is permitted for the handshake in Spring Security.
-   Check WebSocket allowed-origin patterns.
-   Check the STOMP `CONNECT` frame includes
    `Authorization: Bearer <token>`.
-   Check backend logs for JWT validation or STOMP errors.

### Incoming call does not appear

-   Both users must be logged in and connected to STOMP.
-   Both users must open the same conversation.
-   Confirm the event is published to `/app/calls.signal`.
-   Confirm the recipient subscribes to `/user/queue/calls`.
-   Confirm the authenticated principal name is the user's numeric ID.
-   Check the conversation participant IDs.

### Microphone or camera does not work

-   Grant browser microphone/camera permissions.
-   Use localhost or HTTPS.
-   Check whether another application is using the device.
-   Check browser console errors from `getUserMedia()`.
-   Confirm that the selected call type is `audio` or `video`.

### Call connects on one network but not another

-   Public STUN servers do not solve every NAT/firewall configuration.
-   Configure a TURN server and provide valid credentials through a
    secure configuration mechanism.
-   Test from separate networks, such as home Wi-Fi and mobile data.

### Attachments do not display

-   Check the attachment URL returned by the backend.
-   Check that relative paths resolve against the correct backend
    origin.
-   Check backend static-resource or download endpoint configuration.
-   Check file permissions and storage directory.
-   Check browser Network tab for 401, 403, 404, or CORS errors.

------------------------------------------------------------------------

## 10. Important implementation and security notes

Before production deployment:

1.  **TURN:** Configure a TURN server and short-lived credentials. Do
    not rely only on public STUN.
2.  **Call authorization:** Validate call state and call ID on every
    event. Confirm that the event belongs to the active call and both
    participants.
3.  **Call lifecycle:** Add invitation timeout, busy-state handling,
    duplicate-call prevention, disconnect cleanup, and recovery after
    WebSocket reconnect.
4.  **WebSocket security:** Validate JWT expiry and role, enforce origin
    restrictions, and rate-limit signaling events.
5.  **Attachment security:** Validate uploaded file content, size,
    extension, storage path, and access permissions on the backend.
6.  **Secrets:** Keep JWT, database, OAuth, SMTP, and TURN secrets
    outside Git.
7.  **HTTPS:** Use HTTPS for the deployed UI and WSS for signaling.
8.  **Logging:** Avoid logging JWT values, passwords, private SDP
    details, or sensitive user data.
9.  **Database backups:** Back up MySQL before schema migrations or
    production updates.
10. **Testing:** Add automated tests for participant authorization,
    signaling events, call lifecycle, and attachment access.

------------------------------------------------------------------------

## 11. Current status and next work

### Implemented in the current development baseline

-   [x] React/Vite frontend.
-   [x] Spring Boot backend.
-   [x] MySQL/JPA persistence.
-   [x] Farmer and equipment-owner chat pages.
-   [x] Conversation list and message loading.
-   [x] Text messaging.
-   [x] Chat attachment upload and previews.
-   [x] Browser speech-to-text in English (India) and Hindi (India).
-   [x] WebSocket/STOMP endpoint.
-   [x] JWT authentication during STOMP connection.
-   [x] Conversation participant authorization for relayed call signals.
-   [x] Audio/video call invitation and signaling events.
-   [x] WebRTC peer connection using public STUN for initial tests.
-   [x] Shared call hook and call panel integrated into both chat pages.
-   [x] Local calling test reported as working by the developer.

### Recommended next improvements

-   [ ] Configure TURN for reliable real-world connectivity.
-   [ ] Add robust call-state management and invitation timeout.
-   [ ] Add missed-call and call-history records if required.
-   [ ] Add incoming-call ringtone and notification behavior.
-   [ ] Improve mobile/responsive call layout.
-   [ ] Add reconnect handling and cleanup for browser refresh/network
    loss.
-   [ ] Add automated backend and frontend tests for calls.
-   [ ] Review WebSocket authorization, rate limits, and production
    CORS/origin rules.
-   [ ] Verify attachment validation and storage security.
-   [ ] Create deployment configuration and operational backups.

------------------------------------------------------------------------

## 12. Quick command reference

  Task                                   Command
  -------------------------------------- -------------------------------
  Install frontend dependencies          `npm install`
  Add STOMP client                       `npm install @stomp/stompjs`
  Start frontend                         `npm run dev`
  Start backend with wrapper (Windows)   `mvnw.cmd spring-boot:run`
  Start backend with Maven               `mvn spring-boot:run`
  Create MySQL database (example)        `CREATE DATABASE tractornow;`
  Local REST API base                    `http://localhost:8080/api`
  Local frontend                         `http://localhost:5173`
  Local WebSocket endpoint               `ws://localhost:8080/ws`
  STOMP send destination                 `/app/calls.signal`
  STOMP receive destination              `/user/queue/calls`

------------------------------------------------------------------------

## 13. Project maintenance notes

-   Keep this document updated whenever a major feature, dependency,
    environment variable, API endpoint, or database entity changes.
-   Keep a separate `.env.example` containing placeholder values only.
-   Do not put real credentials or production tokens in this file.
-   Before modifying chat pages, preserve the existing text messaging,
    attachment, and speech-to-text flows.
-   Re-test both farmer-to-owner and owner-to-farmer flows after changes
    to the shared calling hook.
-   Treat the actual source code and application configuration as
    authoritative if this guide and the implementation differ.
