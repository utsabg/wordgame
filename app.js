import { io } from "https://cdn.socket.io/4.7.5/socket.io.esm.min.js";

// Imposter Game - Final Fixed Version with Working Navigation
// ==========================================================

const socket = io("http://localhost:4000");

// Word database (now primarily on server, but kept for AI descriptions)
const WORDS = [
  "Cat", "Dog", "Elephant", "Lion", "Tiger", "Eagle", "Whale", "Dolphin", "Penguin", "Giraffe",
  "Rabbit", "Fox", "Bear", "Wolf", "Zebra", "Monkey", "Butterfly", "Spider", "Shark", "Octopus",
  "Phone", "Computer", "Car", "House", "Book", "Chair", "Table", "Clock", "Mirror", "Camera",
  "Guitar", "Piano", "Telescope", "Umbrella", "Bicycle", "Hammer", "Scissors", "Lamp", "Pillow", "Keyboard",
  "Pizza", "Burger", "Apple", "Chocolate", "Ice Cream", "Pasta", "Salad", "Sandwich", "Coffee", "Cake",
  "Sushi", "Tacos", "Cookies", "Banana", "Orange", "Soup", "Bread", "Cheese", "Rice", "Chicken",
  "Beach", "Mountain", "Library", "School", "Hospital", "Restaurant", "Park", "Cinema", "Mall", "Airport",
  "Castle", "Forest", "Desert", "Garden", "Office", "Museum", "Theater", "Stadium", "Hotel", "Bridge",
  "Love", "Freedom", "Happiness", "Dream", "Music", "Art", "Science", "Adventure", "Mystery", "Magic",
  "Friendship", "Journey", "Discovery", "Imagination", "Courage", "Peace", "Hope", "Victory", "Wisdom", "Time"
];

const AI_NAMES = ["Alex", "Jordan", "Casey", "Taylor", "Morgan", "Riley", "Avery", "Quinn", "Jamie", "Drew"];

// Game states
const STATES = {
  LANDING: "LANDING",
  CREATING: "CREATING", 
  JOINING: "JOINING",
  WAITING: "WAITING",
  PLAYING: "PLAYING",
  VOTING: "VOTING",
  ENDED: "ENDED"
};

// Utility functions (some moved to server, some kept for AI simulation)
function generateAIDescription(word, isImposter) {
  const descriptions = {
    "cat": ["Small furry pet", "Says meow", "Has whiskers", "Climbs trees"],
    "dog": ["Loyal companion", "Barks loudly", "Has a tail", "Man's best friend"],
    "elephant": ["Huge gray animal", "Has a trunk", "Big ears", "Never forgets"],
    "pizza": ["Round food", "Has cheese", "Italian dish", "Cut in slices"],
    "car": ["Has four wheels", "Needs fuel", "Transportation", "You drive it"],
    "beach": ["Sandy place", "Near water", "Summer destination", "Has waves"]
  };

  const vague = [
    "It's quite common", "People interact with it", "Very recognizable", "Hard to miss",
    "Everyone knows about it", "Comes in different types", "Really interesting"
  ];

  if (isImposter) {
    return vague[Math.floor(Math.random() * vague.length)];
  }

  const wordKey = word.toLowerCase();
  const wordDescriptions = descriptions[wordKey] || ["Has distinctive qualities", "People recognize it"];
  return wordDescriptions[Math.floor(Math.random() * wordDescriptions.length)];
}

