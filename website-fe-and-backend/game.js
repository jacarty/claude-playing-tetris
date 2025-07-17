// Game state variables
window.tetris = null;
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

// Initialization flag to prevent multiple calls
let isInitialized = false;

// Wait for DOM to load with enhanced dependency checking
window.addEventListener('load', () => {
    console.log('🎮 DOM loaded, starting initialization...');
    initializeGameSafely();
});

// Fallback initialization with dependency polling
document.addEventListener('DOMContentLoaded', () => {
    if (!isInitialized) {
        console.log('🎮 DOMContentLoaded fallback triggered');
        setTimeout(() => initializeGameSafely(), 100);
    }
});

/**
 * Enhanced initialization with dependency checking and retries
 */
function initializeGameSafely() {
    if (isInitialized) {
        console.log('🎮 Already initialized, skipping...');
        return;
    }

    console.log('🎮 Checking dependencies...');
    
    // Check if all required dependencies are available
    const dependencies = {
        ClassicTetris: typeof ClassicTetris !== 'undefined',
        TetrisAPI: typeof window.TetrisAPI !== 'undefined',
        LoadingState: typeof window.LoadingState !== 'undefined',
        Toast: typeof window.Toast !== 'undefined'
    };

    console.log('🎮 Dependencies status:', dependencies);

    const allDependenciesLoaded = Object.values(dependencies).every(loaded => loaded);

    if (!allDependenciesLoaded) {
        console.log('🎮 Not all dependencies loaded, retrying in 100ms...');
        setTimeout(() => initializeGameSafely(), 100);
        return;
    }

    // Check if required DOM elements exist
    const requiredElements = [
        'tetris-canvas',
        'leaderboard-body',
        'start-stop-btn',
        'quit-btn'
    ];

    const missingElements = requiredElements.filter(id => !document.getElementById(id));
    
    if (missingElements.length > 0) {
        console.log('🎮 Missing DOM elements:', missingElements, 'retrying in 100ms...');
        setTimeout(() => initializeGameSafely(), 100);
        return;
    }

    console.log('🎮 All dependencies and DOM elements ready, initializing...');
    
    try {
        // Set initialization flag
        isInitialized = true;

        // Initialize components
        initializeGame();
        setupEventListeners();
        
        // Load leaderboard with enhanced error handling
        loadLeaderboardWithRetry();
        
        console.log('🎮 Game initialization completed successfully');
        
    } catch (error) {
        console.error('🎮 Failed to initialize game:', error);
        isInitialized = false; // Reset flag to allow retry
        
        // Show user-friendly error
        if (window.Toast) {
            window.Toast.error('Failed to initialize game. Please refresh the page.');
        }
    }
}

/**
 * Load leaderboard with retry mechanism
 */
async function loadLeaderboardWithRetry(retries = 3) {
    console.log(`🏆 Loading leaderboard (attempts left: ${retries})...`);
    
    try {
        await loadLeaderboard();
        console.log('🏆 Leaderboard loaded successfully');
    } catch (error) {
        console.error('🏆 Failed to load leaderboard:', error);
        
        if (retries > 0) {
            console.log(`🏆 Retrying leaderboard load in 2 seconds... (${retries} attempts left)`);
            setTimeout(() => loadLeaderboardWithRetry(retries - 1), 2000);
        } else {
            console.error('🏆 All leaderboard load attempts failed');
            showLeaderboardError('Unable to load leaderboard. Please refresh the page.');
        }
    }
}

/**
 * Initialize the Tetris game with custom theme colors
 */
function initializeGame() {
    const canvas = document.getElementById('tetris-canvas');
    
    if (!canvas) {
        throw new Error('Canvas element not found');
    }
    
    // Define our blue-to-pink gradient color scheme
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
    window.tetris = new ClassicTetris(canvas, {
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
        gameTheme: new Audio('tetris-theme.mp3'),
    });
    
    // Set up game event listeners
    setupGameEvents();
}

