# Mboka Cloud Functions (scaffold)

This folder contains a minimal Firebase Cloud Functions scaffold with CORS enabled so the admin app hosted at `https://mbokaadmin.web.app` can call the functions.

Setup & Deploy

1. Install dependencies:

```powershell
cd functions
npm install
```

2. Deploy functions to your Firebase project (ensure `firebase` CLI is authenticated and `firebase.json` points to this folder or you're in the correct Firebase project):

```powershell
cd functions
npm run deploy
# or
firebase deploy --only functions
```

Notes
- `index.js` uses `express` + `cors`. The `/sendNotificationBroadcast` route is a placeholder — replace its body with your real notification code (e.g. use `admin.messaging()` to send messages).
- The CORS middleware currently restricts origins to `https://mbokaadmin.web.app` and common localhost ports — update `allowedOrigins` if you need to allow other origins.
