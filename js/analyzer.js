// Moteur d'analyse des parties d'échecs
// Analyse les patterns, erreurs communes et génère des recommandations

class ChessAnalyzer {
    constructor() {
        this.openingPatterns = {
            'e4': 'Ouverture en jeu de centre (1.e4)',
            'd4': 'Ouverture fermé (1.d4)',
            'c4': 'Ouverture anglaise (1.c4)',
            'Nf3': 'Ouverture Réti (1.Cf3)',
            'g3': 'Ouverture King's Indian Attack',
            'f4': 'Ouverture Bird',
            'b3': 'Ouverture Larsen'
        };
    }

    /**
     * Analyse complète d'un ensemble de parties
     */
    analyze(games, username) {
        if (!games || games.length === 0) {
            return {
                error: 'Aucune partie trouvée pour cet utilisateur'
            };
        }
        
        const stats = this.calculateStats(games, username);
        const openings = this.analyzeOpenings(games, username);
        const mistakes = this.detectCommonMistakes(games, username);
        const lessons = this.generateLessons(stats, openings, mistakes);
        
        return {
            username,
            totalGames: games.length,
            stats,
            openings,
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
        let wins = 0, losses = 0, draws = 0;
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
            }
        });
        
        const total = games.length;
        
        return {
            total,
            wins,
            losses,
            draws,
            winRate: total > 0 ? ((wins / total) * 100).toFixed(1) : 0,
            lossRate: total > 0 ? ((losses / total) * 100).toFixed(1) : 0,
            drawRate: total > 0 ? ((draws / total) * 100).toFixed(1) : 0,
            asWhite,
            asBlack,
            whiteWinRate: asWhite > 0 ? ((whiteWins / asWhite) * 100).toFixed(1) : 0,
            blackWinRate: asBlack > 0 ? ((blackWins / asBlack) * 100).toFixed(1) : 0
        };
    }

    /**
     * Analyse les ouvertures jouées
     */
    analyzeOpenings(games, username) {
        const openingCounts = {};
        const api = new ChessAPI();
        
        games.forEach(game => {
            const pgn = game.pgn || '';
            // Extraire les premiers coups de l'ouverture
            const moves = this.extractOpeningMoves(pgn);
            if (moves.length > 0) {
                const firstMove = moves[0];
                openingCounts[firstMove] = (openingCounts[firstMove] || 0) + 1;
            }
        });
        
        // Trier par fréquence
        const sorted = Object.entries(openingCounts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([move, count]) => ({
                move,
                count,
                percentage: ((count / games.length) * 100).toFixed(1),
                description: this.openingPatterns[move] || 'Ouverture atypique'
            }));
        
        return sorted;
    }

    /**
     * Extrait les premiers coups d'une partie PGN
     */
    extractOpeningMoves(pgn) {
        // Nettoyer le PGN
        const cleanPgn = pgn
            .replace(/\{[^}]*\}/g, '') // Enlever les commentaires
            .replace(/;[^\n]*/g, '') // Enlever les commentaires ligne
            .replace(/\d+\./g, '') // Enlever les numéros de coup
            .replace(/\$/g, '') // Enlever les annotations
            .trim();
        
        const moves = cleanPgn.split(/\s+/).filter(m => m.length > 0);
        return moves.slice(0, 10); // Premiers 10 coups
    }

    /**
     * Détecte les erreurs communes
     */
    detectCommonMistakes(games, username) {
        const api = new ChessAPI();
        const mistakes = {
            blunders: 0,
            timeouts: 0,
            poorOpenings: 0,
            patterns: []
        };
        
        games.forEach(game => {
            const result = api.getUserResult(game, username);
            const pgn = game.pgn || '';
            
            // Détecter les timeouts
            if (game.time_class === 'blitz' || game.time_class === 'bullet') {
                // Analyser si la partie s'est terminée par timeout
                if (pgn.includes(' loses on time') || pgn.includes(' wins on time')) {
                    mistakes.timeouts++;
                }
            }
            
            // Détecter les erreurs grossières (blunders)
            // Une partie perdue rapidement peut indiquer un blunder
            const moves = this.extractOpeningMoves(pgn);
            if (moves.length < 15 && result === 'loss') {
                mistakes.blunders++;
            }
        });
        
        // Générer des patterns basés sur les statistiques
        if (mistakes.timeouts > games.length * 0.2) {
            mistakes.patterns.push({
                type: 'time_management',
                severity: 'high',
                message: `Vous perdez beaucoup de parties sur le temps (${mistakes.timeouts} parties). Travaillez votre gestion du temps.`
            });
        }
        
        if (mistakes.blunders > games.length * 0.15) {
            mistakes.patterns.push({
                type: 'blunders',
                severity: 'medium',
                message: `Vous faites beaucoup d'erreurs grossières (${mistakes.blunders} parties). Prenez le temps d'analyser la position avant de jouer.`
            });
        }
        
        return mistakes;
    }

    /**
     * Génère des leçons personnalisées
     */
    generateLessons(stats, openings, mistakes) {
        const lessons = [];
        
        // Leçon sur le taux de victoires
        if (stats.winRate < 40) {
            lessons.push({
                category: 'Résultats',
                priority: 'high',
                title: 'Améliorer votre taux de victoire',
                content: `Votre taux de victoire est de ${stats.winRate}%. Concentrez-vous sur l'analyse de vos parties perdues pour identifier vos erreurs récurrentes.`,
                actions: [
                    'Analysez chaque partie perdue avec un moteur d\'échecs',
                    'Identifiez le moment clé où vous avez perdu l\'avantage',
                    'Travaillez vos finales de partie'
                ]
            });
        } else if (stats.winRate >= 60) {
            lessons.push({
                category: 'Résultats',
                priority: 'low',
                title: 'Excellent travail !',
                content: `Avec un taux de victoire de ${stats.winRate}%, vous êtes sur la bonne voie. Continuez à affiner votre jeu.`,
                actions: [
                    'Analysez vos victoires pour comprendre vos forces',
                    'Travaillez sur des adversaires plus forts',
                    'Participez à des tournois'
                ]
            });
        }
        
        // Leçon sur les ouvertures
        if (openings.length > 0) {
            const mainOpening = openings[0];
            lessons.push({
                category: 'Ouvertures',
                priority: 'medium',
                title: `Maîtrisez votre ouverture préférée`,
                content: `Vous jouez principalement ${mainOpening.description} (${mainOpening.percentage}% de vos parties). Approfondissez cette ouverture.`,
                actions: [
                    `Étudiez les variations principales de ${mainOpening.move}`,
                    'Apprenez les plans typiques des milieux de partie',
                    'Pratiquez avec des exercices tactiques'
                ]
            });
        }
        
        // Leçon sur la gestion du temps
        const timePattern = mistakes.patterns.find(p => p.type === 'time_management');
        if (timePattern) {
            lessons.push({
                category: 'Gestion du temps',
                priority: 'high',
                title: 'Améliorez votre gestion du temps',
                content: timePattern.message,
                actions: [
                    'Jouez des parties plus lentes pour réfléchir',
                    'Développez une routine de pensée avant chaque coup',
                    'Travaillez votre calcul des variations'
                ]
            });
        }
        
        // Leçon générale basée sur le style de jeu
        if (stats.asWhite > stats.asBlack * 1.5) {
            lessons.push({
                category: 'Stratégie',
                priority: 'medium',
                title: 'Équilibrez votre jeu avec les Blancs et les Noirs',
                content: `Vous jouez beaucoup plus avec les Blancs (${stats.asWhite} parties) qu'avec les Noirs (${stats.asBlack} parties). Travaillez vos défenses.`,
                actions: [
                    'Étudiez les défenses contre 1.e4 et 1.d4',
                    'Apprenez à transformer une position égale en avantage',
                    'Travaillez votre jeu positionnel'
                ]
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
        
        const { stats, openings, lessons } = analysis;
        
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
                        <div class="label">Victoires</div>
                    </div>
                    <div class="stat-item loss">
                        <div class="value">${stats.lossRate}%</div>
                        <div class="label">Défaites</div>
                    </div>
                    <div class="stat-item draw">
                        <div class="value">${stats.drawRate}%</div>
                        <div class="label">Nuls</div>
                    </div>
                </div>
            </div>
        `;
        
        if (openings.length > 0) {
            html += `
                <div class="stat-card">
                    <h3>📚 Vos Ouvertures Préférées</h3>
                    <div class="opening-list">
            `;
            openings.forEach(op => {
                html += `<span class="opening-tag">${op.move} · ${op.percentage}%</span>`;
            });
            html += `
                    </div>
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
