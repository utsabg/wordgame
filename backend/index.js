const express = require('express');
const http = require('http');
const { Server } = require("socket.io");
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');

const app = express();
app.use(cors());
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*"
    }
});

// In-memory rooms store
const rooms = {};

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

function generateWord() {
    return WORDS[Math.floor(Math.random() * WORDS.length)];
}

io.on('connection', (socket) => {
    console.log(`User connected: ${socket.id}`);

    socket.on('createRoom', ({ username, maxPlayers, leaderParticipates }, cb) => {
        const code = Math.random().toString(36).substr(2, 6).toUpperCase();
        rooms[code] = {
            code,
            leaderId: socket.id,
            players: [{ id: socket.id, username, isLeader: true, isAI: false }],
            leaderParticipates,
            maxPlayers,
            inProgress: false,
            currentTurn: 0,
            imposterId: null,
            word: null,
            descriptions: [],
            round: 1,
            votes: {},
            phase: 'waiting', // 'waiting', 'playing', 'voting', 'ended'
            winner: null,
            endReason: null,
            maxRounds: 5 // Default rounds before voting
        };
        socket.join(code);
        cb({ code });
        io.to(code).emit('roomUpdate', rooms[code]);
        console.log(`Room created: ${code} by ${username}`);
    });

    socket.on('joinRoom', ({ code, username }, cb) => {
        const room = rooms[code];
        if (!room) {
            return cb({ error: "Room does not exist" });
        }
        if (room.players.length >= room.maxPlayers) {
            return cb({ error: "Room is full" });
        }
        if (room.inProgress) {
            return cb({ error: "Game already in progress" });
        }

        const player = { id: socket.id, username, isLeader: false, isAI: false };
        room.players.push(player);
        socket.join(code);
        cb({ success: true });
        io.to(code).emit('roomUpdate', room);
        console.log(`User ${username} joined room ${code}`);
    });

    socket.on('startGame', ({ code }) => {
        const room = rooms[code];
        if (!room || room.inProgress) return;

        // Determine actual participants based on leader participation
        const participants = room.leaderParticipates
            ? room.players
            : room.players.filter(p => p.id !== room.leaderId); 

        if (participants.length < 3) {
            io.to(room.leaderId).emit('gameError', 'Need at least 3 participants to start the game.');
            return;
        }

        room.inProgress = true;
        room.phase = 'playing';
        room.word = generateWord();
        room.participants = participants; // Store actual participant objects

        // Assign imposter randomly from participants
        const imposterIdx = Math.floor(Math.random() * room.participants.length);
        room.imposterId = room.participants[imposterIdx].id;

        room.descriptions = [];
        room.round = 1;
        room.currentTurn = 0; // Start with the first participant

        // Tell everyone their roles and the word (if not imposter)
        room.players.forEach((player) => {
            if (player.id === room.imposterId) {
                io.to(player.id).emit('roleAssignment', { role: 'imposter' });
            } else {
                io.to(player.id).emit('roleAssignment', { role: 'player', word: room.word });
            }
        });
        io.to(room.code).emit('gameStart', room);
        console.log(`Game started in room ${code}. Word: ${room.word}, Imposter: ${room.imposterId}`);
    });

    socket.on('submitDescription', ({ code, description }) => {
        const room = rooms[code];
        if (!room || room.phase !== 'playing') return;

        // Ensure it's the current player's turn
        const currentPlayer = room.participants[room.currentTurn];
        if (!currentPlayer || currentPlayer.id !== socket.id) {
            return; // Not current player's turn
        }

        const newDesc = {
            id: uuidv4(),
            playerId: socket.id,
            playerName: currentPlayer.username,
            text: description,
            round: room.round
        };
        room.descriptions.push(newDesc);

        // Advance turn
        room.currentTurn = (room.currentTurn + 1) % room.participants.length;

        if (room.currentTurn === 0) { // All players have described for this round
            room.round += 1;
            if (room.round > room.maxRounds) {
                room.phase = 'voting';
                io.to(code).emit('startVoting', room);
                console.log(`Voting started in room ${code}`);
            } else {
                io.to(code).emit('nextRound', room);
                console.log(`Next round in room ${code}. Round: ${room.round}`);
            }
        }
        io.to(code).emit('roomUpdate', room); // Update all clients with new descriptions and turn
    });

    socket.on('imposterGuess', ({ code, guess }) => {
        const room = rooms[code];
        if (!room || room.phase !== 'playing' || socket.id !== room.imposterId) return;

        if (guess && guess.toLowerCase() === room.word.toLowerCase()) {
            room.winner = 'imposter';
            room.endReason = `${room.players.find(p => p.id === room.imposterId)?.username} correctly guessed the word!`;
            room.phase = 'ended';
            io.to(code).emit('gameEnd', room);
            console.log(`Imposter won in room ${code} by guessing the word.`);
        } else {
            io.to(socket.id).emit('wrongGuess');
            console.log(`Imposter made a wrong guess in room ${code}.`);
        }
    });

    socket.on('submitVote', ({ code, votedPlayerId }) => {
        const room = rooms[code];
        if (!room || room.phase !== 'voting') return;

        room.votes[socket.id] = votedPlayerId;

        // Check if all participants have voted
        const participants = room.leaderParticipates
            ? room.players
            : room.players.filter(p => p.id !== room.leaderId);

        if (Object.keys(room.votes).length === participants.length) {
            // Tally votes
            const tally = {};
            Object.values(room.votes).forEach(id => {
                tally[id] = (tally[id] || 0) + 1;
            });

            let maxVotes = 0;
            let suspectedImposterId = null;
            Object.entries(tally).forEach(([playerId, count]) => {
                if (count > maxVotes) {
                    maxVotes = count;
                    suspectedImposterId = playerId;
                }
            });

            if (suspectedImposterId === room.imposterId) {
                room.winner = 'players';
                room.endReason = `Players correctly identified ${room.players.find(p => p.id === room.imposterId)?.username} as the imposter!`;
            } else {
                room.winner = 'imposter';
                room.endReason = `Players failed to identify the imposter! The imposter was ${room.players.find(p => p.id === room.imposterId)?.username}.`;
            }
            room.phase = 'ended';
            io.to(code).emit('gameEnd', room);
            console.log(`Voting ended in room ${code}. Winner: ${room.winner}`);
        } else {
            io.to(code).emit('roomUpdate', room); // Update vote counts for others
        }
    });

    socket.on('leaderSkipTurn', ({ code }) => {
        const room = rooms[code];
        if (!room || room.leaderId !== socket.id || room.phase !== 'playing' || room.leaderParticipates) return;

        // Only allow leader to skip if they are not participating
        room.currentTurn = (room.currentTurn + 1) % room.participants.length;

        if (room.currentTurn === 0) { // All players have described for this round
            room.round += 1;
            if (room.round > room.maxRounds) {
                room.phase = 'voting';
                io.to(code).emit('startVoting', room);
                console.log(`Voting started in room ${code} by leader skip.`);
            } else {
                io.to(code).emit('nextRound', room);
                console.log(`Next round in room ${code} by leader skip. Round: ${room.round}`);
            }
        }
        io.to(code).emit('roomUpdate', room);
        console.log(`Leader skipped turn in room ${code}.`);
    });

    socket.on('resetGame', ({ code }) => {
        const room = rooms[code];
        if (!room || room.leaderId !== socket.id) return;

        room.inProgress = false;
        room.currentTurn = 0;
        room.imposterId = null;
        room.word = null;
        room.descriptions = [];
        room.round = 1;
        room.votes = {};
        room.phase = 'waiting';
        room.winner = null;
        room.endReason = null;
        io.to(code).emit('roomUpdate', room);
        console.log(`Game reset in room ${code}.`);
    });

    socket.on('disconnect', () => {
        console.log(`User disconnected: ${socket.id}`);
        // Find which room the disconnected user was in
        for (const code in rooms) {
            const room = rooms[code];
            const playerIndex = room.players.findIndex(p => p.id === socket.id);

            if (playerIndex !== -1) {
                room.players.splice(playerIndex, 1); // Remove player

                if (room.players.length === 0) {
                    delete rooms[code]; // Delete room if empty
                    console.log(`Room ${code} deleted as it's empty.`);
                } else {
                    // If leader disconnected, assign new leader
                    if (socket.id === room.leaderId) {
                        const newLeader = room.players[0];
                        room.leaderId = newLeader.id;
                        newLeader.isLeader = true;
                        console.log(`New leader for room ${code}: ${newLeader.username}`);
                    }
                    io.to(code).emit('roomUpdate', room); // Update remaining players
                }
                break;
            }
        }
    });
});

server.listen(4000, () => {
    console.log("🚀 Imposter Game Server running on port 4000");
});