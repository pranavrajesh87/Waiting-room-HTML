/**
 * ============================================================
 *  Virtual Waiting Room (VWR) — Express Server
 * ============================================================
 *
 *  Problem:  The main website can serve at most MAX_CAPACITY
 *            users simultaneously.  Any additional visitors are
 *            placed in a FIFO queue (the "waiting room") and
 *            promoted automatically as slots open up.
 *
 *  Dataset B constraints:
 *    MAX_CAPACITY    = 10   (concurrent active users)
 *    ADMIT_RATE      = 2    (users promoted per cycle)
 *    SESSION_TIMEOUT = 5 min (idle sessions auto-expire)
 *    CYCLE_INTERVAL  = 60 s  (admission engine tick)
 *
 *  Endpoints:
 *    GET /enter            → gateway: admit or queue the visitor
 *    GET /status/:userId   → poll current status (for waiting.html)
 *    GET /leave/:userId    → voluntary departure
 *    GET /state            → full system snapshot (debug)
 * ============================================================
 */

const express = require('express');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

const app = express();
const PORT = 3000;

// ── Hard-coded constraints (Dataset B) ──────────────────────
const MAX_CAPACITY = 10;          // max simultaneous users
const ADMIT_RATE = 2;           // users admitted per cycle
const SESSION_TIMEOUT = 5 * 60_000;  // 5 minutes in ms
const CYCLE_INTERVAL = 60_000;      // 60 seconds in ms

// ── In-memory state ─────────────────────────────────────────
const activeUsers = new Map();
const waitQueue = [];

// ── Serve static frontend files from /public ────────────────
app.use(express.static(path.join(__dirname, 'public')));

// ── Utility: generate a short human-readable user ID ────────
let userCounter = 0;
function generateUserId() {
  userCounter += 1;
  return `User_${String(userCounter).padStart(2, '0')}`;
}

// ── Utility: compute estimated wait time for a queue position
function estimatedWaitSeconds(position) {
  const cycles = Math.ceil(position / ADMIT_RATE);
  return cycles * (CYCLE_INTERVAL / 1000);
}

// ── Utility: format seconds into a friendly string ──────────
function formatWait(seconds) {
  if (seconds < 60) return `${seconds} seconds`;
  const mins = Math.round(seconds / 60);
  return `${mins} minute${mins !== 1 ? 's' : ''}`;
}

// ── Utility: check if request is from a browser ─────────────
function isBrowser(req) {
  if (req.query.api === 'true') return false;
  const accept = req.headers['accept'] || '';
  return accept.includes('text/html');
}


// ============================================================
//  GATEWAY — GET /enter
// ============================================================
app.get('/enter', (_req, res) => {
  const userId = generateUserId();

  if (activeUsers.size < MAX_CAPACITY) {
    // Admit directly
    activeUsers.set(userId, { admittedAt: Date.now() });
    console.log(`[ADMIT]   ${userId} admitted (slot ${activeUsers.size}/${MAX_CAPACITY})`);

    if (isBrowser(_req)) {
      // Browser: redirect to main site with userId in URL
      return res.redirect(`/index.html?userId=${userId}`);
    }

    return res.json({
      status: 'admitted',
      userId,
      slot: activeUsers.size,
      maxCapacity: MAX_CAPACITY,
    });
  }

  // Queue the user (FIFO)
  waitQueue.push({ userId, enqueuedAt: Date.now() });
  const position = waitQueue.length;
  const estWait = estimatedWaitSeconds(position);

  console.log(`[QUEUED]  ${userId} queued at position ${position}`);

  if (isBrowser(_req)) {
    // Browser: redirect to waiting room page
    return res.redirect(`/waiting.html?userId=${userId}`);
  }

  return res.json({
    status: 'queued',
    userId,
    position,
    estimatedWait: formatWait(estWait),
    estimatedWaitSeconds: estWait,
  });
});

// ============================================================
//  STATUS POLL — GET /status/:userId
// ============================================================
app.get('/status/:userId', (req, res) => {
  const { userId } = req.params;

  if (activeUsers.has(userId)) {
    return res.json({ status: 'admitted', userId });
  }

  const idx = waitQueue.findIndex(u => u.userId === userId);
  if (idx !== -1) {
    const position = idx + 1;
    const estWait = estimatedWaitSeconds(position);
    return res.json({
      status: 'queued',
      userId,
      position,
      estimatedWait: formatWait(estWait),
      estimatedWaitSeconds: estWait,
    });
  }

  return res.json({ status: 'unknown', userId });
});

// ============================================================
//  VOLUNTARY LEAVE — GET /leave/:userId
// ============================================================
app.get('/leave/:userId', (req, res) => {
  const { userId } = req.params;

  if (!activeUsers.has(userId)) {
    return res.json({ success: false, message: `${userId} is not an active user.` });
  }

  activeUsers.delete(userId);
  console.log(`[LEAVE]   ${userId} left voluntarily (active: ${activeUsers.size}/${MAX_CAPACITY})`);

  promoteFromQueue();

  return res.json({ success: true, message: `${userId} removed. Slot freed.` });
});

// ============================================================
//  DEBUG SNAPSHOT — GET /state
// ============================================================
app.get('/state', (_req, res) => {
  res.json({
    activeCount: activeUsers.size,
    maxCapacity: MAX_CAPACITY,
    activeUsers: Object.fromEntries(activeUsers),
    queueLength: waitQueue.length,
    waitQueue: waitQueue.map((u, i) => ({
      position: i + 1,
      userId: u.userId,
      enqueuedAt: new Date(u.enqueuedAt).toISOString(),
    })),
  });
});

// ============================================================
//  ADMISSION ENGINE
// ============================================================
function expireSessions() {
  const now = Date.now();
  for (const [userId, data] of activeUsers) {
    if (now - data.admittedAt >= SESSION_TIMEOUT) {
      activeUsers.delete(userId);
      console.log(`[TIMEOUT] ${userId} session expired`);
    }
  }
}

function promoteFromQueue() {
  const slotsAvailable = MAX_CAPACITY - activeUsers.size;
  const toAdmit = Math.min(slotsAvailable, ADMIT_RATE, waitQueue.length);

  for (let i = 0; i < toAdmit; i++) {
    const next = waitQueue.shift();
    activeUsers.set(next.userId, { admittedAt: Date.now() });
    console.log(`[PROMOTE] ${next.userId} promoted from queue (active: ${activeUsers.size}/${MAX_CAPACITY})`);
  }
}

setInterval(() => {
  console.log('\n--- Admission Engine Tick ---');
  expireSessions();
  promoteFromQueue();
  console.log(`    Active: ${activeUsers.size}/${MAX_CAPACITY}  |  Queue: ${waitQueue.length}\n`);
}, CYCLE_INTERVAL);

// ── Start server ────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀  Virtual Waiting Room server running on http://localhost:${PORT}`);
  console.log(`    MAX_CAPACITY    = ${MAX_CAPACITY}`);
  console.log(`    ADMIT_RATE      = ${ADMIT_RATE} users / ${CYCLE_INTERVAL / 1000}s`);
  console.log(`    SESSION_TIMEOUT = ${SESSION_TIMEOUT / 60000} minutes\n`);
});