/**
 * Set up ClassicTetris event listeners
 */
function setupGameEvents() {
    if (!window.tetris) {
        throw new Error('Tetris instance not available');
    }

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
        const scoreDisplay = document.getElementById('score-display');
        if (scoreDisplay) {
            scoreDisplay.textContent = data.newScore.toLocaleString();
        }
    });
    
    // Line clear
    tetris.on(ClassicTetris.LINE_CLEAR, (data) => {
        gameState.currentLines = data.newLines;
        const linesDisplay = document.getElementById('lines-display');
        if (linesDisplay) {
            linesDisplay.textContent = data.newLines;
        }
    });
    
    // Level change
    tetris.on(ClassicTetris.LEVEL_CHANGE, (data) => {
        gameState.currentLevel = data.newLevel;
        const levelDisplay = document.getElementById('level-display');
        if (levelDisplay) {
            levelDisplay.textContent = data.newLevel;
        }
    });
}

/**
 * Set up UI event listeners
 */
function setupEventListeners() {
    // Start/Stop button
    const startStopBtn = document.getElementById('start-stop-btn');
    if (startStopBtn) {
        startStopBtn.addEventListener('click', () => {
            const levelInput = document.getElementById('level-input');
            const startLevel = levelInput ? parseInt(levelInput.value) : 5;
            tetris.setStartLevel(startLevel);
            tetris.togglePlayPause();
        });
    }
    
    // Quit button
    const quitBtn = document.getElementById('quit-btn');
    if (quitBtn) {
        quitBtn.addEventListener('click', () => {
            tetris.quit();
            gameState.isPlaying = false;
            gameState.isPaused = false;
            updateButtonStates();
            hideGameOverOverlay();
        });
    }
    
    // Level input change
    const levelInput = document.getElementById('level-input');
    if (levelInput) {
        levelInput.addEventListener('change', (e) => {
            const level = parseInt(e.target.value);
            const levelDisplay = document.getElementById('level-display');
            if (level >= 0 && level <= 19 && levelDisplay) {
                levelDisplay.textContent = level;
            }
        });
    }
    
    // Game over buttons
    const saveScoreBtn = document.getElementById('save-score-btn');
    const playAgainBtn = document.getElementById('play-again-btn');
    
    if (saveScoreBtn) {
        saveScoreBtn.addEventListener('click', showScoreModal);
    }
    
    if (playAgainBtn) {
        playAgainBtn.addEventListener('click', () => {
            hideGameOverOverlay();
            const levelInput = document.getElementById('level-input');
            const startLevel = levelInput ? parseInt(levelInput.value) : 5;
            tetris.setStartLevel(startLevel);
            tetris.togglePlayPause();
        });
    }
    
    // Modal buttons
    const scoreForm = document.getElementById('score-form');
    const cancelScore = document.getElementById('cancel-score');
    
    if (scoreForm) {
        scoreForm.addEventListener('submit', (e) => {
            e.preventDefault();
            saveScore();
        });
    }
    
    if (cancelScore) {
        cancelScore.addEventListener('click', hideScoreModal);
    }
}

/**
 * Update button states based on game state
 */
function updateButtonStates() {
    const startStopBtn = document.getElementById('start-stop-btn');
    const quitBtn = document.getElementById('quit-btn');
    
    if (startStopBtn) {
        if (gameState.isPlaying) {
            startStopBtn.textContent = gameState.isPaused ? 'Resume' : 'Pause';
        } else {
            startStopBtn.textContent = 'Start Game';
        }
    }
    
    if (quitBtn) {
        quitBtn.disabled = !gameState.isPlaying;
    }
}

/**
 * Show game over overlay
 */
function showGameOverOverlay() {
    const finalScoreElement = document.getElementById('final-score');
    const gameOverOverlay = document.getElementById('game-over-overlay');
    
    if (finalScoreElement) {
        finalScoreElement.textContent = gameState.finalScore.toLocaleString();
    }
    
    if (gameOverOverlay) {
        gameOverOverlay.classList.remove('hidden');
    }
}

