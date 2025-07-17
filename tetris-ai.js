/**
 * Tetris AI Bot
 * Version: 1.4 (Leaderboard Submission)
 * Description: AI that implements a true lookahead planner and an adaptive, single-action
 * execution model. This version adds functionality to automatically submit scores.
 * Author: Claude / Gemini / James Carty
 * Date: 2025-07-10
 */

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

class TetrisAI {
    constructor() {
        this.browser = null;
        this.page = null;
        this.gameRunning = false;
        this.bestScore = 0;
        this.lastLines = 0;
        this.debugMode = true;

        this.version = '1.4.0';
        this.sessionId = new Date().toISOString().replace(/[:.]/g, '-');
        this.logDir = path.join(__dirname, 'logs');
        this.logFile = null;

        // Heuristic weights from the proven v1.6.0 model
        this.weights = {
            aggregateHeight: -0.6,
            completedLines: 0.8,
            holes: -0.5,
            bumpiness: -0.2,
            wellDepth: -0.7,
            columnTransitions: -0.4,
            rowTransitions: -0.4,
            buriedHoles: -1.0,
        };

        this.initializeLogging();
    }

    initializeLogging() {
        if (!fs.existsSync(this.logDir)) {
            fs.mkdirSync(this.logDir, { recursive: true });
        }
        const logFileName = `tetris-ai-${this.sessionId}.txt`;
        this.logFile = path.join(this.logDir, logFileName);
        const header = [
            '='.repeat(60),
            `Tetris AI Session Log`,
            `Version: ${this.version}`,
            `Session ID: ${this.sessionId}`,
            `Start Time: ${new Date().toISOString()}`,
            '='.repeat(60),
            ''
        ].join('\n');
        fs.writeFileSync(this.logFile, header);
    }

    log(message, data = null) {
        const timestamp = new Date().toISOString();
        let logEntry = `[${timestamp}] ${message}`;
        if (data) {
            logEntry += '\n' + JSON.stringify(data, null, 2);
        }
        console.log(message);
        fs.appendFileSync(this.logFile, logEntry + '\n');
    }

    async initialize(gameUrl) {
        this.log('Initializing Tetris AI...');
        this.browser = await chromium.launch({
            headless: false,
            args: ['--disable-blink-features=AutomationControlled']
        });
        this.page = await this.browser.newPage();
        this.log(`Navigating to: ${gameUrl}`);
        await this.page.goto(gameUrl, { waitUntil: 'networkidle' });
        await this.page.waitForFunction(() => typeof window.tetris !== 'undefined', null, { timeout: 10000 });
        this.log('Game logic (window.tetris) is ready.');
    }

    async startGame() {
        this.log('Starting new game...');
        try {
            this.log('Waiting for start button to become visible...');
            await this.page.waitForSelector('#start-stop-btn', { state: 'visible', timeout: 5000 });
            this.log('Start button is visible.');
            await this.page.click('#start-stop-btn');
            this.log('✅ Clicked start button.');
            await this.page.waitForTimeout(1000);
            this.gameRunning = true;
            this.log('Game initialization complete.');
        } catch (error) {
            this.log(`Error starting game: ${error.message}`);
            this.gameRunning = false;
            throw error;
        }
    }

    async readGameState() {
        try {
            return await this.page.evaluate(() => {
                if (typeof tetris === 'undefined' || tetris.gameState > 2) return null;
                return {
                    board: tetris.board,
                    piece: tetris.piece,
                    nextPiece: tetris.next,
                    score: tetris.score,
                    lines: tetris.lines,
                    level: tetris.level,
                    gameState: tetris.gameState,
                    pieceX: tetris.piecePosition[0],
                    pieceY: tetris.piecePosition[1],
                    pieceRotation: tetris.pieceRotation
                };
            });
        } catch (error) {
            this.log(`Error reading game state: ${error.message}`);
            return null;
        }
    }

