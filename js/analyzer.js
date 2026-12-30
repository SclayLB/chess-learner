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
        const mistakes = this.detectCommonMistakes(games, username);
        const lessons = this.generateLessons(stats, openings, mistakes, timeStats);
        
        return {
            username,
            totalGames: games.length,
            stats,
            openings,
            timeStats,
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
     * Génère des leçons personnalisées SPÉCIFIQUES et ACTIONNABLES
     * Utilise les données moteur Stockfish quand disponibles
     */
    generateLessons(stats, openings, mistakes, timeStats, engine) {
        const lessons = [];
        
        // 1. Leçon précision Stockfish (si moteur disponible)
        if (engine && engine.engineAvailable && engine.games && engine.games.length > 0) {
            const avgAcc = engine.averageAccuracy;
            const totalErrors = engine.topErrors ? engine.topErrors.length : 0;
            
            if (avgAcc < 60) {
                lessons.push({
                    category: 'Précision',
                    priority: 'high',
                    title: `Votre précision est de ${avgAcc}% - voici où vous perdez`,
                    content: `L'analyse Stockfish (profondeur 10) de ${engine.games.length} parties révèle ${totalErrors} erreurs majeures. Votre plus grosse fuite : ${engine.topErrors[0] ? `le coup ${engine.topErrors[0].move} (perte de ${engine.topErrors[0].loss} cp, meilleur coup : ${engine.topErrors[0].bestMove})` : 'analyse en cours'}. Travaillez ces positions précisément.`,
                });
            } else {
                lessons.push({
                    category: 'Précision',
                    priority: 'low',
                    title: `Bonne précision : ${avgAcc}%`,
                    content: `Votre précision moyenne est de ${avgAcc}%. Continuez à affiner les positions clés détectées par Stockfish.`,
                });
            }
            
            // Leçon sur la pire partie identifiée par accuracy
            if (engine.worstGame && engine.bestGame && engine.games.length > 1) {
                lessons.push({
                    category: 'Parties clés',
                    priority: 'medium',
                    title: `Analysez votre partie à ${engine.worstGame.accuracy}% de précision`,
                    content: `Votre partie la plus fragile a une précision de ${engine.worstGame.accuracy}% contre ${engine.bestGame.accuracy}% pour votre meilleure. Rejouez la partie à ${engine.worstGame.accuracy}% en identifiant les ${engine.worstGame.errors.length} erreurs détectées.`,
                });
            }
        }
        
        // 2. Leçon ouvertures : cibler la pire ouverture jouée régulièrement
        const weakOpenings = openings.filter(o => o.count >= 2 && parseFloat(o.winRate) < 45);
        if (weakOpenings.length > 0) {
            const worst = weakOpenings.sort((a, b) => parseFloat(a.winRate) - parseFloat(b.winRate))[0];
            lessons.push({
                category: 'Ouvertures',
                priority: 'high',
                title: `Votre ouverture ${worst.move} vous fait perdre`,
                content: `Vous jouez ${worst.description} dans ${worst.count} parties avec seulement ${worst.winRate}% de victoires. Étudiez les variations principales et les plans typiques de cette ouverture pour inverser la tendance.`,
            });
        } else if (openings.length > 0) {
            const main = openings[0];
            lessons.push({
                category: 'Ouvertures',
                priority: 'low',
                title: `Solide avec ${main.move}`,
                content: `Votre ouverture principale (${main.description}) vous donne ${main.winRate}% de victoires sur ${main.count} parties. Maintenez ce travail.`,
            });
        }
        
        // 3. Leçon cadence : identifier la cadence la plus faible
        if (timeStats.length > 1) {
            const sorted = [...timeStats].sort((a, b) => parseFloat(a.winRate) - parseFloat(b.winRate));
            const weakest = sorted[0];
            if (parseFloat(weakest.winRate) < 45 && weakest.count >= 2) {
                lessons.push({
                    category: 'Cadence',
                    priority: 'medium',
                    title: `Vos parties ${weakest.timeClass} sont votre point faible`,
                    content: `Sur ${weakest.count} parties ${weakest.timeClass}, vous gagnez ${weakest.winRate}%. Travaillez spécifiquement ce format (gestion du temps, calculs rapides).`,
                });
            }
        }
        
        // 4. Leçon gestion du temps (timeouts détectés)
        const timePattern = mistakes.patterns.find(p => p.type === 'time_management');
        if (timePattern) {
            lessons.push({
                category: 'Gestion du temps',
                priority: 'high',
                title: 'Vos défaites sur le temps coûtent cher',
                content: timePattern.message + ' Jouez quelques parties plus lentes pour ancrer votre calcul.',
            });
        }
        
        // 5. Leçon blunders précoces
        const blunderPattern = mistakes.patterns.find(p => p.type === 'blunders');
        if (blunderPattern) {
            lessons.push({
                category: 'Ouvertures',
                priority: 'high',
                title: 'Vos défaites précoces révèlent une préparation insuffisante',
                content: blunderPattern.message,
            });
        }
        
        // 6. Fallback résultats si aucune leçon spécifique
        if (lessons.length === 0) {
            lessons.push({
                category: 'Résultats',
                priority: 'low',
                title: `Bilan : ${stats.winRate}% de victoires`,
                content: `Sur ${stats.total} parties analysées : ${stats.wins} victoires, ${stats.losses} défaites, ${stats.draws} nuls. Poursuivez votre progression.`,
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
        
        const { stats, openings, timeStats, lessons } = analysis;
        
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
