document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const startBtn = document.getElementById('startBtn');
  const logoutBtn = document.getElementById('logoutBtn');
  const authContainer = document.getElementById('auth-container');
  const draftContainer = document.getElementById('draft-container');
  const resultadoDiv = document.getElementById('resultado');
  const teamSelect = document.getElementById('team-select');
  const playersContainer = document.getElementById('players-container');
  const makePickBtn = document.getElementById('makePickBtn');
  const playerSearchInput = document.getElementById('playerSearchInput');
  const currentPickingTeamSpan = document.getElementById('currentPickingTeam');
  const availablePlayersDiv = document.getElementById('availablePlayers');
  const draftedPlayersDiv = document.getElementById('draftedPlayers');
  const teamsRosterDiv = document.getElementById('teamsRoster');

  const socket = io(); // Initialize Socket.IO

  let teamsData = {};

  // Function to fetch teams and populate dropdown
  async function fetchTeams() {
    try {
      const response = await fetch('/api/teams');
      teamsData = await response.json();
      teamSelect.innerHTML = '<option value="">Selecione um time</option>';
      teamsData.teams.forEach(team => {
        const option = document.createElement('option');
        option.value = team.name;
        option.textContent = team.name;
        teamSelect.appendChild(option);
      });
    } catch (error) {
      console.error('Error fetching teams:', error);
    }
  }

  // Function to display players for a selected team
  function displayPlayers(teamName) {
    playersContainer.innerHTML = '';
    const team = teamsData.teams.find(t => t.name === teamName);
    if (team) {
      team.players.forEach(player => {
        const span = document.createElement('span');
        span.className = 'badge badge-info mr-2 mb-2 p-2';
        span.textContent = player;
        playersContainer.appendChild(span);
      });
    }
  }

  // Event listener for team selection
  teamSelect.addEventListener('change', () => {
    displayPlayers(teamSelect.value);
  });

  // Check for token on page load
  const token = localStorage.getItem('token');
  if (token) {
    authContainer.style.display = 'none';
    draftContainer.style.display = 'block';
    fetchTeams();
  }

  // Register form submission
  registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const username = document.getElementById('register-username').value;
    const password = document.getElementById('register-password').value;

    try {
      const response = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await response.json();
      alert(data.message);
      if (response.ok) {
        registerForm.reset();
      }
    } catch (error) {
      alert('Erro durante o registro: ' + error.message);
      console.error(error);
    }
  });

  // Login form submission
  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const username = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;

    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Erro desconhecido');
      }

      const data = await response.json();
      localStorage.setItem('token', data.token);
      authContainer.style.display = 'none';
      draftContainer.style.display = 'block';
      fetchTeams();
    } catch (error) {
      alert(`Falha no login: ${error.message}`);
      console.error(error);
    }
  });

  // Logout button
  logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('token');
    authContainer.style.display = 'block';
    draftContainer.style.display = 'none';
    resultadoDiv.textContent = '';
    teamSelect.innerHTML = '';
    playersContainer.innerHTML = '';
  });

  // Start draft button
  startBtn.addEventListener('click', () => {
    socket.emit('start_draft');
    startBtn.disabled = true;
    startBtn.innerHTML = '<span class="spinner-border spinner-border-sm mr-2" role="status" aria-hidden="true"></span>Iniciando...';
  });

  // Make pick button
  makePickBtn.addEventListener('click', () => {
    const selectedPlayer = playerSearchInput.value;
    if (selectedPlayer) {
      socket.emit('make_pick', selectedPlayer);
      playerSearchInput.value = ''; // Clear input after pick
    } else {
      alert('Please select a player to pick.');
    }
  });

  // Socket.IO event handlers
  socket.on('initial_data', (data) => {
    console.log('Initial data:', data);
    updateDraftUI(data);
  });

  socket.on('draft_started', (pickingTeam) => {
    resultadoDiv.textContent = 'Draft started!';
    currentPickingTeamSpan.textContent = pickingTeam;
    startBtn.style.display = 'none'; // Hide start button once draft begins
    makePickBtn.style.display = 'block'; // Show make pick button
  });

  socket.on('next_pick', (pickingTeam) => {
    resultadoDiv.textContent = `Next pick by: ${pickingTeam}`;
    currentPickingTeamSpan.textContent = pickingTeam;
  });

  socket.on('player_picked', (data) => {
    resultadoDiv.textContent = `${data.team} picked ${data.player}`;
    // Request updated data to refresh UI
    socket.emit('request_update'); 
  });

  socket.on('draft_ended', (message) => {
    resultadoDiv.textContent = message;
    currentPickingTeamSpan.textContent = '';
    makePickBtn.style.display = 'none';
    startBtn.style.display = 'block'; // Show start button again for new draft
    startBtn.disabled = false;
    startBtn.innerHTML = '<i class="fas fa-play"></i> Iniciar Draft';
  });

  socket.on('message', (message) => {
    alert(message);
  });

  // Function to update the entire draft UI
  function updateDraftUI(data) {
    // Update current picking team
    if (data.draftStarted) {
      currentPickingTeamSpan.textContent = data.currentPick;
      startBtn.style.display = 'none';
      makePickBtn.style.display = 'block';
    } else {
      currentPickingTeamSpan.textContent = 'Draft not started.';
      startBtn.style.display = 'block';
      makePickBtn.style.display = 'none';
    }

    // Update available players
    availablePlayersDiv.innerHTML = '';
    data.players.forEach(player => {
      const playerItem = document.createElement('div');
      playerItem.className = 'player-item badge badge-secondary p-2 m-1';
      playerItem.textContent = player;
      playerItem.onclick = () => playerSearchInput.value = player;
      availablePlayersDiv.appendChild(playerItem);
    });

    // Update drafted players
    draftedPlayersDiv.innerHTML = '';
    data.draftedPlayers.forEach(dp => {
      const draftedItem = document.createElement('div');
      draftedItem.className = 'drafted-item badge badge-success p-2 m-1';
      draftedItem.textContent = `${dp.player} (${dp.team})`;
      draftedPlayersDiv.appendChild(draftedItem);
    });

    // Update teams roster
    teamsRosterDiv.innerHTML = '';
    for (const teamName in data.teams) {
      const teamCard = document.createElement('div');
      teamCard.className = 'card mb-2';
      teamCard.innerHTML = `
        <div class="card-header">${teamName}</div>
        <div class="card-body">
          ${data.teams[teamName].length > 0 ? data.teams[teamName].map(p => `<span class="badge badge-info m-1">${p}</span>`).join('') : 'Nenhum jogador draftado ainda.'}
        </div>
      `;
      teamsRosterDiv.appendChild(teamCard);
    }
  }

  // Request update from server when client connects or after a pick
  socket.on('connect', () => {
    socket.emit('request_update');
  });

  // Add a new event listener for 'request_update' on the server side
  // This will be handled in server.js, but it's good to note here.

  // Filter players based on search input
  playerSearchInput.addEventListener('input', () => {
    const searchTerm = playerSearchInput.value.toLowerCase();
    Array.from(availablePlayersDiv.children).forEach(playerItem => {
      const playerName = playerItem.textContent.toLowerCase();
      if (playerName.includes(searchTerm)) {
        playerItem.style.display = 'block';
      } else {
        playerItem.style.display = 'none';
      }
    });
  });

});