    // =====================================================================
    // == ADVANCED STRATEGY & EVALUATION FUNCTIONS
    // =====================================================================

    findBestPlacement(board, currentPiece, nextPiece) {
        let bestScore = -Infinity;
        let bestPlacement = null;

        for (let r1 = 0; r1 < 4; r1++) {
            const pieceWidth1 = this.getPieceWidth(currentPiece, r1);
            for (let x1 = -2; x1 <= board[0].length - pieceWidth1 + 2; x1++) {
                const dropY1 = this.findDropPosition(board, currentPiece, x1, r1);
                if (dropY1 === null) continue;

                const boardAfterMove1 = board.map(row => [...row]);
                this.placePieceOnBoard(boardAfterMove1, currentPiece, x1, dropY1, r1);

                let bestLookaheadScore = -Infinity;

                if (!nextPiece) {
                    bestLookaheadScore = this.evaluateBoard(boardAfterMove1);
                } else {
                    for (let r2 = 0; r2 < 4; r2++) {
                        const pieceWidth2 = this.getPieceWidth(nextPiece, r2);
                        for (let x2 = -2; x2 <= boardAfterMove1[0].length - pieceWidth2 + 2; x2++) {
                            const dropY2 = this.findDropPosition(boardAfterMove1, nextPiece, x2, r2);
                            if (dropY2 === null) continue;

                            const boardAfterMove2 = boardAfterMove1.map(row => [...row]);
                            this.placePieceOnBoard(boardAfterMove2, nextPiece, x2, dropY2, r2);
                            
                            const score = this.evaluateBoard(boardAfterMove2);

                            if (score > bestLookaheadScore) {
                                bestLookaheadScore = score;
                            }
                        }
                    }
                }

                if (bestLookaheadScore > bestScore) {
                    bestScore = bestLookaheadScore;
                    bestPlacement = { x: x1, y: dropY1, rotation: r1, score: bestScore };
                }
            }
        }
        
        return bestPlacement;
    }

    evaluateBoard(board) {
        const linesCleared = this.countCompletedLines(board);
        const { aggregateHeight, bumpiness, columnHeights } = this.getHeightMetrics(board);
        const { holes, columnTransitions, buriedHoles } = this.getHoleAndTransitionMetrics(board, columnHeights);
        const rowTransitions = this.getRowTransitionMetrics(board);
        const wellDepth = this.getWellDepthMetrics(columnHeights);
        
        let score = 0;
        score += linesCleared * this.weights.completedLines;
        score += aggregateHeight * this.weights.aggregateHeight;
        score += holes * this.weights.holes;
        score += bumpiness * this.weights.bumpiness;
        score += wellDepth * this.weights.wellDepth;
        score += columnTransitions * this.weights.columnTransitions;
        score += rowTransitions * this.weights.rowTransitions;
        score += buriedHoles * this.weights.buriedHoles;
        
        return score;
    }
    
    // =====================================================================
    // == HELPER & UTILITY FUNCTIONS
    // =====================================================================
    
    getHeightMetrics(board) {
        const columnHeights = new Array(board[0].length).fill(0);
        let aggregateHeight = 0;
        for (let c = 0; c < board[0].length; c++) {
            for (let r = 0; r < board.length; r++) {
                if (board[r][c] !== -1) {
                    columnHeights[c] = board.length - r;
                    break;
                }
            }
            aggregateHeight += columnHeights[c];
        }

        let bumpiness = 0;
        for (let i = 0; i < columnHeights.length - 1; i++) {
            bumpiness += Math.abs(columnHeights[i] - columnHeights[i + 1]);
        }

        return { aggregateHeight, bumpiness, columnHeights };
    }

