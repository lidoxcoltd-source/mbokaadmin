const { onRequest } = require('firebase-functions/v2/https');
const admin = require('firebase-admin');
const express = require('express');
const cors = require('cors');

admin.initializeApp();

const app = express();

// Allow the admin site and local dev. Adjust origins as needed.
const allowedOrigins = [
  'https://mbokaadmin.web.app',
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:3000'
];

app.use(cors({
  origin: function (origin, callback) {
    // allow requests with no origin (like mobile apps, CURL)
    if (!origin) return callback(null, true);
    if (allowedOrigins.indexOf(origin) !== -1) {
      return callback(null, true);
    }
    return callback(new Error('CORS policy: This origin is not allowed'), false);
  },
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Ensure OPTIONS preflight handled
app.options('*', cors());

app.post('/sendNotificationBroadcast', async (req, res) => {
  try {
    const payload = req.body || {};
    const { title, message, body: bodyText, data = {}, userIds = [], role } = payload;

    if (!title || !message) {
      return res.status(400).json({ error: 'Missing required fields: title and message' });
    }

    const db = admin.firestore();

    // Helper to extract tokens from a user doc
    const collectFromUserDoc = (doc) => {
      const d = doc.data() || {};
      const tokens = [];
      if (d.fcmToken && typeof d.fcmToken === 'string') tokens.push(d.fcmToken);
      if (Array.isArray(d.fcmTokens)) tokens.push(...d.fcmTokens);
      if (d.token && typeof d.token === 'string') tokens.push(d.token);
      return tokens;
    };

    let tokens = [];

    if (Array.isArray(userIds) && userIds.length > 0) {
      const snaps = await Promise.all(userIds.map((id) => db.collection('users').doc(id).get()));
      snaps.forEach((s) => {
        if (s.exists) tokens.push(...collectFromUserDoc(s));
      });
    } else if (role) {
      const snap = await db.collection('users').where('role', '==', role).get();
      snap.forEach((s) => tokens.push(...collectFromUserDoc(s)));
    } else {
      // Default broadcast: try a dedicated `device_tokens` collection first
      const dtSnap = await db.collection('device_tokens').get();
      if (!dtSnap.empty) {
        dtSnap.forEach((d) => {
          const t = d.data()?.token || d.data()?.fcmToken || d.data()?.registrationToken;
          if (t) tokens.push(t);
        });
      } else {
        // fallback: scan users collection for token fields
        const usersSnap = await db.collection('users').get();
        usersSnap.forEach((s) => tokens.push(...collectFromUserDoc(s)));
      }
    }

    // Dedupe and filter
    tokens = Array.from(new Set(tokens.filter(Boolean)));

    if (tokens.length === 0) {
      return res.status(400).json({ error: 'No device tokens found to send to' });
    }

    // sendMulticast supports up to 500 tokens per call
    const chunkSize = 500;
    const chunks = [];
    for (let i = 0; i < tokens.length; i += chunkSize) chunks.push(tokens.slice(i, i + chunkSize));

    const results = [];
    for (const chunk of chunks) {
      const multicastMessage = {
        tokens: chunk,
        notification: {
          title: title,
          body: bodyText || message,
        },
        data: Object.keys(data || {}).reduce((acc, k) => ({ ...acc, [k]: String(data[k]) }), {}),
      };

      const resp = await admin.messaging().sendMulticast(multicastMessage);
      results.push({ successCount: resp.successCount, failureCount: resp.failureCount, responses: resp.responses });
    }

    const totalSuccess = results.reduce((s, r) => s + (r.successCount || 0), 0);
    const totalFailure = results.reduce((s, r) => s + (r.failureCount || 0), 0);

    return res.json({
      success: true,
      sentTo: tokens.length,
      totalSuccess,
      totalFailure,
      results,
    });
  } catch (err) {
    console.error('sendNotificationBroadcast error:', err);
    return res.status(500).json({ error: err.message || 'Server error' });
  }
});

app.get('/health', (req, res) => res.json({ ok: true }));

exports.api = onRequest({ region: 'us-central1' }, app);
