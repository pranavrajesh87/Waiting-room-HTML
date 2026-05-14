/**
 * ============================================================
 *  Traffic Surge Simulator (Dataset A)
 * ============================================================
 *
 *  Fires 15 sequential GET /enter requests against the VWR
 *  server running on localhost:3000.
 *
 *  Expected behaviour with MAX_CAPACITY = 10:
 *    • Users 1–10  → admitted  (slots fill up)
 *    • Users 11–15 → queued    (positions 1–5)
 *
 *  Each request is spaced by a small random delay (200–600 ms)
 *  to simulate realistic, staggered arrivals.
 * ============================================================
 */

const http = require('http');

const SERVER = 'http://localhost:3000';
const TOTAL_USERS = 15;

// ── Helper: make a GET request and return parsed JSON ───────
function httpGet(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => (data += chunk));
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (err) {
          reject(new Error(`Failed to parse response: ${data}`));
        }
      });
    }).on('error', reject);
  });
}

// ── Helper: sleep for ms milliseconds ───────────────────────
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ── Main simulation ─────────────────────────────────────────
async function simulate() {
  console.log('═══════════════════════════════════════════════════');
  console.log('  Virtual Waiting Room — Traffic Surge Simulation  ');
  console.log('  Sending 15 users to GET /enter                  ');
  console.log('═══════════════════════════════════════════════════\n');

  let admittedCount = 0;
  let queuedCount   = 0;

  for (let i = 1; i <= TOTAL_USERS; i++) {
    // Random delay between 200–600 ms to mimic staggered arrivals
    const delay = 200 + Math.floor(Math.random() * 400);
    await sleep(delay);

    try {
      const result = await httpGet(`${SERVER}/enter?api=true`);

      if (result.status === 'admitted') {
        admittedCount++;
        console.log(
          `  ✅  ${result.userId}  →  ADMITTED  (slot ${result.slot}/${result.maxCapacity})`
        );
      } else if (result.status === 'queued') {
        queuedCount++;
        console.log(
          `  ⏳  ${result.userId}  →  QUEUED   (position ${result.position}, est. wait: ${result.estimatedWait})`
        );
      }
    } catch (err) {
      console.error(`  ❌  Request ${i} failed: ${err.message}`);
    }
  }

  // ── Summary ─────────────────────────────────────────────
  console.log('\n───────────────────────────────────────────────────');
  console.log(`  SUMMARY:  ${admittedCount} admitted  |  ${queuedCount} queued`);
  console.log('───────────────────────────────────────────────────');

  // Fetch and display the full system state
  try {
    const state = await httpGet(`${SERVER}/state`);
    console.log('\n  System State:');
    console.log(`    Active users : ${state.activeCount}/${state.maxCapacity}`);
    console.log(`    Queue length : ${state.queueLength}`);
    if (state.queueLength > 0) {
      console.log('    Queue:');
      state.waitQueue.forEach(u => {
        console.log(`      #${u.position}  ${u.userId}`);
      });
    }
  } catch (err) {
    console.error(`  Could not fetch /state: ${err.message}`);
  }

  console.log('\n═══════════════════════════════════════════════════\n');
}

simulate();
