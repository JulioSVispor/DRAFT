const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const bodyParser = require('body-parser');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const app = express();
const server = http.createServer(app);
const io = socketIo(server);
const port = 3003;
const JWT_SECRET = 'your_secret_key'; // Use a more secure key in a real application

app.use(express.static('public'));
app.use(bodyParser.json());

// User database
const DB_FILE = './users.json';

// Helper function to read the database
function readUsers() {
  if (!fs.existsSync(DB_FILE)) {
    return {};
  }
  const data = fs.readFileSync(DB_FILE);
  return JSON.parse(data);
}

// Helper function to write to the database
function writeUsers(users) {
  fs.writeFileSync(DB_FILE, JSON.stringify(users, null, 2));
}

// Player database
const PLAYERS_FILE = './players.json';

// Helper function to read the players database
function readPlayers() {
  if (!fs.existsSync(PLAYERS_FILE)) {
    return [];
  }
  const data = fs.readFileSync(PLAYERS_FILE);
  return JSON.parse(data);
}

// Helper function to write to the players database
function writePlayers(players) {
  fs.writeFileSync(PLAYERS_FILE, JSON.stringify(players, null, 2));
}

// Registration endpoint
app.post('/api/register', async (req, res) => {
  const { username, password } = req.body;
  const users = readUsers();

  if (users[username]) {
    return res.status(400).json({ message: 'User already exists' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  users[username] = { password: hashedPassword, isAdmin: false };
  writeUsers(users);

  res.status(201).json({ message: 'User registered successfully' });
});

// Login endpoint
// Middleware to authenticate token
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (token == null) return res.sendStatus(401); // No token

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.sendStatus(403); // Invalid token
    req.user = user;
    next();
  });
}

// Middleware to check if user is admin
function isAdmin(req, res, next) {
  if (!req.user || !req.user.isAdmin) {
    return res.status(403).json({ message: 'Forbidden: Admin access required' });
  }
  next();
}

app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  const users = readUsers();
  const logStream = fs.createWriteStream('login.log', { flags: 'a' });

  const user = users[username];
  if (!user) {
    logStream.write(`[${new Date().toISOString()}] Failed login attempt for username: ${username}\n`);
    return res.status(400).json({ message: 'Invalid credentials' });
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    logStream.write(`[${new Date().toISOString()}] Failed login attempt for username: ${username}\n`);
    return res.status(400).json({ message: 'Invalid credentials' });
  }

  logStream.write(`[${new Date().toISOString()}] Successful login for username: ${username}\n`);
  const token = jwt.sign({ username, isAdmin: user.isAdmin }, JWT_SECRET, { expiresIn: '1h' });
  res.json({ token });
});

// Endpoint to get teams
app.get('/api/teams', (req, res) => {
  fs.readFile('teams.json', 'utf8', (err, data) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: 'Error reading teams data' });
    }
    res.json(JSON.parse(data));
  });
});

// Endpoint to choose a team
app.post('/api/choose-team', (req, res) => {
  const { username, team } = req.body;
  const users = readUsers();

  if (!users[username]) {
    return res.status(404).json({ message: 'User not found' });
  }

  users[username].team = team;
  writeUsers(users);

  res.json({ message: `Team ${team} chosen for user ${username}` });
});

// Endpoint to set a user as admin (admin only)
app.post('/api/set-admin', authenticateToken, isAdmin, (req, res) => {
  const { username, isAdmin } = req.body;
  const users = readUsers();

  if (!users[username]) {
    return res.status(404).json({ message: 'User not found' });
  }

  users[username].isAdmin = isAdmin;
  writeUsers(users);

  res.json({ message: `User ${username} admin status set to ${isAdmin}` });
});

// API to add a new player (Admin only)
app.post('/api/players', authenticateToken, isAdmin, (req, res) => {
  const { playerName } = req.body;
  if (!playerName) {
    return res.status(400).json({ message: 'Player name is required' });
  }
  let currentPlayers = readPlayers();
  if (currentPlayers.includes(playerName)) {
    return res.status(409).json({ message: 'Player already exists' });
  }
  currentPlayers.push(playerName);
  writePlayers(currentPlayers);
  players = currentPlayers; // Update global players array
  io.emit('players_updated', players); // Notify clients
  res.status(201).json({ message: 'Player added successfully', player: playerName });
});

// API to update a player's name (Admin only)
app.put('/api/players/:oldName', authenticateToken, isAdmin, (req, res) => {
  const { oldName } = req.params;
  const { newName } = req.body;
  if (!newName) {
    return res.status(400).json({ message: 'New player name is required' });
  }
  let currentPlayers = readPlayers();
  const index = currentPlayers.indexOf(oldName);
  if (index === -1) {
    return res.status(404).json({ message: 'Player not found' });
  }
  if (currentPlayers.includes(newName)) {
    return res.status(409).json({ message: 'New player name already exists' });
  }
  currentPlayers[index] = newName;
  writePlayers(currentPlayers);
  players = currentPlayers; // Update global players array
  io.emit('players_updated', players); // Notify clients
  res.json({ message: 'Player updated successfully', oldName: oldName, newName: newName });
});