// Main App Component
function ImposterGame() {
  const [view, setView] = React.useState(STATES.LANDING);
  const [user, setUser] = React.useState(null); // Stores current client's user data
  const [room, setRoom] = React.useState(null); // Stores current room data from server
  const [game, setGame] = React.useState(null); // Stores current game data from server
  const [error, setError] = React.useState("");
  const [role, setRole] = React.useState(null); // 'imposter' or 'player'
  const [myWord, setMyWord] = React.useState(null); // Word for player, null for imposter

  React.useEffect(() => {
    socket.on('roomUpdate', (updatedRoom) => {
      setRoom(updatedRoom);
      // If the room is updated and we are in a waiting state, ensure we stay there
      if (updatedRoom.phase === 'waiting' && view !== STATES.WAITING) {
        setView(STATES.WAITING);
      }
    });

    socket.on('gameStart', (initialGameData) => {
      setGame(initialGameData);
      setView(STATES.PLAYING);
    });

    socket.on('roleAssignment', ({ role, word }) => {
      setRole(role);
      setMyWord(word);
    });

    socket.on('gameEnd', (finalGameData) => {
      setGame(finalGameData);
      setView(STATES.ENDED);
    });

    socket.on('startVoting', (gameData) => {
      setGame(gameData);
      setView(STATES.VOTING);
    });

    socket.on('nextRound', (gameData) => {
      setGame(gameData);
      setView(STATES.PLAYING);
    });

    socket.on('wrongGuess', () => {
      showError("Wrong guess!");
    });

    socket.on('gameError', (message) => {
      showError(message);
    });

    return () => {
      socket.off('roomUpdate');
      socket.off('gameStart');
      socket.off('roleAssignment');
      socket.off('gameEnd');
      socket.off('startVoting');
      socket.off('nextRound');
      socket.off('wrongGuess');
      socket.off('gameError');
    };
  }, [view]);

  const showError = (msg) => {
    setError(msg);
    setTimeout(() => setError(""), 3000);
  };

  const goHome = () => {
    // Disconnect from room if in one
    if (room && user) {
      // socket.emit('leaveRoom', { code: room.code, userId: user.id }); // Implement leaveRoom on server if needed
    }
    setView(STATES.LANDING);
    setUser(null);
    setRoom(null);
    setGame(null);
    setError("");
    setRole(null);
    setMyWord(null);
  };

  // Landing Screen Component
  const Landing = () => (
    <div className="landing-container fade-in">
      {error && (
        <div style={{
          background: 'rgba(239, 68, 68, 0.2)',
          border: '1px solid rgba(239, 68, 68, 0.5)',
          borderRadius: 'var(--radius-base)',
          padding: 'var(--space-12)',
          marginBottom: 'var(--space-16)',
          color: 'white',
          textAlign: 'center'
        }}>
          {error}
        </div>
      )}
      <div className="action-buttons">
        <button 
          className="btn btn--primary btn--lg btn--full-width"
          onClick={() => setView(STATES.CREATING)}
        >
          🎮 Create Room
        </button>
        <button 
          className="btn btn--secondary btn--lg btn--full-width"
          onClick={() => setView(STATES.JOINING)}
        >
          🚪 Join Room
        </button>
      </div>
    </div>
  );

  // Create Room Screen
  const CreateRoom = () => {
    const [username, setUsername] = React.useState("");
    const [maxPlayers, setMaxPlayers] = React.useState(5);
    const [participate, setParticipate] = React.useState(true);

    const handleCreate = () => {
      if (!username.trim()) {
        showError("Please enter a username");
        return;
      }

      socket.emit('createRoom', { username: username.trim(), maxPlayers, leaderParticipates: participate }, ({ code }) => {
        if (code) {
          setUser({ id: socket.id, username: username.trim(), isLeader: true, isAI: false });
          // Room data will be set by roomUpdate event listener
        } else {
          showError("Failed to create room.");
        }
      });
    };

    return (
      <div className="fade-in">
        <div className="navigation">
          <button className="back-button" onClick={() => setView(STATES.LANDING)}>
            ← Back
          </button>
        </div>
        
        <div className="card-form">
          <h2>🎮 Create New Room</h2>
          
          <div className="form-group">
            <label className="form-label">Your Username</label>
            <input
              type="text"
              className="form-control"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter your username"
              maxLength="20"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Maximum Players</label>
            <select
              className="form-control"
              value={maxPlayers}
              onChange={(e) => setMaxPlayers(parseInt(e.target.value))}
            >
              <option value="3">3 players</option>
              <option value="4">4 players</option>
              <option value="5">5 players</option>
              <option value="6">6 players</option>
              <option value="7">7 players</option>
              <option value="8">8 players</option>
              <option value="9">9 players</option>
              <option value="10">10 players</option>
            </select>
          </div>

          <div className="checkbox-row">
            <input
              type="checkbox"
              id="participate"
              checked={participate}
              onChange={(e) => setParticipate(e.target.checked)}
            />
            <label htmlFor="participate">I want to play in the game</label>
          </div>

          <button 
            className="btn btn--primary btn--full-width" 
            onClick={handleCreate}
            disabled={!username.trim()}
          >
            Create Room
          </button>
        </div>
      </div>
    );
  };

  // Join Room Screen
  const JoinRoom = () => {
    const [username, setUsername] = React.useState("");
    const [roomCode, setRoomCode] = React.useState("");

    const handleJoin = () => {
      if (!username.trim() || !roomCode.trim()) {
        showError("Please fill in all fields");
        return;
      }

      socket.emit('joinRoom', { code: roomCode.toUpperCase(), username: username.trim() }, ({ success, error }) => {
        if (success) {
          setUser({ id: socket.id, username: username.trim(), isLeader: false, isAI: false });
          // Room data will be set by roomUpdate event listener
        } else {
          showError(error || "Failed to join room.");
        }
      });
    };

    return (
      <div className="fade-in">
        <div className="navigation">
          <button className="back-button" onClick={() => setView(STATES.LANDING)}>
            ← Back
          </button>
        </div>

        <div className="card-form">
          <h2>🚪 Join Room</h2>

          <div className="form-group">
            <label className="form-label">Your Username</label>
            <input
              type="text"
              className="form-control"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter your username"
              maxLength="20"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Room Code</label>
            <input
              type="text"
              className="form-control"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              placeholder="Enter 6-character code"
              maxLength="6"
            />
          </div>

          <button 
            className="btn btn--primary btn--full-width" 
            onClick={handleJoin}
            disabled={!username.trim() || !roomCode.trim()}
          >
            Join Room
          </button>
        </div>
      </div>
    );
  };

  // Waiting Room Screen
  const WaitingRoom = () => {
    const isLeader = user && room && user.id === room.leaderId;

    const startGame = () => {
      if (room) {
        socket.emit('startGame', { code: room.code });
      }
    };

    const addAI = () => {
      // AI players are not managed by the client in this multiplayer version
      showError("AI players can only be added in single-player mode.");
    };

    if (!room) return <div className="fade-in">Loading room data...</div>;

    return (
      <div className="fade-in">
        <div className="navigation">
          <button className="back-button" onClick={goHome}>
            ← Leave Room
          </button>
        </div>

        <div className="room-code-display">
          <p>Room Code: <strong>{room.code}</strong></p>
          <p style={{ fontSize: "var(--font-size-sm)", marginTop: "var(--space-8)", color: "rgba(255,255,255,0.7)" }}>
            Share this code with friends!
          </p>
        </div>

        <p style={{ textAlign: "center", marginBottom: "var(--space-24)", color: "white" }}>
          Players: {room.players.length} / {room.maxPlayers}
        </p>

        <div className="players-grid">
          {room.players.map((player) => (
            <div key={player.id} className={`player-card ${player.id === room.leaderId ? "leader" : ""}`}>
              <span className="player-name">
                {player.username}
                {player.id === room.leaderId && " 👑"}
                {player.isAI && " 🤖"}
              </span>
            </div>
          ))}
          {Array.from({ length: room.maxPlayers - room.players.length }).map((_, i) => (
            <div key={`empty_${i}`} className="player-card" style={{ opacity: 0.5 }}>
              <span className="player-name">Waiting...</span>
            </div>
          ))}
        </div>

        <div className="waiting-actions">
          {isLeader ? (
            <div style={{ display: "flex", gap: "var(--space-16)", justifyContent: "center", flexWrap: "wrap" }}>
              <button 
                className="btn btn--primary" 
                onClick={startGame}
                disabled={room.players.length < 3}
              >
                🎮 Start Game ({room.players.length >= 3 ? 'Ready' : `Need ${3 - room.players.length} more`})
              </button>
              {/* AI button removed for multiplayer focus */}
            </div>
          ) : (
            <p style={{ color: "rgba(255,255,255,0.8)", textAlign: "center" }}>
              Waiting for {room.players.find(p => p.id === room.leaderId)?.username} to start...
            </p>
          )}
        </div>
      </div>
    );
  };

  // Game Screen
  const GameScreen = () => {
    const [description, setDescription] = React.useState("");
    const [guess, setGuess] = React.useState("");
    
    if (!game || !user || !room) return <div className="fade-in">Loading game data...</div>;

    const isImposter = role === 'imposter';
    const currentPlayer = game.players.find(p => p.id === game.participants[game.currentTurn].id);
    const isMyTurn = currentPlayer && currentPlayer.id === user.id;
    const roundDescs = game.descriptions.filter(d => d.round === game.round);
    const isLeader = user.id === room.leaderId;

    // AI turn handler (now server-driven, but client can simulate for display)
    React.useEffect(() => {
      if (currentPlayer && currentPlayer.isAI && isMyTurn) {
        // This block is mostly for visual feedback if AI was still client-side.
        // The actual AI description generation and turn advancement is server-side.
        // We can add a small delay here for UX if needed.
      }
    }, [game.currentTurn, currentPlayer, isMyTurn]);

    const submitDescription = () => {
      if (!description.trim()) {
        showError("Please enter a description");
        return;
      }
      socket.emit('submitDescription', { code: room.code, description: description.trim() });
      setDescription("");
    };

    const submitGuess = () => {
      if (!guess.trim()) {
        showError("Please enter a guess");
        return;
      }
      socket.emit('imposterGuess', { code: room.code, guess: guess.trim() });
      setGuess("");
    };

    const leaderSkipTurn = () => {
      if (room) {
        socket.emit('leaderSkipTurn', { code: room.code });
      }
    };

    return (
      <div className="game-board fade-in">
        <div className="navigation">
          <button className="back-button" onClick={goHome}>
            ← End Game
          </button>
        </div>

        <div className="game-status">
          <div className="role-indicator">
            <span className={`role-badge ${isImposter ? "imposter" : "player"}`}>
              {isImposter ? "🎭 Imposter" : "🕵️ Player"}
            </span>
          </div>

          {isImposter ? (
            <div className="imposter-notice">
              You are the imposter! Try to blend in or guess the word to win.
            </div>
          ) : (
            <div className="word-display">
              <p>Your word is:</p>
              <div className="word">{myWord}</div>
            </div>
          )}

          <div className="game-info">
            <div className="info-item">Round {game.round}/{game.maxRounds}</div>
            <div className="info-item">Room: {room.code}</div>
          </div>
        </div>

        <div className="turn-indicator">
          {isMyTurn ? (
            <strong>🎯 Your Turn!</strong>
          ) : (
            <>Current turn: <strong>{currentPlayer?.username}</strong>{currentPlayer?.isAI && " 🤖"}</>
          )}
        </div>

        <div className="input-area">
          {isMyTurn ? (
            <>
              <h3>✍️ Your Turn - Describe the word</h3>
              <div className="input-group">
                <textarea
                  className="form-control"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={isImposter ? "Give a vague description..." : "Describe without being obvious..."}
                  maxLength="200"
                  rows="3"
                />
                <button 
                  className="btn btn--primary" 
                  onClick={submitDescription}
                  disabled={!description.trim()}
                >
                  Submit
                </button>
              </div>
            </>
          ) : (
            <h3>⏳ Waiting for {currentPlayer?.username} to describe...</h3>
          )}

          {isImposter && (
            <div style={{ marginTop: "var(--space-16)", borderTop: "1px solid rgba(255,255,255,0.2)", paddingTop: "var(--space-16)" }}>
              <h4>🎯 Think you know the word?</h4>
              <div className="input-group">
                <input
                  type="text"
                  className="form-control"
                  value={guess}
                  onChange={(e) => setGuess(e.target.value)}
                  placeholder="Enter your guess"
                />
                <button 
                  className="btn btn--secondary" 
                  onClick={submitGuess}
                  disabled={!guess.trim()}
                >
                  Guess Word
                </button>
              </div>
            </div>
          )}

          {isLeader && !room.leaderParticipates && !isMyTurn && (
            <div style={{ marginTop: "var(--space-16)", borderTop: "1px solid rgba(255,255,255,0.2)", paddingTop: "var(--space-16)" }}>
              <h4>Leader Actions</h4>
              <button 
                className="btn btn--secondary" 
                onClick={leaderSkipTurn}
              >
                ⏭️ Skip Turn
              </button>
            </div>
          )}
        </div>

        <div className="descriptions-section">
          <h3>📝 Descriptions This Round ({roundDescs.length}/{game.participants.length})</h3>
          {roundDescs.length === 0 ? (
            <p style={{ color: 'rgba(255,255,255,0.7)', textAlign: 'center', padding: 'var(--space-16)' }}>
              No descriptions yet...
            </p>
          ) : (
            <ul className="descriptions-list">
              {roundDescs.map((desc) => (
                <li key={desc.id} className="description-item">
                  <div className="description-meta">
                    {desc.playerName}
                    {game.players.find(p => p.id === desc.playerId)?.isAI && " 🤖"}
                  </div>
                  <div className="description-text">"{desc.text}"</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    );
  };

  // Voting Screen
  const VotingScreen = () => {
    const [selected, setSelected] = React.useState("");
    const [hasVoted, setHasVoted] = React.useState(false);

    if (!game || !user || !room) return <div className="fade-in">Loading voting data...</div>;

    const submitVote = () => {
      if (!selected) {
        showError("Please select a player");
        return;
      }
      socket.emit('submitVote', { code: room.code, votedPlayerId: selected });
      setHasVoted(true);
    };

    if (hasVoted) {
      return (
        <div className="fade-in" style={{ textAlign: 'center', padding: 'var(--space-32)' }}>
          <h2 style={{ color: 'white', marginBottom: 'var(--space-16)' }}>🗳️ Vote Submitted!</h2>
          <p style={{ color: 'rgba(255,255,255,0.8)' }}>Waiting for other players...</p>
        </div>
      );
    }

    return (
      <div className="fade-in">
        <div className="navigation">
          <button className="back-button" onClick={goHome}>
            ← End Game
          </button>
        </div>

        <div className="voting-section">
          <h3 style={{ textAlign: "center", marginBottom: "var(--space-16)" }}>
            🗳️ Vote for the Imposter!
          </h3>
          <p style={{ textAlign: "center", marginBottom: "var(--space-24)", color: "rgba(255,255,255,0.8)" }}>
            After {game.maxRounds} rounds, who do you think is the imposter?
          </p>

          <div className="voting-grid">
            {game.participants.map((participant) => (
              <div
                key={participant.id}
                className={`vote-option ${selected === participant.id ? "selected" : ""}`}
                onClick={() => setSelected(participant.id)}
              >
                <div className="player-name">
                  {participant.username}
                  {game.players.find(p => p.id === participant.id)?.isAI && " 🤖"}
                </div>
                <button className="vote-button" disabled={selected !== participant.id}>
                  {selected === participant.id ? "Selected ✓" : "Vote"}
                </button>
              </div>
            ))}
          </div>

          <div style={{ textAlign: "center", marginTop: "var(--space-24)" }}>
            <button 
              className="btn btn--primary btn--lg" 
              onClick={submitVote}
              disabled={!selected}
            >
              🗳️ Submit Vote
            </button>
          </div>
        </div>
      </div>
    );
  };

  // End Screen
  const EndScreen = () => {
    if (!game || !room) return <div className="fade-in">Loading end game data...</div>;

    const imposterPlayer = room.players.find(p => p.id === game.imposterId);
    const isImposterWin = game.winner === "imposter";

    const handlePlayAgain = () => {
      if (room && user && user.id === room.leaderId) {
        socket.emit('resetGame', { code: room.code });
      } else {
        goHome(); // Non-leader just goes home
      }
    };

    return (
      <div className={`game-end fade-in ${isImposterWin ? "winner-imposter" : "winner-players"}`}>
        <div className={`winner-announcement ${isImposterWin ? "imposter-win" : "players-win"}`}>
          {isImposterWin ? "🎭 Imposter Wins!" : "🕵️ Players Win!"}
        </div>

        <div className="game-details">
          <p><strong>The secret word was:</strong> <span style={{ color: '#FBBF24' }}>{game.word}</span></p>
          <p><strong>The imposter was:</strong> <span style={{ color: '#EF4444' }}>{imposterPlayer?.username}</span></p>
          <p><strong>Result:</strong> {game.endReason}</p>
        </div>

        <div style={{ display: "flex", gap: "var(--space-16)", justifyContent: "center", flexWrap: "wrap", marginTop: "var(--space-24)" }}>
          <button 
            className="btn btn--primary" 
            onClick={handlePlayAgain}
          >
            🎮 Play Again
          </button>
          <button className="btn btn--secondary" onClick={goHome}>
            🏠 Back to Menu
          </button>
        </div>
      </div>
    );
  };

  // Main render
  return (
    <div className="game-container">
      <header className="game-header">
        <h1 className="game-title">Imposter</h1>
        <p className="game-subtitle">
          🎭 The ultimate word-guessing game of deception and deduction
        </p>
      </header>

      {view === STATES.LANDING && <Landing />}
      {view === STATES.CREATING && <CreateRoom />}
      {view === STATES.JOINING && <JoinRoom />}
      {view === STATES.WAITING && <WaitingRoom />}
      {view === STATES.PLAYING && <GameScreen />}
      {view === STATES.VOTING && <VotingScreen />}
      {view === STATES.ENDED && <EndScreen />}
    </div>
  );
}

// Render the app
ReactDOM.render(<ImposterGame />, document.getElementById('root'));
