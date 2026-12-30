// Moteur d'analyse des parties d'échecs
// Analyse les patterns, erreurs communes et génère des recommandations

class ChessAnalyzer {
    constructor() {
        this.openingPatterns = {
            'e4': 'Jeu de centre (1.e4)',
            'd4': 'Jeu fermé (1.d4)',
            'c4': 'Anglaise (1.c4)',
            'Nf3': 'Réti (1.Cf3)',
            'g3': "King's Indian Attack",
            'f4': 'Oiseau (1.f4)',
            'b3': 'Larsen (1.b3)',
            'Nf3': 'Réti (1.Cf3)'
        };
    }

    /**
     * Analyse complète d'un ensemble de parties
     */
    analyze(games, username) {
        if (!games || games.length === 0) {
            return { error: 'Aucune partie trouvée pour cet utilisateur' };
        }
        
        const api = new ChessAPI();
        const stats = this.calculateStats(games, username);
        const openings = this.analyzeOpenings(games, username);
        const timeStats = this.analyzeTimeControls(games, username);
        const keyGames = this.findKeyGames(games, username);
        const mistakes = this.detectCommonMistakes(games, username);
        const lessons = this.generateLessons(stats, openings, mistakes, timeStats);
        
        return {
            username,
            totalGames: games.length,
            stats,
            openings,
            timeStats,
            keyGames,
            mistakes,
            lessons,
            analyzedAt: new Date().toISOString()
        };
    }

    /**
     * Calcule les statistiques de base
     */
    calculateStats(games, username) {
        const api = new ChessAPI();
        let wins = 0, losses = 0, draws = 0, unknown = 0;
        let asWhite = 0, asBlack = 0;
        let whiteWins = 0, blackWins = 0;
        
        games.forEach(game => {
            const userColor = api.getUserColor(game, username);
            const result = api.getUserResult(game, username);
            
            if (userColor === 'white') asWhite++;
            else asBlack++;
            
            if (result === 'win') {
                wins++;
                if (userColor === 'white') whiteWins++;
                else blackWins++;
            } else if (result === 'loss') {
                losses++;
            } else if (result === 'draw') {
                draws++;
            } else {
                unknown++;
            }
        });
        
        const total = games.length;
        const known = wins + losses + draws;
        
        return {
            total,
            wins,
            losses,
            draws,
            unknown,
            winRate: known > 0 ? ((wins / known) * 100).toFixed(1) : 0,
            lossRate: known > 0 ? ((losses / known) * 100).toFixed(1) : 0,
            drawRate: known > 0 ? ((draws / known) * 100).toFixed(1) : 0,
            asWhite,
            asBlack,
            whiteWinRate: asWhite > 0 ? ((whiteWins / asWhite) * 100).toFixed(1) : 0,
            blackWinRate: asBlack > 0 ? ((blackWins / asBlack) * 100).toFixed(1) : 0
        };
    }

