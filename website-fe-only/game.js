// Game state variables
let tetris = null;
let gameState = {
    isPlaying: false,
    isPaused: false,
    currentScore: 0,
    currentLines: 0,
    currentLevel: 5,
    finalScore: 0,
    finalLines: 0,
    finalLevel: 0
};

// Leaderboard data (in production, this would be fetched from a server)
let leaderboardData = [
    { name: "Player One", score: 125000, level: 15, lines: 142 },
    { name: "Player Two", score: 98500, level: 13, lines: 115 },
    { name: "Player Three", score: 76200, level: 11, lines: 98 },
    { name: "Player Four", score: 65300, level: 10, lines: 87 },
    { name: "Player Five", score: 54100, level: 9, lines: 76 },
    { name: "Player Six", score: 39200, level: 7, lines: 58 },
    { name: "Player Seven", score: 30600, level: 6, lines: 48 },
    { name: "Player Eight", score: 22800, level: 5, lines: 39 },
    { name: "Player Nine", score: 16700, level: 4, lines: 31 },
    { name: "Player Ten", score: 10300, level: 3, lines: 22 }
];

// Wait for DOM to load
window.addEventListener('load', () => {
    initializeGame();
    setupEventListeners();
    updateLeaderboard();
});

/**
 * Initialize the Tetris game with custom theme colors
 */
function initializeGame() {
    const canvas = document.getElementById('tetris-canvas');
    
    // Define our blue-to-pink gradient color scheme
    // Each piece gets different shades of blue and pink
    const pieceColors = {
        // Z piece - Deep blue
        zColor: ['#1e3c72', '#2a5298'],
        // S piece - Blue-purple
        sColor: ['#4a69bd', '#5f7cdb'],
        // O piece - Purple
        oColor: ['#7c5ce6', '#9b7cf0'],
        // L piece - Purple-pink
        lColor: ['#a855f7', '#c084fc'],
        // J piece - Pink-purple
        jColor: ['#e056fd', '#e879f9'],
        // T piece - Pink
        tColor: ['#ff6fb5', '#ff8dc7'],
        // I piece - Light pink
        iColor: ['#ffa1c9', '#ffc0d9'],
        
        // Game over flood color
        gameOverColor: ['#ffffff', '#e0e0e0'],
        
        // Ghost piece - semi-transparent white
        ghostColor: ['rgba(255,255,255,0.2)', 'rgba(255,255,255,0.4)'],
        
        // Background colors
        backgroundColor: 'rgba(0, 0, 0, 0.3)',
        tetrisBackgroundColor: '#ffffff',
        borderColor: 'rgba(255, 255, 255, 0.3)',
        gridColor: 'rgba(255, 255, 255, 0.1)'
    };
    
    // Initialize ClassicTetris with our custom colors
    tetris = new ClassicTetris(canvas, {
        ...pieceColors,
        // Set board dimensions
        boardWidth: 10,
        boardHeight: 22,
        boardX: 30,
        boardY: -35,
        squareSide: 28,
        
        // HUD styling
        canvasFont: '16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        canvasFontColor: 'rgba(255, 255, 255, 0.9)',
        
        // Sound placeholders (ready for when sound files are provided)
        gameTheme: new Audio('../website-common-elements/tetris-theme.mp3'),
        // rotateSound: new Audio('rotate.mp3'),
        // moveSound: new Audio('move.mp3'),
        // setSound: new Audio('set.mp3'),
        // lineSound: new Audio('line.mp3'),
        // tetrisSound: new Audio('tetris.mp3'),
        // levelChangeSound: new Audio('level-up.mp3'),
        // pauseSound: new Audio('pause.mp3'),
        // gameOverSound: new Audio('game-over.mp3')
    });
    
    // Set up game event listeners
    setupGameEvents();
}

/**
 * Set up ClassicTetris event listeners
 */
function setupGameEvents() {
    // Game start
    tetris.on(ClassicTetris.GAME_START, (data) => {
        console.log('Game started', data);
        gameState.isPlaying = true;
        gameState.isPaused = false;
        updateButtonStates();
        hideGameOverOverlay();
    });
    
    // Game over
    tetris.on(ClassicTetris.GAME_OVER, (data) => {
        console.log('Game over', data);
        gameState.isPlaying = false;
        gameState.finalScore = data.score;
        gameState.finalLines = data.lines;
        gameState.finalLevel = data.level;
        showGameOverOverlay();
        updateButtonStates();
    });
    
    // Game pause
    tetris.on(ClassicTetris.GAME_PAUSE, (data) => {
        console.log('Game paused', data);
        gameState.isPaused = true;
        updateButtonStates();
    });
    
    // Game resume
    tetris.on(ClassicTetris.GAME_RESUME, (data) => {
        console.log('Game resumed', data);
        gameState.isPaused = false;
        updateButtonStates();
    });
    
    // Score change
    tetris.on(ClassicTetris.SCORE_CHANGE, (data) => {
        gameState.currentScore = data.newScore;
        document.getElementById('score-display').textContent = data.newScore.toLocaleString();
    });
    
    // Line clear
    tetris.on(ClassicTetris.LINE_CLEAR, (data) => {
        gameState.currentLines = data.newLines;
        document.getElementById('lines-display').textContent = data.newLines;
    });
    
    // Level change
    tetris.on(ClassicTetris.LEVEL_CHANGE, (data) => {
        gameState.currentLevel = data.newLevel;
        document.getElementById('level-display').textContent = data.newLevel;
    });
}

