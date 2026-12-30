// Client pour l'API Chess.com via notre backend proxy
// Contourne les restrictions CORS en passant par nos serverless functions

class ChessAPI {
    constructor() {
        // En production, ces URLs pointent vers nos serverless functions Vercel
        // En développement local, on peut utiliser une URL de base différente
        this.baseURL = window.location.origin;
    }

    /**
     * Récupère le profil d'un joueur
     */
    async getPlayerProfile(username) {
        const response = await fetch(`${this.baseURL}/api/chess-proxy?endpoint=player/${username}`);
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Joueur non trouvé');
        }
        return response.json();
    }

    /**
     * Récupère la liste des archives de parties mensuelles
     */
    async getPlayerGames(username) {
        const response = await fetch(`${this.baseURL}/api/chess-proxy?endpoint=player/${username}/games`);
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Impossible de récupérer les parties');
        }
        return response.json();
    }

    /**
     * Récupère les parties d'un mois spécifique
     */
    async getMonthlyGames(username, year, month) {
        const response = await fetch(
            `${this.baseURL}/api/chess-proxy?endpoint=player/${username}/games/${year}/${month}`
        );
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Impossible de récupérer les parties du mois');
        }
        return response.json();
    }

    /**
     * Récupère les parties des N derniers mois
     * Itère directement sur les mois sans dépendre de la liste des archives
     * (l'API Chess.com a changé de format pour /games)
     */
    async getRecentGames(username, monthsCount = 3) {
        const games = [];
        const now = new Date();
        
        for (let i = 0; i < monthsCount; i++) {
            const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const year = date.getFullYear();
            const month = String(date.getMonth() + 1).padStart(2, '0');
            try {
                const monthlyData = await this.getMonthlyGames(username, year, month);
                if (monthlyData.games && monthlyData.games.length > 0) {
                    games.push(...monthlyData.games);
                }
            } catch (e) {
                console.warn(`Impossible de récupérer ${year}/${month}:`, e.message);
            }
        }
        
        return games;
    }

    /**
     * Filtre les parties où l'utilisateur était impliqué
     */
    filterUserGames(games, username) {
        const usernameLower = username.toLowerCase();
        return games.filter(game => {
            const white = game.white?.username?.toLowerCase() || '';
            const black = game.black?.username?.toLowerCase() || '';
            return white === usernameLower || black === usernameLower;
        });
    }

    /**
     * Détermine si l'utilisateur était blanc ou noir
     */
    getUserColor(game, username) {
        const usernameLower = username.toLowerCase();
        const white = game.white?.username?.toLowerCase() || '';
        return white === usernameLower ? 'white' : 'black';
    }

    /**
     * Détermine le résultat pour l'utilisateur
     * Le résultat Chess.com est dans les headers PGN [Result "..."] ou white/black.result
     */
    getUserResult(game, username) {
        const userColor = this.getUserColor(game, username);
        
        // Essayer plusieurs sources de résultat
        let result = game.result || '';
        
        if (!result && game.pgn) {
            const match = game.pgn.match(/\[Result "([^"]+)"\]/);
            if (match) result = match[1];
        }
        
        if (!result) {
            result = game.white?.result || game.black?.result || '';
        }
        
        if (result.includes('1-0')) {
            return userColor === 'white' ? 'win' : 'loss';
        } else if (result.includes('0-1')) {
            return userColor === 'black' ? 'win' : 'loss';
        } else if (result.includes('1/2')) {
            return 'draw';
        }
        return 'unknown';
    }
}

// Export pour utilisation dans le browser
window.ChessAPI = ChessAPI;
