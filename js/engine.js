// Module d'analyse moteur Stockfish + chess.js
// Stockfish self-hosté dans /stockfish/ (worker + wasm)
// Calcule l'accuracy des parties, détecte les erreurs et les coups brillants

class ChessEngine {
    constructor() {
        this.worker = null;
        this.ready = false;
        this.initPromise = null;
        this.pendingResolve = null;
        this.lastInfo = null;
        this.depth = 10;
        this.initError = null;
    }

    /**
     * Initialise Stockfish via Web Worker (fichiers self-hostés)
     */
    async init() {
        if (this.initPromise) return this.initPromise;
        
        this.initPromise = new Promise((resolve) => {
            if (typeof Chess === 'undefined') {
                this.initError = 'chess.js non chargé';
                resolve(false);
                return;
            }
            
            if (typeof Worker === 'undefined') {
                this.initError = 'Web Workers non supportés par ce navigateur';
                resolve(false);
                return;
            }
            
            let settled = false;
            const timeout = setTimeout(() => {
                if (!settled) {
                    settled = true;
                    this.initError = 'Timeout initialisation Stockfish';
                    resolve(false);
                }
            }, 20000);
            
            const onReady = () => {
                if (settled) return;
                settled = true;
                clearTimeout(timeout);
                this.ready = true;
                console.log('Stockfish initialisé avec succès');
                resolve(true);
            };
            
            const onError = (e) => {
                if (settled) return;
                settled = true;
                clearTimeout(timeout);
                this.initError = 'Erreur worker Stockfish : ' + (e.message || 'chargement impossible');
                console.error(this.initError, e);
                resolve(false);
            };
            
            try {
                this.worker = new Worker('/stockfish/stockfish.js');
            } catch (e) {
                this.initError = 'Impossible de créer le worker : ' + e.message;
                resolve(false);
                return;
            }
            
            this.worker.onmessage = (e) => {
                const data = e.data;
                // Le worker peut envoyer plusieurs lignes séparées par \n
                const lines = typeof data === 'string' ? data.split('\n') : [String(data)];
                for (const line of lines) {
                    this.handleLine(line.trim(), onReady);
                }
            };
            
            this.worker.onerror = onError;
            
            this.worker.postMessage('uci');
        });
        
        return this.initPromise;
    }

    /**
     * Traite une ligne de sortie UCI du moteur
     */
    handleLine(line, onReady) {
        if (!line) return;
        if (line === 'uciok' || line === 'readyok') {
            onReady();
        } else if (line.startsWith('info ') && line.includes(' score ')) {
            this.lastInfo = line;
        } else if (line.startsWith('bestmove')) {
            if (this.pendingResolve) {
                const resolve = this.pendingResolve;
                this.pendingResolve = null;
                resolve(this.parseBestMove(line, this.lastInfo));
            }
        }
    }

    /**
     * Parse la ligne bestmove + le dernier info score
     */
    parseBestMove(bestMoveLine, infoLine) {
        const parts = bestMoveLine.split(/\s+/);
        const bestMove = parts[1];
        
        let scoreCp = 0;
        let scoreMate = null;
        
        if (infoLine) {
            const scoreMatch = infoLine.match(/score (cp|mate) (-?\d+)/);
            if (scoreMatch) {
                if (scoreMatch[1] === 'cp') {
                    scoreCp = parseInt(scoreMatch[2], 10);
                } else {
                    scoreMate = parseInt(scoreMatch[2], 10);
                    scoreCp = scoreMate > 0 ? 10000 : -10000;
                }
            }
        }
        
        return { bestMove, scoreCp, scoreMate };
    }

    /**
     * Évalue une position FEN avec Stockfish
     * Retourne { bestMove, scoreCp } du point de vue du side to move
     */
    evaluateFen(fen) {
        return new Promise((resolve) => {
            if (!this.ready || !this.worker) {
                resolve({ bestMove: null, scoreCp: 0 });
                return;
            }
            
            this.lastInfo = null;
            this.pendingResolve = resolve;
            this.worker.postMessage(`position fen ${fen}`);
            this.worker.postMessage(`go depth ${this.depth}`);
        });
    }

