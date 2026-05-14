🚦 Virtual Waiting Room (VWR) Simulation

Project Overview
A robust traffic-control system built with Node.js and Express. This project manages high-concurrency surges by protecting server capacity and placing overflow users into a fair, FIFO (First-In, First-Out) queue. It acts as a gatekeeper: only 10 users are allowed on the site at once. The 11th user is diverted to a dynamic waiting room where they are auto-promoted in batches (2 users/60s) or immediately when someone leaves.

🚀 Installation & Running
Setup: Clone the repository, enter the directory, and run npm install.Then node server.js to run 

Start the Server: Run npm start. The server will be live 

Traffic Simulation: In a separate terminal, run npm run simulate to see 15 users hitting the site at once.

http://localhost:3000/enter - url to use

🔗 Live Interaction (Testing URLs)
Main Gateway and live entry to website: http://localhost:3000/enter — Entry point. Redirects to /index.html or /waiting.html.

System State: http://localhost:3000/state — JSON view of current active users and queue positions.

Manual Exit: http://localhost:3000/leave/User_01 — Frees a slot (replace User_01 with your current ID).

🧠 System Design & Logic
Admission Engine: A background process runs every 60s to expire idle sessions (5 min timeout) and promote the next 2 users from the queue.

Wait Time Formula: Estimated Time = ceil(Position / Admit_Rate) * Cycle_Interval.

Real-Time UI: The waiting page polls the server every 5 seconds and auto-redirects the browser once access is granted.

Tech Stack: Node.js, Express, Vanilla HTML5, CSS3, JavaScript (ES6+).

🎨 Frontend Experience

Live Progress Bar: A dynamic CSS bar that fills up as the user moves from the back of the line toward the #1 position.

Real-Time Polling: The waiting.html page uses setInterval to check /status/:userId every 5 seconds, ensuring zero-latency admission.

Estimated Wait Countdown: Dynamically calculates and displays minutes/seconds remaining based on the ADMIT_RATE.

📂 Project Structure
server.js: Core logic, API endpoints, and admission engine.

simulate.js: Automated traffic surge script.

public/waiting.html: UI for queued users with progress bar & countdown.

public/index.html: The "Main Site" accessed after admission.

package.json: Project dependencies and scripts.

