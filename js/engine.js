// Module d'analyse moteur Stockfish + chess.js
// Calcule l'accuracy des parties, détecte les erreurs et les coups brillants

class ChessEngine {
    constructor() {
        this.stockfish = null;
        this.ready = false;
        this.initPromise = null;
        this.pendingResolve = null;
        this.lastInfo = null;
        this.depth = 7;
    }

    /**
     * Initialise Stockfish (chargé via CDN dans index.html)
     * Supporte les deux styles de factory emscripten :
     * - new Stockfish() (worker blob)
     * - Stockfish().then(...) (modularized async)
     */
    async init() {
        if (this.initPromise) return this.initPromise;
        
        this.initPromise = new Promise((resolve) => {
            // Diagnostic : vérifier que les librairies sont chargées
            const hasChess = typeof Chess !== 'undefined';
            const hasStockfish = typeof Stockfish !== 'undefined';
            console.log('Diagnostic libs : Chess =', hasChess, ', Stockfish =', hasStockfish);
            
            if (!hasChess || !hasStockfish) {
                this.initError = !hasChess ? 'chess.js non chargé' : 'Stockfish non chargé (CDN bloqué ?)';
                console.warn(this.initError);
                resolve(false);
                return;
            }
            
            const timeout = setTimeout(() => {
                this.initError = 'Timeout initialisation Stockfish (worker bloqué ?)';
                console.warn(this.initError);
                resolve(false);
            }, 20000);
            
            const onReady = () => {
                clearTimeout(timeout);
                this.ready = true;
                console.log('Stockfish initialisé avec succès');
                resolve(true);
            };
            
            const onError = (e) => {
                clearTimeout(timeout);
                this.initError = 'Erreur Stockfish : ' + (e.message || e);
                console.error(this.initError, e);
                resolve(false);
            };
            
            const setupInstance = (instance) => {
                this.stockfish = instance;
                this.stockfish.onmessage = (e) => {
                    const line = e.data;
                    if (line === 'uciok') {
                        this.stockfish.postMessage('isready');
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
                };
                this.stockfish.onerror = onError;
                this.stockfish.postMessage('uci');
            };
            
            try {
                // Essayer d'abord le style worker : new Stockfish()
                const result = new Stockfish();
                
                // Si c'est une Promise (factory async emscripten), l'attendre
                if (result && typeof result.then === 'function') {
                    result.then(setupInstance).catch(onError);
                } else if (result) {
                    setupInstance(result);
                } else {
                    // Fallback : appeler Stockfish() sans new
                    const p = Stockfish();
                    if (p && typeof p.then === 'function') {
                        p.then(setupInstance).catch(onError);
                    } else {
                        onError('Factory Stockfish a retourné une valeur invalide');
                    }
                }
            } catch (e) {
                // Si new Stockfish() échoue, essayer le style factory async
                try {
                    const p = Stockfish();
                    if (p && typeof p.then === 'function') {
                        p.then(setupInstance).catch(onError);
                    } else {
                        onError(e);
                    }
                } catch (e2) {
                    onError(e2);
                }
            }
        });
        
        return this.initPromise;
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
                    // Convertir mate en cp approché (10000 cp si mate)
                    scoreCp = scoreMate > 0 ? 10000 : -10000;
                }
            }
        }
        
        return { bestMove, scoreCp, scoreMate };
    }

    /**
     * Évalue une position FEN avec Stockfish
     * Retourne { bestMove, scoreCp } où scoreCp est du point de vue du side to move
     */
    evaluateFen(fen) {
        return new Promise((resolve) => {
            if (!this.ready || !this.stockfish) {
                resolve({ bestMove: null, scoreCp: 0 });
                return;
            }
            
            this.lastInfo = null;
            this.pendingResolve = resolve;
            this.stockfish.postMessage(`position fen ${fen}`);
            this.stockfish.postMessage(`go depth ${this.depth}`);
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
            // Ignorer les résultats de partie
            if (/^(1-0|0-1|1\/2-1\/2|\*|1\/2)$/.test(token)) continue;
            // Ignorer les tokens avec guillemets ou crochets (headers résiduels)
            if (token.includes('"') || token.startsWith('[')) continue;
            // Nettoyer les suffixes d'annotation (!, ?, !?, ?!)
            const san = token.replace(/[!?]+$/g, '');
            if (san.length > 0) sans.push(san);
        }
        
        return sans;
    }

    /**
     * Analyse une partie PGN avec Stockfish
     * N'évalue que les positions avant les coups DU JOUEUR (pour détecter ses erreurs)
     * @returns { accuracy, errors, brilliants, analyzedMoves, totalPlayerMoves }
     */
    async analyzePgn(pgn, username, onProgress) {
        const chess = new Chess();
        const sans = this.extractSanMoves(pgn);
        
        // Déterminer la couleur du joueur depuis les headers PGN
        const whiteMatch = pgn.match(/\[White "([^"]+)"\]/);
        const whiteUser = whiteMatch ? whiteMatch[1].toLowerCase() : '';
        const playerIsWhite = whiteUser === username.toLowerCase();
        
        const errors = [];
        const brilliants = [];
        const losses = [];
        let analyzedMoves = 0;
        let playerMoveCount = 0;
        
        // Compter les coups du joueur
        for (let i = 0; i < sans.length; i++) {
            const turn = i % 2 === 0 ? 'w' : 'b';
            const isPlayerTurn = (turn === 'w') === playerIsWhite;
            if (isPlayerTurn) playerMoveCount++;
        }
        
        for (let i = 0; i < sans.length; i++) {
            const san = sans[i];
            const turn = i % 2 === 0 ? 'w' : 'b';
            const isPlayerTurn = (turn === 'w') === playerIsWhite;
            
            try {
                // Position AVANT le coup
                const fenBefore = chess.fen();
                
                if (isPlayerTurn) {
                    // Évaluer la position avant le coup du joueur
                    const before = await this.evaluateFen(fenBefore);
                    
                    // Jouer le coup réel
                    const moveResult = chess.move(san);
                    if (!moveResult) {
                        // Coup non valide en SAN, essayer de le sauter
                        console.warn('Coup SAN non reconnu:', san);
                        continue;
                    }
                    
                    // Évaluer la position APRÈS le coup du joueur
                    const fenAfter = chess.fen();
                    const after = await this.evaluateFen(fenAfter);
                    
                    // Perte en centipions pour le joueur
                    // scoreCp est du point de vue du side to move à chaque position
                    // loss = score_before + score_after (score_after est du point de vue adverse)
                    let loss = before.scoreCp + after.scoreCp;
                    
                    // Limiter les valeurs mate extremes
                    loss = Math.max(-10000, Math.min(10000, loss));
                    
                    losses.push(Math.max(0, loss));
                    analyzedMoves++;
                    
                    const moveNumber = Math.floor(i / 2) + 1;
                    
                    if (loss > 300) {
                        errors.push({
                            type: 'blunder',
                            move: san,
                            moveNumber,
                            loss,
                            bestMove: before.bestMove,
                            fen: fenBefore
                        });
                    } else if (loss > 100) {
                        errors.push({
                            type: 'mistake',
                            move: san,
                            moveNumber,
                            loss,
                            bestMove: before.bestMove,
                            fen: fenBefore
                        });
                    } else if (loss > 50) {
                        errors.push({
                            type: 'inaccuracy',
                            move: san,
                            moveNumber,
                            loss,
                            bestMove: before.bestMove,
                            fen: fenBefore
                        });
                    }
                    
                    // Coup brillant : meilleur coup de stockfish ET gain significant
                    if (before.bestMove && loss < -100) {
                        const normalize = (m) => m.replace(/[+#]$/g, '');
                        if (normalize(moveResult.san) === normalize(before.bestMove)) {
                            brilliants.push({
                                move: san,
                                moveNumber,
                                gain: -loss,
                                fen: fenBefore
                            });
                        }
                    }
                    
                } else {
                    // Coup de l'adversaire : juste le jouer
                    const moveResult = chess.move(san);
                    if (!moveResult) {
                        console.warn('Coup SAN adversaire non reconnu:', san);
                        // Essayer de récupérer en rechargeant... on s'arrête ici
                        break;
                    }
                }
            } catch (e) {
                console.error('Erreur analyse coup', san, e);
                break;
            }
            
            if (onProgress && playerMoveCount > 0) {
                onProgress(Math.min(99, Math.round((analyzedMoves / playerMoveCount) * 100)));
            }
        }
        
        // Calculer l'accuracy (formule lichess)
        const avgLoss = losses.length > 0 
            ? losses.reduce((a, b) => a + b, 0) / losses.length 
            : 0;
        const accuracy = Math.max(0, Math.min(100, 
            103.1668 * Math.exp(-0.04354 * avgLoss) - 3.1669
        ));
        
        // Trier les erreurs par perte décroissante
        errors.sort((a, b) => b.loss - a.loss);
        brilliants.sort((a, b) => b.gain - a.gain);
        
        return {
            accuracy: Math.round(accuracy * 10) / 10,
            errors: errors.slice(0, 10),
            brilliants: brilliants.slice(0, 10),
            analyzedMoves,
            totalPlayerMoves: playerMoveCount,
            avgLoss: Math.round(avgLoss * 10) / 10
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
        
        // Limiter à 3 parties récentes pour la performance
        const gamesToAnalyze = games.slice(0, 3);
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
                results.push({
                    game,
                    url: game.url || '',
                    ...result
                });
            } catch (e) {
                console.error('Erreur analyse partie:', e);
            }
        }
        
        if (results.length === 0) {
            return { engineAvailable: true, games: [] };
        }
        
        // Meilleure partie = plus haute accuracy
        const sortedByAccuracy = [...results].sort((a, b) => b.accuracy - a.accuracy);
        const bestGame = sortedByAccuracy[0];
        // Pire partie = plus basse accuracy (parmi les parties avec assez de coups analysés)
        const worstGame = sortedByAccuracy[sortedByAccuracy.length - 1];
        
        // Agréger les erreurs et brilliants de toutes les parties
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