    /**
     * Extrait tous les coups SAN d'un PGN
     */
    extractSanMoves(pgn) {
        if (!pgn) return [];
        
        const withoutHeaders = pgn.replace(/^\s*\[[^\]]*\]\s*$/gm, '');
        const clean = withoutHeaders
            .replace(/\{[^}]*\}/g, '')
            .replace(/;[^\n]*/g, '')
            .replace(/\([^)]*\)/g, '')
            .replace(/\$\d+/g, '')
            .replace(/\d+\.+(\s*\.\s*\.)?/g, ' ')
            .trim();
        
        const tokens = clean.split(/\s+/).filter(t => t.length > 0);
        const sans = [];
        
        for (const token of tokens) {
            if (/^(1-0|0-1|1\/2-1\/2|\*|1\/2)$/.test(token)) continue;
            if (token.includes('"') || token.startsWith('[')) continue;
            const san = token.replace(/[!?]+$/g, '');
            if (san.length > 0) sans.push(san);
        }
        
        return sans;
    }

    /**
     * Convertit un coup UCI (ex: g1f3) en SAN (ex: Cf3) via chess.js
     */
    uciToSan(fen, uci) {
        if (!uci || uci === '(none)') return null;
        try {
            const temp = new Chess(fen);
            const move = temp.move({
                from: uci.substring(0, 2),
                to: uci.substring(2, 4),
                promotion: uci.length > 4 ? uci[4] : 'q'
            });
            return move ? move.san : null;
        } catch (e) {
            return null;
        }
    }

    /**
     * Analyse une partie PGN avec Stockfish
     * N'évalue que les positions avant/après les coups DU JOUEUR
     */
    async analyzePgn(pgn, username, onProgress) {
        const chess = new Chess();
        const sans = this.extractSanMoves(pgn);
        
        const whiteMatch = pgn.match(/\[White "([^"]+)"\]/);
        const blackMatch = pgn.match(/\[Black "([^"]+)"\]/);
        const whiteUser = whiteMatch ? whiteMatch[1].toLowerCase() : '';
        const blackUser = blackMatch ? blackMatch[1].toLowerCase() : '';
        const usernameLower = username.toLowerCase();
        // Déterminer la couleur du joueur avec fallback
        let playerIsWhite;
        if (whiteUser === usernameLower) playerIsWhite = true;
        else if (blackUser === usernameLower) playerIsWhite = false;
        else playerIsWhite = true; // fallback : supposons blanches
        
        const errors = [];
        const brilliants = [];
        const losses = [];
        let analyzedMoves = 0;
        let playerMoveCount = 0;
        let replayBroken = false;
        
        for (let i = 0; i < sans.length; i++) {
            const turn = i % 2 === 0 ? 'w' : 'b';
            if ((turn === 'w') === playerIsWhite) playerMoveCount++;
        }
        
        for (let i = 0; i < sans.length; i++) {
            const san = sans[i];
            const turn = i % 2 === 0 ? 'w' : 'b';
            const isPlayerTurn = (turn === 'w') === playerIsWhite;
            
            try {
                const fenBefore = chess.fen();
                
                if (isPlayerTurn) {
                    // 1. Évaluer la position avant : obtenir le meilleur coup Stockfish (UCI)
                    const before = await this.evaluateFen(fenBefore);
                    
                    // 2. Jouer le coup réel du joueur
                    const moveResult = chess.move(san);
                    if (!moveResult) {
                        console.warn('Coup SAN invalide, arrêt partie:', san);
                        replayBroken = true;
                        break;
                    }
                    
                    // 3. Convertir le coup joué en UCI pour comparaison avec bestmove
                    const playedUci = moveResult.from + moveResult.to + (moveResult.promotion || '');
                    
                    let loss = 0;
                    let bestSan = null;
                    
                    if (before.bestMove && before.bestMove !== '(none)' && playedUci !== before.bestMove) {
                        // Le coup joué n'est PAS le bestmove : comparer les deux positions filles
                        // évaluées avec le MÊME moteur à la MÊME profondeur (bruit annulé)
                        const afterPlayed = await this.evaluateFen(chess.fen());
                        
                        // Position après le BESTMOVE sur une instance temporaire
                        const tempChess = new Chess(fenBefore);
                        tempChess.move({
                            from: before.bestMove.substring(0, 2),
                            to: before.bestMove.substring(2, 4),
                            promotion: before.bestMove.length > 4 ? before.bestMove[4] : 'q'
                        });
                        const afterBest = await this.evaluateFen(tempChess.fen());
                        
                        // Perte = score après coup joué - score après bestmove
                        // (tous deux du point de vue de l'adversaire au trait)
                        loss = afterPlayed.scoreCp - afterBest.scoreCp;
                        bestSan = this.uciToSan(fenBefore, before.bestMove);
                    } else if (before.bestMove && before.bestMove !== '(none)') {
                        // Coup joué = bestmove : perte = 0 par construction
                        loss = 0;
                        bestSan = this.uciToSan(fenBefore, before.bestMove);
                    }
                    
                    loss = Math.max(-10000, Math.min(10000, loss));
                    losses.push(Math.max(0, loss));
                    analyzedMoves++;
                    
                    const moveNumber = Math.floor(i / 2) + 1;
                    
                    if (loss > 300) {
                        errors.push({ type: 'blunder', move: san, moveNumber, loss, bestMove: bestSan || before.bestMove });
                    } else if (loss > 100) {
                        errors.push({ type: 'mistake', move: san, moveNumber, loss, bestMove: bestSan || before.bestMove });
                    } else if (loss > 50) {
                        errors.push({ type: 'inaccuracy', move: san, moveNumber, loss, bestMove: bestSan || before.bestMove });
                    }
                    
                    // Coup brillant : coup joué différent du bestmove MAIS plus solide que le bestmove
                    if (loss < -100 && bestSan) {
                        brilliants.push({ move: san, moveNumber, gain: -loss });
                    }
                    
                } else {
                    const moveResult = chess.move(san);
                    if (!moveResult) {
                        console.warn('Coup SAN adversaire invalide, arrêt partie:', san);
                        replayBroken = true;
                        break;
                    }
                }
            } catch (e) {
                console.error('Erreur analyse coup', san, e);
                replayBroken = true;
                break;
            }
            
            if (onProgress && playerMoveCount > 0) {
                onProgress(Math.min(99, Math.round((analyzedMoves / playerMoveCount) * 100)));
            }
        }
        
        // Accuracy (formule lichess)
        const avgLoss = losses.length > 0 
            ? losses.reduce((a, b) => a + b, 0) / losses.length 
            : 0;
        const accuracy = Math.max(0, Math.min(100, 
            103.1668 * Math.exp(-0.04354 * avgLoss) - 3.1669
        ));
        
        errors.sort((a, b) => b.loss - a.loss);
        brilliants.sort((a, b) => b.gain - a.gain);
        
        return {
            accuracy: Math.round(accuracy * 10) / 10,
            errors: errors.slice(0, 10),
            brilliants: brilliants.slice(0, 10),
            analyzedMoves,
            totalPlayerMoves: playerMoveCount,
            avgLoss: Math.round(avgLoss * 10) / 10,
            partial: replayBroken || analyzedMoves < playerMoveCount * 0.5
        };
    }

    /**
     * Analyse plusieurs parties et retourne les statistiques globales
     */
    async analyzeGames(games, username, onProgress) {
        const initialized = await this.init();
        if (!initialized) {
            return { engineAvailable: false, error: this.initError || 'erreur inconnue' };
        }
        
        // Limiter à 5 parties pour la performance
        const gamesToAnalyze = games.slice(0, 5);
        const results = [];
        
        for (let i = 0; i < gamesToAnalyze.length; i++) {
            const game = gamesToAnalyze[i];
            if (onProgress) {
                onProgress(`Analyse moteur partie ${i + 1}/${gamesToAnalyze.length}...`);
            }
            
            try {
                const result = await this.analyzePgn(game.pgn, username, (pct) => {
                    if (onProgress) {
                        onProgress(`Partie ${i + 1}/${gamesToAnalyze.length} : ${pct}%`);
                    }
                });
                results.push({ game, url: game.url || '', ...result });
            } catch (e) {
                console.error('Erreur analyse partie:', e);
            }
        }
        
        if (results.length === 0) {
            return { engineAvailable: true, games: [] };
        }
        
        const sortedByAccuracy = [...results].sort((a, b) => b.accuracy - a.accuracy);
        const bestGame = sortedByAccuracy[0];
        const worstGame = sortedByAccuracy[sortedByAccuracy.length - 1];
        
        const allErrors = [];
        const allBrilliants = [];
        results.forEach(r => {
            r.errors.forEach(e => allErrors.push({ ...e, gameUrl: r.url }));
            r.brilliants.forEach(b => allBrilliants.push({ ...b, gameUrl: r.url }));
        });
        allErrors.sort((a, b) => b.loss - a.loss);
        allBrilliants.sort((a, b) => b.gain - a.gain);
        
        return {
            engineAvailable: true,
            games: results,
            bestGame,
            worstGame,
            topErrors: allErrors.slice(0, 5),
            topBrilliants: allBrilliants.slice(0, 5),
            averageAccuracy: Math.round(
                results.reduce((sum, r) => sum + r.accuracy, 0) / results.length * 10
            ) / 10
        };
    }
}

window.ChessEngine = ChessEngine;
