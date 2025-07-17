/**
 * Tetris AI Bot
 * Version: 1.3.0
 * Description: AI that implements a true lookahead planner, evaluating sequences of moves
 * for the current and next piece to find the optimal outcome.
 * Author: Claude
 * Date: 2025-07-07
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

        this.version = '1.6.0';
        this.sessionId = new Date().toISOString().replace(/[:.]/g, '-');
        this.logDir = path.join(__dirname, 'logs');
        this.logFile = null;
        this.moveLog = [];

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

    /**
     * **UPDATED:** Implements a true lookahead planner.
     */
    findBestPlacement(board, currentPiece, nextPiece) {
        let bestScore = -Infinity;
        let bestPlacement = null;

        // Iterate through all possible moves for the CURRENT piece
        for (let r1 = 0; r1 < 4; r1++) {
            const pieceWidth1 = this.getPieceWidth(currentPiece, r1);
            for (let x1 = -2; x1 <= board[0].length - pieceWidth1 + 2; x1++) {
                const dropY1 = this.findDropPosition(board, currentPiece, x1, r1);
                if (dropY1 === null) continue;

                const boardAfterMove1 = board.map(row => [...row]);
                this.placePieceOnBoard(boardAfterMove1, currentPiece, x1, dropY1, r1);

                let bestLookaheadScore = -Infinity;

                // If there's no next piece, just evaluate the current board
                if (!nextPiece) {
                    bestLookaheadScore = this.evaluateBoard(boardAfterMove1);
                } else {
                    // Iterate through all possible moves for the NEXT piece
                    for (let r2 = 0; r2 < 4; r2++) {
                        const pieceWidth2 = this.getPieceWidth(nextPiece, r2);
                        for (let x2 = -2; x2 <= boardAfterMove1[0].length - pieceWidth2 + 2; x2++) {
                            const dropY2 = this.findDropPosition(boardAfterMove1, nextPiece, x2, r2);
                            if (dropY2 === null) continue;

                            const boardAfterMove2 = boardAfterMove1.map(row => [...row]);
                            this.placePieceOnBoard(boardAfterMove2, nextPiece, x2, dropY2, r2);
                            
                            // The score is for the final board state after BOTH moves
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

    // --- All other functions (evaluation, helpers, game loop, etc.) remain the same ---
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
    logMove(moveNumber, gameState, placement, move) {
        const moveData = {
            moveNumber,
            timestamp: new Date().toISOString(),
            gameState: {
                score: gameState.score,
                lines: gameState.lines,
                level: gameState.level,
            },
            piece: {
                type: gameState.piece?.id || 'unknown',
                position: gameState.piecePosition,
                rotation: gameState.pieceRotation
            },
            placement: placement ? {
                x: placement.x,
                y: placement.y,
                rotation: placement.rotation,
                score: placement.score
            } : null,
            move: move
        };
        this.moveLog.push(moveData);
    }
    async initialize() {
        this.log('Initializing Tetris AI...');
        this.browser = await chromium.launch({ headless: false, slowMo: 50 });
        this.page = await this.browser.newPage();
        await this.page.goto('file://' + __dirname + '/website-fe-only/index.html');
        await this.page.waitForSelector('#tetris-canvas');
        this.log('Tetris game loaded successfully');
    }
    async startGame() {
        await this.page.click('#start-stop-btn');
        this.gameRunning = true;
        this.log('Game started');
    }
    async readGameState() {
        try {
            return await this.page.evaluate(() => {
                if (typeof tetris === 'undefined') return null;
                return {
                    score: parseInt(document.getElementById('score-display')?.textContent || '0'),
                    lines: parseInt(document.getElementById('lines-display')?.textContent || '0'),
                    level: parseInt(document.getElementById('level-display')?.textContent || '0'),
                    board: tetris.board,
                    piece: tetris.piece,
                    piecePosition: tetris.piecePosition,
                    pieceRotation: tetris.pieceRotation,
                    nextPiece: tetris.next,
                    gameState: tetris.gameState
                };
            });
        } catch (error) {
            console.error('Error reading game state:', error);
            return null;
        }
    }
    async makeMove(action) {
        const keyMap = {
            'left': 'ArrowLeft',
            'right': 'ArrowRight',
            'down': 'ArrowDown',
            'rotate': 'ArrowUp',
            'hardDrop': 'Space'
        };
        if (keyMap[action]) {
            await this.page.keyboard.press(keyMap[action]);
        }
    }
    getBestMove(gameState) {
        if (!gameState || !gameState.board || !gameState.piece) return 'down';
        const { board, piece, piecePosition, nextPiece } = gameState;
        const bestPosition = this.findBestPlacement(board, piece, nextPiece);
        if (!bestPosition) return 'down';
        if (this.debugMode && Math.random() < 0.05) {
            this.log(`Best placement: x=${bestPosition.x}, rotation=${bestPosition.rotation}, score=${bestPosition.score.toFixed(2)}`);
        }
        if (bestPosition.rotation !== gameState.pieceRotation) return 'rotate';
        if (bestPosition.x < piecePosition[0]) return 'left';
        if (bestPosition.x > piecePosition[0]) return 'right';
        return 'hardDrop';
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
        const shape = piece.rot[rotation];
        return Array.isArray(shape) && Array.isArray(shape[0]) && Array.isArray(shape[0][0]) ? shape[0] : shape;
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
    async playGame() {
        this.log('Starting AI game loop...');
        let moveCount = 0;
        while (this.gameRunning) {
            const gameState = await this.readGameState();
            if (!gameState) {
                await this.page.waitForTimeout(1000);
                continue;
            }
            if (gameState.score > this.bestScore) {
                this.bestScore = gameState.score;
            }
            if (gameState.gameState === 3 || await this.page.isVisible('#game-over-overlay:not(.hidden)')) {
                this.log('Game Over detected');
                this.gameRunning = false;
                break;
            }
            if (moveCount % 20 === 0) {
                this.log(`Move ${moveCount}: Score: ${gameState.score}, Lines: ${gameState.lines}`);
            }
            if (gameState.lines > this.lastLines) {
                this.log(`✅ ${gameState.lines - this.lastLines} line(s) cleared! Total: ${gameState.lines}`);
                this.lastLines = gameState.lines;
            }
            const bestPlacement = this.findBestPlacement(gameState.board, gameState.piece, gameState.nextPiece);
            const bestMove = this.getBestMove(gameState);
            this.logMove(moveCount, gameState, bestPlacement, bestMove);
            await this.makeMove(bestMove);
            moveCount++;
            await this.page.waitForTimeout(100);
        }
        await this.logFinalSummary(moveCount);
    }
    async logFinalSummary(moveCount) {
        const finalState = await this.readGameState();
        if (finalState && finalState.score > this.bestScore) {
            this.bestScore = finalState.score;
        }
        this.log(`\n🏁 AI game session ended!`);
        this.log(`   Best Score: ${this.bestScore}`);
        this.log(`   Lines Cleared: ${this.lastLines}`);
        this.log(`   Total Moves: ${moveCount}`);
        this.log(`   Performance: ${(this.lastLines / moveCount * 100 || 0).toFixed(2)}% line efficiency`);
        if (finalState && finalState.board) {
            const { aggregateHeight, bumpiness, columnHeights } = this.getHeightMetrics(finalState.board);
            const { holes, buriedHoles } = this.getHoleAndTransitionMetrics(finalState.board, columnHeights);
            this.log(`\n📋 Board Analysis:`);
            this.log(`   Average Height: ${(aggregateHeight / columnHeights.length).toFixed(2)}`);
            this.log(`   Total Holes: ${holes}`);
            this.log(`   Buried Holes: ${buriedHoles}`);
            this.log(`   Max Height: ${Math.max(...columnHeights)}`);
            const finalStats = {
                finalScore: this.bestScore,
                linesCleared: this.lastLines,
                totalMoves: moveCount,
                efficiency: `${(this.lastLines / moveCount * 100 || 0).toFixed(2)}%`,
                boardAnalysis: {
                    averageHeight: (aggregateHeight / columnHeights.length).toFixed(2),
                    totalHoles: holes,
                    buriedHoles: buriedHoles,
                    maxHeight: Math.max(...columnHeights)
                }
            };
            fs.appendFileSync(this.logFile, '\n' + '='.repeat(60) + '\n');
            fs.appendFileSync(this.logFile, 'FINAL SESSION STATS:\n');
            fs.appendFileSync(this.logFile, JSON.stringify(finalStats, null, 2) + '\n');
            fs.appendFileSync(this.logFile, '='.repeat(60) + '\n');
        }
    }
    async cleanup() {
        if (this.browser) {
            await this.browser.close();
        }
    }
}

async function main() {
    const ai = new TetrisAI();
    try {
        await ai.initialize();
        await ai.startGame();
        await ai.playGame();
    } catch (error) {
        console.error('Error running Tetris AI:', error);
    } finally {
        await ai.cleanup();
    }
}

if (require.main === module) {
    main();
}

module.exports = TetrisAI;