/**
 * Set up UI event listeners
 */
function setupEventListeners() {
    // Start/Stop button
    document.getElementById('start-stop-btn').addEventListener('click', () => {
        const startLevel = parseInt(document.getElementById('level-input').value);
        tetris.setStartLevel(startLevel);
        tetris.togglePlayPause();
    });
    
    // Quit button
    document.getElementById('quit-btn').addEventListener('click', () => {
        tetris.quit();
        gameState.isPlaying = false;
        gameState.isPaused = false;
        updateButtonStates();
        hideGameOverOverlay();
    });
    
    // Level input change
    document.getElementById('level-input').addEventListener('change', (e) => {
        const level = parseInt(e.target.value);
        if (level >= 0 && level <= 19) {
            document.getElementById('level-display').textContent = level;
        }
    });
    
    // Game over buttons
    document.getElementById('save-score-btn').addEventListener('click', showScoreModal);
    document.getElementById('play-again-btn').addEventListener('click', () => {
        hideGameOverOverlay();
        const startLevel = parseInt(document.getElementById('level-input').value);
        tetris.setStartLevel(startLevel);
        tetris.togglePlayPause();
    });
    
    // Modal buttons
    document.getElementById('score-form').addEventListener('submit', (e) => {
        e.preventDefault();
        saveScore();
    });
    
    document.getElementById('cancel-score').addEventListener('click', hideScoreModal);
}

/**
 * Update button states based on game state
 */
function updateButtonStates() {
    const startStopBtn = document.getElementById('start-stop-btn');
    const quitBtn = document.getElementById('quit-btn');
    
    if (gameState.isPlaying) {
        startStopBtn.textContent = gameState.isPaused ? 'Resume' : 'Pause';
        quitBtn.disabled = false;
    } else {
        startStopBtn.textContent = 'Start Game';
        quitBtn.disabled = true;
    }
}

/**
 * Show game over overlay
 */
function showGameOverOverlay() {
    document.getElementById('final-score').textContent = gameState.finalScore.toLocaleString();
    document.getElementById('game-over-overlay').classList.remove('hidden');
}

/**
 * Hide game over overlay
 */
function hideGameOverOverlay() {
    document.getElementById('game-over-overlay').classList.add('hidden');
}

/**
 * Show score entry modal
 */
function showScoreModal() {
    document.getElementById('modal-score').textContent = gameState.finalScore.toLocaleString();
    document.getElementById('modal-level').textContent = gameState.finalLevel;
    document.getElementById('modal-lines').textContent = gameState.finalLines;
    document.getElementById('score-modal').classList.remove('hidden');
    document.getElementById('player-name').focus();
}

/**
 * Hide score entry modal
 */
function hideScoreModal() {
    document.getElementById('score-modal').classList.add('hidden');
    document.getElementById('player-name').value = '';
}

/**
 * Save score to leaderboard
 */
function saveScore() {
    const playerName = document.getElementById('player-name').value.trim();
    
    if (playerName) {
        // Add new score to leaderboard
        leaderboardData.push({
            name: playerName,
            score: gameState.finalScore,
            level: gameState.finalLevel,
            lines: gameState.finalLines
        });
        
        // Sort leaderboard by score (descending)
        leaderboardData.sort((a, b) => b.score - a.score);
        
        // Keep only top 5 scores
        leaderboardData = leaderboardData.slice(0, 10);
        
        // Update display
        updateLeaderboard();
        
        // In production, you would save this to a server here
        console.log('Score saved:', {
            name: playerName,
            score: gameState.finalScore,
            level: gameState.finalLevel,
            lines: gameState.finalLines
        });
        
        // Close modal
        hideScoreModal();
        hideGameOverOverlay();
    }
}

/**
 * Update leaderboard display
 */
function updateLeaderboard() {
    const tbody = document.getElementById('leaderboard-body');
    tbody.innerHTML = '';
    
    // Only show top 5 scores
    const topScores = leaderboardData.slice(0, 10);
    
    topScores.forEach((entry, index) => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${index + 1}</td>
            <td>${entry.name}</td>
            <td>${entry.score.toLocaleString()}</td>
            <td>${entry.lines}</td>
        `;
        tbody.appendChild(row);
    });
}

// Log for debugging
console.log('Tetris game initialized with blue-pink gradient theme');