    getHoleAndTransitionMetrics(board, columnHeights) {
        let holes = 0;
        let columnTransitions = 0;
        let buriedHoles = 0;

        for (let c = 0; c < board[0].length; c++) {
            let inBlock = false;
            for (let r = board.length - columnHeights[c]; r < board.length; r++) {
                if (r < 0) continue;
                const isFilled = board[r][c] !== -1;
                if (isFilled) {
                    inBlock = true;
                } else if (inBlock) {
                    holes++;
                    buriedHoles += (r - (board.length - columnHeights[c]));
                }

                if (r > 0) {
                    if ((board[r-1][c] === -1) !== (board[r][c] === -1)) {
                         columnTransitions++;
                    }
                }
            }
        }
        return { holes, columnTransitions, buriedHoles };
    }

    getRowTransitionMetrics(board) {
        let rowTransitions = 0;
        for (let r = 0; r < board.length; r++) {
            for (let c = 0; c < board[0].length - 1; c++) {
                if ((board[r][c] === -1) !== (board[r][c+1] === -1)) {
                    rowTransitions++;
                }
            }
        }
        return rowTransitions;
    }

    getWellDepthMetrics(columnHeights) {
        let maxWellDepth = 0;
        for (let c = 0; c < columnHeights.length; c++) {
            const leftHeight = c > 0 ? columnHeights[c - 1] : 20;
            const rightHeight = c < columnHeights.length - 1 ? columnHeights[c + 1] : 20;
            const wellDepth = Math.min(leftHeight, rightHeight) - columnHeights[c];
            if (wellDepth > maxWellDepth) {
                maxWellDepth = wellDepth;
            }
        }
        return maxWellDepth;
    }

    getPieceWidth(piece, rotation) {
        const shape = this.getPieceShape(piece, rotation);
        if (!shape) return 0;
        let minX = Infinity, maxX = -Infinity;
        for (let r = 0; r < shape.length; r++) {
            for (let c = 0; c < shape[r].length; c++) {
                if (shape[r][c]) {
                    minX = Math.min(minX, c);
                    maxX = Math.max(maxX, c);
                }
            }
        }
        return maxX - minX + 1;
    }

    findDropPosition(board, piece, x, rotation) {
        let dropY = -2;
        while (this.canPlacePiece(board, piece, x, dropY + 1, rotation)) {
            dropY++;
        }
        return dropY < 0 ? null : dropY;
    }

    canPlacePiece(board, piece, x, y, rotation) {
        const shape = this.getPieceShape(piece, rotation);
        if (!shape) return false;
        for (let i = 0; i < shape.length; i++) {
            for (let j = 0; j < shape[i].length; j++) {
                if (shape[i][j] === 1) {
                    const boardX = x + j;
                    const boardY = y + i;
                    if (boardX < 0 || boardX >= board[0].length || boardY >= board.length || (boardY >= 0 && board[boardY][boardX] !== -1)) {
                        return false;
                    }
                }
            }
        }
        return true;
    }

    getPieceShape(piece, rotation) {
        if (!piece || !piece.rot || !piece.rot[rotation]) return null;
        return piece.rot[rotation];
    }

    placePieceOnBoard(board, piece, x, y, rotation) {
        const shape = this.getPieceShape(piece, rotation);
        if (!shape) return;
        for (let i = 0; i < shape.length; i++) {
            for (let j = 0; j < shape[i].length; j++) {
                if (shape[i][j] === 1) {
                    const boardX = x + j;
                    const boardY = y + i;
                    if (boardX >= 0 && boardX < board[0].length && boardY >= 0 && boardY < board.length) {
                        board[boardY][boardX] = piece.id || 1;
                    }
                }
            }
        }
    }

    countCompletedLines(board) {
        return board.reduce((count, row) => count + (row.every(cell => cell !== -1) ? 1 : 0), 0);
    }
    
    // =====================================================================
    // == ADAPTIVE GAMEPLAY LOOP & MOVE EXECUTION
    // =====================================================================

