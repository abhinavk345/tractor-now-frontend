GOOGLE_CLIENT_ID is the OAuth 2.0 Client ID generated from the Google Cloud Console. You need it to enable Google Login in your TractorNow React + Spring Boot application.
Step 1: Create a Google Client ID
1. Open the Google Cloud Console.
2. Sign in with your Google account.
3. Create a project, for example, TractorNow (or select your existing project).
4. Open Google Auth Platform and configure the consent screen:
    - App name: TractorNow
    - User support email: your email
    - Audience: choose External if users outside your organization will log in.
    - Add your email as a test user if the app is in Testing mode.
5. Go to Google Auth Platform → Clients.
6. Click Create Client.
7. Select Web application.
8. Add these authorized JavaScript origins for local development:
    - http://localhost:5173
    - http://localhost:3000 (only if you use this port too).
9. Create the client and copy the Client ID.
   Step 2: Configure Spring Boot
   In your backend application.properties:
   google.client-id=${GOOGLE_CLIENT_ID}



:: Generate JWT Secret
Copy and execute these commands in PowerShell:

$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$bytes = New-Object byte[] 32
$rng.GetBytes($bytes)
$secret = [Convert]::ToBase64String($bytes)
$secret
$rng.Dispose()
========================
$env:JWT_SECRET="PASTE_GENERATED_SECRET_HERE"
=================