/**
 * Hide game over overlay
 */
function hideGameOverOverlay() {
    const gameOverOverlay = document.getElementById('game-over-overlay');
    if (gameOverOverlay) {
        gameOverOverlay.classList.add('hidden');
    }
}

/**
 * Show score entry modal
 */
function showScoreModal() {
    const modalScore = document.getElementById('modal-score');
    const modalLevel = document.getElementById('modal-level');
    const modalLines = document.getElementById('modal-lines');
    const scoreModal = document.getElementById('score-modal');
    const playerName = document.getElementById('player-name');
    
    if (modalScore) modalScore.textContent = gameState.finalScore.toLocaleString();
    if (modalLevel) modalLevel.textContent = gameState.finalLevel;
    if (modalLines) modalLines.textContent = gameState.finalLines;
    if (scoreModal) scoreModal.classList.remove('hidden');
    if (playerName) playerName.focus();
}

/**
 * Hide score entry modal
 */
function hideScoreModal() {
    const scoreModal = document.getElementById('score-modal');
    const playerName = document.getElementById('player-name');
    
    if (scoreModal) scoreModal.classList.add('hidden');
    if (playerName) playerName.value = '';
}

/**
 * Save score to leaderboard using API
 */
async function saveScore() {
    const playerNameInput = document.getElementById('player-name');
    const playerName = playerNameInput ? playerNameInput.value.trim() : '';
    
    if (!playerName) {
        if (window.Toast) {
            window.Toast.error('Please enter your name');
        }
        return;
    }
    
    // Check if API is available
    if (!window.TetrisAPI) {
        if (window.Toast) {
            window.Toast.error('API not loaded. Please refresh the page.');
        }
        return;
    }
    
    try {
        // Disable form while submitting
        const submitButton = document.querySelector('#score-form button[type="submit"]');
        const cancelButton = document.getElementById('cancel-score');
        
        if (submitButton) submitButton.disabled = true;
        if (cancelButton) cancelButton.disabled = true;
        
        // Submit score via API
        await window.TetrisAPI.submitScore(
            playerName,
            gameState.finalScore,
            gameState.finalLevel,
            gameState.finalLines
        );
        
        // Close modal on success
        hideScoreModal();
        hideGameOverOverlay();
        
        // Reload leaderboard to show new score
        await loadLeaderboard();
        
    } catch (error) {
        console.error('Failed to save score:', error);
        // Error toast is already shown by the API module
    } finally {
        // Re-enable form
        const submitButton = document.querySelector('#score-form button[type="submit"]');
        const cancelButton = document.getElementById('cancel-score');
        
        if (submitButton) submitButton.disabled = false;
        if (cancelButton) cancelButton.disabled = false;
    }
}

/**
 * Load leaderboard from API - Enhanced version with better error handling
 */
