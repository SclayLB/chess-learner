// Client Supabase pour sauvegarder les analyses
// Nécessite les clés Supabase configurées dans Vercel

class SupabaseClient {
    constructor() {
        // Ces valeurs seront injectées via les variables d'environnement Vercel
        this.url = window.SUPABASE_URL || '';
        this.key = window.SUPABASE_ANON_KEY || '';
        this.enabled = this.url && this.key;
    }

    /**
     * Sauvegarde une analyse dans Supabase
     */
    async saveAnalysis(analysis) {
        if (!this.enabled) {
            console.log('Supabase non configuré, analyse non sauvegardée');
            return null;
        }
        
        try {
            const response = await fetch(`${this.url}/rest/v1/analyses`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'apikey': this.key,
                    'Authorization': `Bearer ${this.key}`,
                    'Prefer': 'return=representation'
                },
                body: JSON.stringify({
                    username: analysis.username,
                    total_games: analysis.totalGames,
                    win_rate: parseFloat(analysis.stats.winRate),
                    loss_rate: parseFloat(analysis.stats.lossRate),
                    draw_rate: parseFloat(analysis.stats.drawRate),
                    as_white: analysis.stats.asWhite,
                    as_black: analysis.stats.asBlack,
                    favorite_opening: analysis.openings[0]?.move || null,
                    analysis_data: analysis
                })
            });
            
            if (!response.ok) {
                const error = await response.text();
                console.error('Erreur Supabase:', error);
                return null;
            }
            
            const data = await response.json();
            console.log('Analyse sauvegardée:', data);
            return data[0];
            
        } catch (error) {
            console.error('Erreur sauvegarde Supabase:', error);
            return null;
        }
    }

    /**
     * Récupère l'historique des analyses d'un utilisateur
     */
    async getUserHistory(username, limit = 10) {
        if (!this.enabled) return [];
        
        try {
            const response = await fetch(
                `${this.url}/rest/v1/analyses?username=eq.${username}&order=created_at.desc&limit=${limit}`,
                {
                    headers: {
                        'apikey': this.key,
                        'Authorization': `Bearer ${this.key}`
                    }
                }
            );
            
            if (!response.ok) return [];
            return await response.json();
            
        } catch (error) {
            console.error('Erreur récupération historique:', error);
            return [];
        }
    }

    /**
     * Récupère les statistiques globales
     */
    async getGlobalStats() {
        if (!this.enabled) return null;
        
        try {
            const response = await fetch(
                `${this.url}/rest/v1/global_stats`,
                {
                    headers: {
                        'apikey': this.key,
                        'Authorization': `Bearer ${this.key}`
                    }
                }
            );
            
            if (!response.ok) return null;
            const data = await response.json();
            return data[0];
            
        } catch (error) {
            console.error('Erreur stats globales:', error);
            return null;
        }
    }
}

// Export
window.SupabaseClient = SupabaseClient;
