import React, { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import './App.css';

const socket = io('http://localhost:4000');

const STATES = {
  LANDING: "LANDING",
  CREATING: "CREATING", 
  JOINING: "JOINING",
  WAITING: "WAITING",
  PLAYING: "PLAYING",
  VOTING: "VOTING",
  ENDED: "ENDED"
};

function App() {
  const [view, setView] = useState(STATES.LANDING);
  const [user, setUser] = useState(null);
  const [room, setRoom] = useState(null);
  const [game, setGame] = useState(null);
  const [error, setError] = useState("");
  const [role, setRole] = useState(null);
  const [myWord, setMyWord] = useState(null);

  useEffect(() => {
    socket.on('roomUpdate', (updatedRoom) => {
      setRoom(updatedRoom);
      if (updatedRoom.phase === 'waiting' && view !== STATES.WAITING) {
        setView(STATES.WAITING);
      }
      // IMPORTANT: Update game state if the room is in a game-related phase
      if (updatedRoom.phase === STATES.PLAYING || updatedRoom.phase === STATES.VOTING || updatedRoom.phase === STATES.ENDED) {
        setGame(updatedRoom);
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
    setView(STATES.LANDING);
    setUser(null);
    setRoom(null);
    setGame(null);
    setError("");
    setRole(null);
    setMyWord(null);
  };

  const Landing = () => (
    <div className="landing-container fade-in">
      {error && (
        <div className="error-message">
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

  const CreateRoom = () => {
    const [username, setUsername] = useState("");
    const [maxPlayers, setMaxPlayers] = useState(5);
    const [participate, setParticipate] = useState(true);

    const handleCreate = () => {
      if (!username.trim()) {
        showError("Please enter a username");
        return;
      }

      socket.emit('createRoom', { username: username.trim(), maxPlayers, leaderParticipates: participate }, ({ code }) => {
        if (code) {
          setUser({ id: socket.id, username: username.trim(), isLeader: true, isAI: false });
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

  const JoinRoom = () => {
    const [username, setUsername] = useState("");
    const [roomCode, setRoomCode] = useState("");

    const handleJoin = () => {
      if (!username.trim() || !roomCode.trim()) {
        showError("Please fill in all fields");
        return;
      }

      socket.emit('joinRoom', { code: roomCode.toUpperCase(), username: username.trim() }, ({ success, error }) => {
        if (success) {
          setUser({ id: socket.id, username: username.trim(), isLeader: false, isAI: false });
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

  const WaitingRoom = () => {
    const isLeader = user && room && user.id === room.leaderId;

    const startGame = () => {
      if (room) {
        socket.emit('startGame', { code: room.code });
      }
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
          <p className="share-code-text">
            Share this code with friends!
          </p>
        </div>

        <p className="player-count-text">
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
            <div key={`empty_${i}`} className="player-card empty-slot">
              <span className="player-name">Waiting...</span>
            </div>
          ))}
        </div>

        <div className="waiting-actions">
          {isLeader ? (
            <div className="leader-actions">
              <button 
                className="btn btn--primary" 
                onClick={startGame}
                disabled={room.players.length < 3}
              >
                🎮 Start Game ({room.players.length >= 3 ? 'Ready' : `Need ${3 - room.players.length} more`})
              </button>
            </div>
          ) : (
            <p className="waiting-leader-text">
              Waiting for {room.players.find(p => p.id === room.leaderId)?.username} to start...
            </p>
          )}
        </div>
      </div>
    );
  };

  const GameScreen = () => {
    const [description, setDescription] = useState("");
    const [guess, setGuess] = useState("");
    
    if (!game || !user || !room) return <div className="fade-in">Loading game data...</div>;

    const isImposter = role === 'imposter';
    // Correctly get the current player from the participants array
    const currentPlayer = game.participants[game.currentTurn];

    const isMyTurn = currentPlayer && currentPlayer.id === user.id;
    const roundDescs = game.descriptions.filter(d => d.round === game.round);
    const isLeader = user.id === room.leaderId;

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
            <div className="imposter-guess-section">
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
            <div className="leader-actions-section">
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
            <p className="no-descriptions-text">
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

  const VotingScreen = () => {
    const [selected, setSelected] = useState("");
    const [hasVoted, setHasVoted] = useState(false);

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
        <div className="fade-in voting-submitted">
          <h2 className="voting-submitted-title">🗳️ Vote Submitted!</h2>
          <p className="voting-submitted-text">
            Waiting for other players...
          </p>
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
          <h3 className="voting-title">
            🗳️ Vote for the Imposter!
          </h3>
          <p className="voting-instruction-text">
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

          <div className="submit-vote-area">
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

  const EndScreen = () => {
    if (!game || !room) return <div className="fade-in">Loading end game data...</div>;

    const imposterPlayer = room.players.find(p => p.id === game.imposterId);
    const isImposterWin = game.winner === "imposter";

    const handlePlayAgain = () => {
      if (room && user && user.id === room.leaderId) {
        socket.emit('resetGame', { code: room.code });
      } else {
        goHome();
      }
    };

    return (
      <div className={`game-end fade-in ${isImposterWin ? "winner-imposter" : "winner-players"}`}>
        <div className={`winner-announcement ${isImposterWin ? "imposter-win" : "players-win"}`}>
          {isImposterWin ? "🎭 Imposter Wins!" : "🕵️ Players Win!"}
        </div>

        <div className="game-details">
          <p><strong>The secret word was:</strong> <span className="secret-word">{game.word}</span></p>
          <p><strong>The imposter was:</strong> <span className="imposter-name">{imposterPlayer?.username}</span></p>
          <p><strong>Result:</strong> {game.endReason}</p>
        </div>

        <div className="end-game-actions">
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

export default App;