// API to delete a player (Admin only)
app.delete('/api/players/:playerName', authenticateToken, isAdmin, (req, res) => {
  const { playerName } = req.params;
  let currentPlayers = readPlayers();
  const initialLength = currentPlayers.length;
  currentPlayers = currentPlayers.filter(p => p !== playerName);
  if (currentPlayers.length === initialLength) {
    return res.status(404).json({ message: 'Player not found' });
  }
  writePlayers(currentPlayers);
  players = currentPlayers; // Update global players array
  io.emit('players_updated', players); // Notify clients
  res.json({ message: 'Player deleted successfully', player: playerName });
});

// Função shuffle
function shuffleArray(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
}

let draftOrder = [];
let currentPick = 0;
let draftStarted = false;
const MAX_PICKS = 20; // Total de escolhas no draft
let players = [];
let draftedPlayers = [];
let teams = {};

// Load teams and players on startup
fs.readFile('teams.json', 'utf8', (err, data) => {
    if (err) {
        console.error('Error reading teams.json:', err);
        return;
    }
    teams = JSON.parse(data).teams.reduce((acc, teamName) => {
        acc[teamName] = [];
        return acc;
    }, {});
    console.log('Teams loaded:', Object.keys(teams));
});

// Load players from players.json
fs.readFile('players.json', 'utf8', (err, data) => {
    if (err) {
        console.error('Error reading players.json:', err);
        return;
    }
    players = JSON.parse(data);
    console.log('Players loaded:', players.length);
});

io.on('connection', (socket) => {
    console.log('a user connected');

    // Send initial data to the newly connected client
    socket.emit('initial_data', { 
        draftStarted: draftStarted, 
        currentPick: draftOrder[currentPick % draftOrder.length], 
        teams: teams, 
        players: players,
        draftedPlayers: draftedPlayers
    });

    socket.on('start_draft', (data) => {
        // Ensure only admin can start the draft
        if (!data || !data.isAdmin) {
            socket.emit('message', 'Forbidden: Admin access required to start draft.');
            return;
        }

        if (!draftStarted && Object.keys(teams).length > 0 && players.length >= MAX_PICKS) {
            draftStarted = true;
            draftOrder = shuffleArray(Object.keys(teams));
            currentPick = 0;
            io.emit('draft_started', draftOrder[currentPick % draftOrder.length]);
            console.log('Draft started. Initial order:', draftOrder);
        } else if (draftStarted) {
            socket.emit('message', 'Draft already in progress.');
        } else if (Object.keys(teams).length === 0) {
            socket.emit('message', 'No teams loaded. Cannot start draft.');
        } else if (players.length < MAX_PICKS) {
            socket.emit('message', `Not enough players for draft. Need at least ${MAX_PICKS}.`);
        }
    });

    socket.on('make_pick', (player) => {
        if (draftStarted && currentPick < MAX_PICKS) {
            const pickingTeam = draftOrder[currentPick % draftOrder.length];
            if (players.includes(player)) {
                // Remove player from available players
                players = players.filter(p => p !== player);
                // Add player to drafted players and team roster
                teams[pickingTeam].push(player);

                io.emit('player_picked', { player: player, team: pickingTeam });
                console.log(`${pickingTeam} picked ${player}`);

                currentPick++;

                if (currentPick < MAX_PICKS) {
                    const nextPickingTeam = draftOrder[currentPick % draftOrder.length];
                    io.emit('next_pick', nextPickingTeam);
                    console.log('Next pick by:', nextPickingTeam);
                } else {
                    draftStarted = false;
                    io.emit('draft_ended', 'All players drafted!');
                    console.log('Draft ended.');
                }
            } else {
                socket.emit('message', 'Player not available or already picked.');
            }
        } else if (!draftStarted) {
            socket.emit('message', 'Draft has not started.');
        } else if (currentPick >= MAX_PICKS) {
            socket.emit('message', 'Draft has ended.');
        }
    });

    socket.on('request_update', () => {
        socket.emit('initial_data', { 
            draftStarted: draftStarted, 
            currentPick: draftOrder[currentPick % draftOrder.length], 
            teams: teams, 
            players: players,
            draftedPlayers: draftedPlayers
        });
    });

    socket.on('disconnect', () => {
        console.log('user disconnected');
    });
});
server.listen(port, () => {
  console.log(`Servidor rodando em http://localhost:${port}`);
});