async function loadLeaderboard() {
    console.log('🏆 Starting loadLeaderboard...');
    
    // Check if API is available
    if (!window.TetrisAPI) {
        console.error('TetrisAPI not available');
        showLeaderboardError('API not loaded. Please refresh the page.');
        return;
    }
    
    if (!window.TetrisAPI.getLeaderboard) {
        console.error('TetrisAPI.getLeaderboard method not available');
        showLeaderboardError('Leaderboard service unavailable.');
        return;
    }
    
    try {
        console.log('🏆 Showing loading state...');
        
        // Show loading state manually (don't use LoadingState - it interferes with data)
        const tbody = document.getElementById('leaderboard-body');
        if (tbody) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="4" style="text-align: center; padding: 20px; color: rgba(255,255,255,0.6);">
                        Loading leaderboard...
                    </td>
                </tr>
            `;
        }
        
        console.log('🏆 Fetching leaderboard data...');
        
        // Fetch leaderboard data
        const leaderboardData = await window.TetrisAPI.getLeaderboard();
        
        console.log('🏆 Leaderboard data received:', {
            type: typeof leaderboardData,
            isArray: Array.isArray(leaderboardData),
            length: leaderboardData ? leaderboardData.length : 'N/A',
            data: leaderboardData
        });
        
        // Validate data format
        if (!Array.isArray(leaderboardData)) {
            throw new Error('Invalid leaderboard data format - expected array');
        }
        
        console.log('🏆 Updating leaderboard display...');
        
        // Update leaderboard display
        updateLeaderboard(leaderboardData);
        
        console.log('🏆 Leaderboard updated successfully');
        
    } catch (error) {
        console.error('🏆 Failed to load leaderboard:', error);
        showLeaderboardError('Failed to load leaderboard. Please try again.');
    } finally {
        console.log('🏆 Loading complete (no LoadingState cleanup needed)');
        // Note: We don't use LoadingState.hide() because it would overwrite our data
    }
}

/**
 * Helper function to show leaderboard error messages
 */
function showLeaderboardError(message) {
    const tbody = document.getElementById('leaderboard-body');
    if (tbody) {
        tbody.innerHTML = `
            <tr>
                <td colspan="4" style="text-align: center; padding: 20px; color: rgba(255,255,255,0.6);">
                    ${message}
                </td>
            </tr>
        `;
    }
}

/**
 * Update leaderboard display - Enhanced version with better validation
 */
function updateLeaderboard(leaderboardData = []) {
    console.log('🏆 updateLeaderboard called with:', leaderboardData);
    
    const tbody = document.getElementById('leaderboard-body');
    
    if (!tbody) {
        console.error('leaderboard-body element not found');
        return;
    }
    
    // Clear existing content
    tbody.innerHTML = '';
    
    if (leaderboardData.length === 0) {
        // Show empty state
        const row = document.createElement('tr');
        row.innerHTML = `
            <td colspan="4" style="text-align: center; padding: 20px; color: rgba(255,255,255,0.6);">
                No scores yet. Be the first!
            </td>
        `;
        tbody.appendChild(row);
        console.log('🏆 Displayed empty state');
        return;
    }
    
    // Display leaderboard entries
    let validEntries = 0;
    leaderboardData.forEach((entry, index) => {
        // Validate entry data
        if (!entry || typeof entry !== 'object') {
            console.warn('Invalid leaderboard entry:', entry);
            return;
        }
        
        const row = document.createElement('tr');
        
        // Add special styling for top 3
        if (index < 3) {
            row.classList.add(`rank-${index + 1}`);
        }
        
        // Extract data with fallbacks for different possible field names
        const playerName = entry.playerName || entry.name || entry.player || 'Unknown';
        const score = entry.score || 0;
        const lines = entry.lines || entry.linesCleared || 0;
        const rank = entry.rank || (index + 1);
        
        row.innerHTML = `
            <td>${rank}</td>
            <td>${escapeHtml(playerName)}</td>
            <td>${score.toLocaleString()}</td>
            <td>${lines}</td>
        `;
        tbody.appendChild(row);
        validEntries++;
    });
    
    console.log(`🏆 Leaderboard updated with ${validEntries} valid entries out of ${leaderboardData.length} total`);
}

/**
 * Escape HTML to prevent XSS attacks
 */
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Reload leaderboard periodically (every 30 seconds)
setInterval(() => {
    // Only reload if initialized and not in game or showing modal
    if (isInitialized && 
        !gameState.isPlaying && 
        document.getElementById('score-modal')?.classList.contains('hidden') !== false &&
        document.getElementById('game-over-overlay')?.classList.contains('hidden') !== false) {
        
        console.log('🏆 Periodic leaderboard reload...');
        loadLeaderboard();
    }
}, 30000);

// Enhanced logging for debugging
console.log('🎮 Tetris game script loaded, waiting for initialization...');