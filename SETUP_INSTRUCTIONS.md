# Imposter Game - Multiplayer Setup Instructions

This guide will walk you through setting up and running the Imposter multiplayer game locally. It consists of a Node.js backend server and a React frontend client.

## 🚀 Quick Setup Instructions

Follow these steps to get the game up and running:

### Step 1: Backend Server Setup

1.  **Navigate to the backend directory:**
    ```bash
    imposter-word-game/backend
    ```

2.  **Install dependencies:**
    ```bash
    npm install
    ```

3.  **Start the backend server:**
    ```bash
    npm start
    ```
    You should see the message: "🚀 Imposter Game Server running on port 4000"

    *Keep this terminal window open and the server running.*

### Step 2: Frontend Client Setup

1.  **Navigate to the project root and create the React app (if you haven't already):**
    ```bash
    imposter-word-game/
    npx create-react-app frontend
    ```
    *If you already have the `frontend` directory from previous steps, you can skip this `npx create-react-app` command.*

2.  **Navigate into the newly created `frontend` directory:**
    ```bash
    imposter-word-game/frontend
    ```

3.  **Install frontend dependencies (including `socket.io-client`):**
    ```bash
    npm install
    ```

4.  **Replace the default React files:**
    The necessary `App.js`, `App.css`, and `index.js` files is already there if you pulled this repo from my github `imposter-word-game/frontend/src/`.
    

5.  **Start the frontend development server:**
    ```bash
    npm start
    ```
    This will open a new browser tab (usually at `http://localhost:3000`) with the Imposter game.

    *Keep this terminal window open and the frontend server running.*

## 🎮 Testing Multiplayer

To test the multiplayer functionality, you will need both the backend server and the frontend client running simultaneously.

1.  **Ensure both servers are running:**
    *   Backend: `node index.js on imposter-word-game/backend/index.js` (or `npm start` from `backend` directory)
    *   Frontend: `npm start` from `frontend` directory

2.  **Open the game in multiple browser tabs/windows:**
    *   Open `http://localhost:3000` in your first browser tab/window (this will be Player 1).
    *   Open `http://localhost:3000` in additional browser tabs/windows for Player 2, Player 3, etc.

3.  **Player 1 (first tab):**
    *   Enter a username.
    *   Click "🎮 Create Room".
    *   Note down the generated 6-character room code.

4.  **Player 2+ (other tabs):**
    *   Enter a different username.
    *   Enter the room code obtained from Player 1.
    *   Click "🚪 Join Room".

5.  **Start the game:**
    *   Once all desired players have joined the room (minimum 3 players are required to start), Player 1 (the leader) can click "🎮 Start Game".

Enjoy playing Imposter!

## ✨ Features Included

*   **Real-time multiplayer:** Powered by Node.js and Socket.io.
*   **Beautiful UI:** Glassmorphism design with animated gradients.
*   **Complete game logic:** Room creation, role assignment, turn-based descriptions, imposter guessing, voting, and win conditions.
*   **Responsive design:** Works on various screen sizes.
*   **Error handling:** Basic user feedback for common issues.
*   **Word database:** Over 100 words for diverse gameplay.

## 🔧 Key Game Mechanics

*   **Player Count:** Supports 3-10 players per room.
*   **Imposter Assignment:** One random imposter is selected per game.
*   **Turn-based Descriptions:** Players take turns describing the secret word.
*   **Voting Rounds:** Every 5 rounds, players vote to identify the imposter.
*   **Imposter Guess:** The imposter can attempt to guess the word at any time to win instantly.
*   **Win Conditions:** Players win by correctly voting out the imposter. The imposter wins by guessing the word or by not being identified after multiple voting rounds.