    /**
     * Analyse les ouvertures jouées avec winrate
     */
    analyzeOpenings(games, username) {
        const api = new ChessAPI();
        const openingStats = {};
        
        games.forEach(game => {
            const moves = this.extractOpeningMoves(game.pgn);
            if (moves.length > 0) {
                const firstMove = moves[0];
                if (!openingStats[firstMove]) {
                    openingStats[firstMove] = { count: 0, wins: 0, losses: 0, draws: 0 };
                }
                openingStats[firstMove].count++;
                const result = api.getUserResult(game, username);
                if (result === 'win') openingStats[firstMove].wins++;
                else if (result === 'loss') openingStats[firstMove].losses++;
                else if (result === 'draw') openingStats[firstMove].draws++;
            }
        });
        
        const sorted = Object.entries(openingStats)
            .map(([move, s]) => ({
                move,
                count: s.count,
                percentage: ((s.count / games.length) * 100).toFixed(1),
                winRate: (s.wins + s.losses + s.draws) > 0 ? ((s.wins / (s.wins + s.losses + s.draws)) * 100).toFixed(1) : 0,
                description: this.openingPatterns[move] || 'Ouverture atypique'
            }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 5);
        
        return sorted;
    }

    /**
     * Extrait les premiers coups d'une partie PGN
     * Supprime les headers PGN ([Event ...], [Site ...], etc.)
     */
    extractOpeningMoves(pgn) {
        if (!pgn) return [];
        
        // Supprimer les headers PGN (lignes commençant par [)
        const withoutHeaders = pgn.replace(/^\s*\[[^\]]*\]\s*$/gm, '');
        
        // Nettoyer le PGN
        const cleanPgn = withoutHeaders
            .replace(/\{[^}]*\}/g, '')
            .replace(/;[^\n]*/g, '')
            .replace(/\d+\.+(\s*\.\s*\.)?/g, '')
            .replace(/\$/g, '')
            .replace(/\([^)]*\)/g, '')
            .trim();
        
        const moves = cleanPgn.split(/\s+/).filter(m => 
            m.length > 0 && !m.startsWith('[') && !m.includes('"')
        );
        return moves.slice(0, 10);
    }

    /**
     * Compte le nombre de coups d'une partie PGN
     */
    countMoves(pgn) {
        if (!pgn) return 0;
        const withoutHeaders = pgn.replace(/^\s*\[[^\]]*\]\s*$/gm, '');
        const cleanPgn = withoutHeaders
            .replace(/\{[^}]*\}/g, '')
            .replace(/\d+\.+(\s*\.\s*\.)?/g, '')
            .replace(/\([^)]*\)/g, '')
            .trim();
        const moves = cleanPgn.split(/\s+/).filter(m => 
            m.length > 0 && !m.startsWith('[') && !m.includes('"') && 
            !/^(1-0|0-1|1\/2-1\/2|\*|1\/2)$/.test(m)
        );
        return moves.length;
    }

    /**
     * Analyse par type de cadence (bullet, blitz, rapid, daily)
     */
    analyzeTimeControls(games, username) {
        const api = new ChessAPI();
        const categories = {};
        
        games.forEach(game => {
            const tc = game.time_class || 'unknown';
            if (!categories[tc]) {
                categories[tc] = { count: 0, wins: 0, losses: 0, draws: 0 };
            }
            categories[tc].count++;
            const result = api.getUserResult(game, username);
            if (result === 'win') categories[tc].wins++;
            else if (result === 'loss') categories[tc].losses++;
            else if (result === 'draw') categories[tc].draws++;
        });
        
        return Object.entries(categories).map(([tc, s]) => ({
            timeClass: tc,
            count: s.count,
            winRate: (s.wins + s.losses + s.draws) > 0 ? ((s.wins / (s.wins + s.losses + s.draws)) * 100).toFixed(1) : 0,
            wins: s.wins,
            losses: s.losses,
            draws: s.draws
        })).sort((a, b) => b.count - a.count);
    }

    /**
     * Trouve les parties clés (plus longue, plus courte, etc.)
     */
    findKeyGames(games, username) {
        const api = new ChessAPI();
        const gamesWithMoves = games.map(g => ({
            game: g,
            moves: this.countMoves(g.pgn),
            result: api.getUserResult(g, username),
            url: g.url || ''
        })).filter(g => g.moves > 0);
        
        if (gamesWithMoves.length === 0) return null;
        
        const sortedByLength = [...gamesWithMoves].sort((a, b) => b.moves - a.moves);
        const longest = sortedByLength[0];
        const shortest = sortedByLength[sortedByLength.length - 1];
        
        // Meilleure victoire (partie la plus longue gagnée)
        const wins = gamesWithMoves.filter(g => g.result === 'win');
        const bestWin = wins.length > 0 ? wins.sort((a, b) => b.moves - a.moves)[0] : null;
        
        // Pire défaite (partie la plus courte perdue = blunder probable)
        const losses = gamesWithMoves.filter(g => g.result === 'loss');
        const worstLoss = losses.length > 0 ? losses.sort((a, b) => a.moves - b.moves)[0] : null;
        
        return { longest, shortest, bestWin, worstLoss, total: gamesWithMoves.length };
    }

    /**
     * Détecte les erreurs communes
     */
    detectCommonMistakes(games, username) {
        const api = new ChessAPI();
        const mistakes = {
            blunders: 0,
            timeouts: 0,
            shortLosses: 0,
            patterns: []
        };
        
        games.forEach(game => {
            const result = api.getUserResult(game, username);
            const pgn = game.pgn || '';
            const moves = this.countMoves(pgn);
            
            // Détecter les timeouts
            if (pgn.includes('loses on time') || pgn.includes('wins on time') || 
                pgn.includes('perdu sur le temps')) {
                mistakes.timeouts++;
            }
            
            // Parties très courtes perdues = blunder probable
            if (result === 'loss' && moves > 0 && moves < 20) {
                mistakes.shortLosses++;
            }
        });
        
        if (mistakes.timeouts > games.length * 0.2) {
            mistakes.patterns.push({
                type: 'time_management',
                severity: 'high',
                message: `Vous perdez beaucoup de parties sur le temps (${mistakes.timeouts} parties). Travaillez votre gestion du temps.`
            });
        }
        
        if (mistakes.shortLosses > games.length * 0.15) {
            mistakes.patterns.push({
                type: 'blunders',
                severity: 'medium',
                message: `Vous perdez souvent très tôt (${mistakes.shortLosses} parties en moins de 20 coups). Analysez vos ouvertures et votre préparation.`
            });
        }
        
        return mistakes;
    }

    /**
     * Génère des leçons personnalisées
     */
    generateLessons(stats, openings, mistakes, timeStats) {
        const lessons = [];
        
        if (stats.winRate < 40 && stats.total > 0) {
            lessons.push({
                category: 'Résultats',
                priority: 'high',
                title: 'Améliorer votre taux de victoire',
                content: `Votre taux de victoire est de ${stats.winRate}%. Concentrez-vous sur l'analyse de vos parties perdues.`,
            });
        } else if (stats.winRate >= 60) {
            lessons.push({
                category: 'Résultats',
                priority: 'low',
                title: 'Excellent travail !',
                content: `Avec un taux de victoire de ${stats.winRate}%, vous êtes sur la bonne voie.`,
            });
        }
        
        if (openings.length > 0) {
            const mainOpening = openings[0];
            lessons.push({
                category: 'Ouvertures',
                priority: 'medium',
                title: `Maîtrisez votre ouverture préférée`,
                content: `Vous jouez principalement ${mainOpening.description} (${mainOpening.percentage}% de vos parties, ${mainOpening.winRate}% de victoires). Approfondissez cette ouverture.`,
            });
        }
        
        const timePattern = mistakes.patterns.find(p => p.type === 'time_management');
        if (timePattern) {
            lessons.push({
                category: 'Gestion du temps',
                priority: 'high',
                title: 'Améliorez votre gestion du temps',
                content: timePattern.message,
            });
        }
        
        // Leçon sur la cadence préférée
        if (timeStats.length > 0) {
            const main = timeStats[0];
            lessons.push({
                category: 'Cadence',
                priority: 'low',
                title: `Spécialisez-vous sur le ${main.timeClass}`,
                content: `Vous jouez mostly du ${main.timeClass} (${main.count} parties, ${main.winRate}% de victoires). Concentrez vos efforts sur ce format.`,
            });
        }
        
        return lessons;
    }

    /**
     * Génère le HTML des résultats
     */
    generateResultsHTML(analysis) {
        if (analysis.error) {
            return `<div class="error-card"><div class="error-icon">⚠️</div><p>${analysis.error}</p></div>`;
        }
        
        const { stats, openings, timeStats, keyGames, lessons } = analysis;
        
        let html = `
            <div class="stat-card">
                <h3>📈 Statistiques Générales</h3>
                <div class="stat-grid">
                    <div class="stat-item">
                        <div class="value">${stats.total}</div>
                        <div class="label">Parties analysées</div>
                    </div>
                    <div class="stat-item">
                        <div class="value">${stats.winRate}%</div>
                        <div class="label">Victoires (${stats.wins})</div>
                    </div>
                    <div class="stat-item loss">
                        <div class="value">${stats.lossRate}%</div>
                        <div class="label">Défaites (${stats.losses})</div>
                    </div>
                    <div class="stat-item draw">
                        <div class="value">${stats.drawRate}%</div>
                        <div class="label">Nuls (${stats.draws})</div>
                    </div>
                </div>
                ${stats.unknown > 0 ? `<p style="color:var(--text-muted);font-size:0.85em;margin-top:10px">${stats.unknown} partie(s) avec résultat non détecté</p>` : ''}
            </div>
        `;
        
        if (timeStats.length > 0) {
            html += `
                <div class="stat-card">
                    <h3>⏱️ Performance par cadence</h3>
                    <div class="stat-grid">
            `;
            timeStats.forEach(tc => {
                html += `
                    <div class="stat-item">
                        <div class="value" style="font-size:1.5em">${tc.timeClass}</div>
                        <div class="label">${tc.count} parties · ${tc.winRate}% win</div>
                    </div>
                `;
            });
            html += `</div></div>`;
        }
        
        if (openings.length > 0) {
            html += `
                <div class="stat-card">
                    <h3>📚 Vos Ouvertures Préférées</h3>
                    <div class="opening-list">
            `;
            openings.forEach(op => {
                html += `<span class="opening-tag">${op.move} · ${op.percentage}% · ${op.winRate}% win</span>`;
            });
            html += `</div></div>`;
        }
        
        if (keyGames) {
            html += `<div class="stat-card">
                <h3>📅 Agenda des parties clés</h3>
            `;
            if (keyGames.bestWin) {
                html += `<div class="improvement-item"><strong>🏆 Meilleure victoire :</strong> ${keyGames.bestWin.moves} coups ${keyGames.bestWin.url ? `<a href="${keyGames.bestWin.url}" target="_blank" style="color:var(--accent-gold)">voir la partie</a>` : ''}</div>`;
            }
            if (keyGames.worstLoss) {
                html += `<div class="improvement-item"><strong>⚠️ Pire défaite :</strong> ${keyGames.worstLoss.moves} coups seulement ${keyGames.worstLoss.url ? `<a href="${keyGames.worstLoss.url}" target="_blank" style="color:var(--accent-red)">voir la partie</a>` : ''} - blunder probable en ouverture</div>`;
            }
            if (keyGames.longest) {
                html += `<div class="improvement-item"><strong>📖 Partie la plus longue :</strong> ${keyGames.longest.moves} coups (${keyGames.longest.result})</div>`;
            }
            html += `</div>`;
        }
        
        // Section analyse moteur Stockfish
        if (analysis.engine && analysis.engine.engineAvailable) {
            const eng = analysis.engine;
            html += `
                <div class="stat-card" style="border-left-color:var(--accent-blue)">
                    <h3 style="color:var(--accent-blue)">🤖 Analyse moteur Stockfish</h3>
                    <div class="stat-grid">
                        <div class="stat-item">
                            <div class="value" style="background:linear-gradient(135deg,var(--accent-blue),#2563eb);-webkit-background-clip:text;-webkit-text-fill-color:transparent">${eng.averageAccuracy}%</div>
                            <div class="label">Accuracy moyenne</div>
                        </div>
                        <div class="stat-item">
                            <div class="value" style="font-size:1.5em">${eng.games.length}</div>
                            <div class="label">Parties analysées</div>
                        </div>
                    </div>
            `;
            
            if (eng.bestGame && eng.worstGame) {
                html += `
                    <div class="improvement-item" style="border-left-color:var(--accent-green)">
                        <strong style="color:var(--accent-green)">🏆 Meilleure partie :</strong> ${eng.bestGame.accuracy}% de précision
                        ${eng.bestGame.url ? `<a href="${eng.bestGame.url}" target="_blank" style="color:var(--accent-gold)">voir la partie</a>` : ''}
                    </div>
                    <div class="improvement-item" style="border-left-color:var(--accent-red)">
                        <strong style="color:var(--accent-red)">📉 Partie à améliorer :</strong> ${eng.worstGame.accuracy}% de précision
                        ${eng.worstGame.url ? `<a href="${eng.worstGame.url}" target="_blank" style="color:var(--accent-gold)">voir la partie</a>` : ''}
                    </div>
                `;
            }
            html += `</div>`;
            
            // Top erreurs
            if (eng.topErrors && eng.topErrors.length > 0) {
                html += `
                    <div class="stat-card" style="border-left-color:var(--accent-red)">
                        <h3 style="color:var(--accent-red)">⚠️ Principales erreurs détectées</h3>
                `;
                eng.topErrors.forEach(err => {
                    const typeLabel = err.type === 'blunder' ? 'Blunder' : err.type === 'mistake' ? 'Erreur' : 'Imprécision';
                    html += `
                        <div class="improvement-item" style="border-left-color:var(--accent-red)">
                            <strong>${typeLabel} au coup ${err.moveNumber} : ${err.move}</strong>
                            <span style="color:var(--text-muted)"> (perte ${err.loss} cp, meilleur coup : ${err.bestMove || '?'})</span>
                        </div>
                    `;
                });
                html += `</div>`;
            }
            
            // Top coups brillants
            if (eng.topBrilliants && eng.topBrilliants.length > 0) {
                html += `
                    <div class="stat-card" style="border-left-color:var(--accent-green)">
                        <h3 style="color:var(--accent-green)">💎 Coups brillants détectés</h3>
                `;
                eng.topBrilliants.forEach(b => {
                    html += `
                        <div class="improvement-item" style="border-left-color:var(--accent-green)">
                            <strong>Coup ${b.moveNumber} : ${b.move}</strong>
                            <span style="color:var(--text-muted)"> (gain ${b.gain} cp)</span>
                        </div>
                    `;
                });
                html += `</div>`;
            }
        } else if (analysis.engine && !analysis.engine.engineAvailable) {
            html += `
                <div class="stat-card" style="opacity:0.7">
                    <h3>🤖 Analyse moteur</h3>
                    <p style="color:var(--text-muted)">Le moteur Stockfish n'a pas pu être chargé.</p>
                    <p style="color:var(--accent-red);font-size:0.85em">Détail : ${analysis.engine.error || 'cause inconnue'}</p>
                    <p style="color:var(--text-muted);font-size:0.85em">Les statistiques de base sont affichées.</p>
                </div>
            `;
        }
        
        html += `<div class="lesson-card">
            <h3>Votre Leçon Personnalisée</h3>
        `;
        
        lessons.forEach(lesson => {
            html += `
                <div class="lesson-item">
                    <div class="lesson-title">${lesson.title}</div>
                    <div class="lesson-content">${lesson.content}</div>
                </div>
            `;
        });
        
        html += `</div>`;
        
        return html;
    }
}

// Export pour utilisation dans le browser
window.ChessAnalyzer = ChessAnalyzer;