    getBestSingleMove(gameState, bestPlacement) {
        if (!bestPlacement) return 'hardDrop';

        if (bestPlacement.rotation !== gameState.pieceRotation) {
            return 'rotate';
        }
        if (bestPlacement.x < gameState.pieceX) {
            return 'left';
        }
        if (bestPlacement.x > gameState.pieceX) {
            return 'right';
        }
        return 'hardDrop';
    }

    async makeSingleMove(action) {
        const keyMap = {
            'left': 'ArrowLeft',
            'right': 'ArrowRight',
            'rotate': 'ArrowUp',
            'hardDrop': 'Space'
        };
        if (keyMap[action]) {
            await this.page.keyboard.press(keyMap[action]);
        }
    }

    async playGame() {
        this.log('Starting AI game loop with final adaptive strategy...');
        let actionCount = 0;

        while (this.gameRunning) {
            const gameState = await this.readGameState();

            if (!gameState || !gameState.piece || gameState.gameState > 2) {
                if (await this.page.isVisible('#game-over-overlay:not(.hidden)')) {
                    this.log('Game Over detected by overlay.');
                    this.gameRunning = false;
                }
                await this.page.waitForTimeout(100);
                continue;
            }

            if (gameState.score > this.bestScore) {
                this.bestScore = gameState.score;
            }
            if (gameState.lines > this.lastLines) {
                this.log(`✅ ${gameState.lines - this.lastLines} line(s) cleared! Total: ${gameState.lines}`);
                this.lastLines = gameState.lines;
            }

            const bestPlacement = this.findBestPlacement(gameState.board, gameState.piece, gameState.nextPiece);

            if (bestPlacement) {
                const nextMove = this.getBestSingleMove(gameState, bestPlacement);
                await this.makeSingleMove(nextMove);
                actionCount++;
            }

            await this.page.waitForTimeout(50);
        }
        await this.logFinalSummary(actionCount);
    }

    // =====================================================================
    // == POST-GAME & CLEANUP
    // =====================================================================

    async submitScore() {
        try {
            this.log('Attempting to submit score to leaderboard...');
            const saveButtonSelector = '#save-score-btn'; // From game.js

            await this.page.waitForSelector(saveButtonSelector, { state: 'visible', timeout: 5000 });
            await this.page.click(saveButtonSelector);
            this.log('Clicked "Save to Leaderboard".');

            const nameInputSelector = '#player-name'; // From game.js
            await this.page.waitForSelector(nameInputSelector, { state: 'visible', timeout: 5000 });
            
            const botName = `AIBot-${this.sessionId.slice(-12)}`;
            await this.page.fill(nameInputSelector, botName);
            this.log(`Entered name: ${botName}`);

            // The 'SAVE' button is a submit button inside the form.
            const submitButtonSelector = '#score-form button[type="submit"]'; // From game.js
            await this.page.click(submitButtonSelector);
            this.log('Clicked final "Save" button.');

            // Wait for the modal to disappear as confirmation.
            await this.page.waitForSelector('#score-modal', { state: 'hidden', timeout: 5000 });
            this.log('✅ Score submission successful!');

        } catch (error) {
            this.log(`Could not submit score: ${error.message}`);
        }
    }

    async logFinalSummary(actionCount) {
        this.log(`\n🏁 AI game session ended!`);
        this.log(`   Final Score: ${this.bestScore}`);
        this.log(`   Lines Cleared: ${this.lastLines}`);
        this.log(`   Total Actions Taken: ${actionCount}`);

        // Automatically submit the score
        await this.submitScore();
    }

    async cleanup() {
        if (this.browser) {
            await this.browser.close();
        }
    }
}

async function main() {
    const ai = new TetrisAI();
    const GAME_URL = process.argv[2] || 'http://tetris.yourdomain.com';
    try {
        await ai.initialize(GAME_URL);
        await ai.startGame();
        await ai.playGame();
    } catch (error) {
        console.error('Fatal Error:', error);
        ai.log('Fatal error:', error.message);
    } finally {
        await ai.cleanup();
    }
}

main().catch(console.error);
module.exports = TetrisAI;