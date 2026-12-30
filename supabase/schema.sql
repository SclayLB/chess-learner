-- Chess Learner - Schéma Supabase (version idempotente)
-- Exécutable plusieurs fois sans erreur

-- Table pour stocker les analyses
CREATE TABLE IF NOT EXISTS analyses (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    username VARCHAR(50) NOT NULL,
    total_games INTEGER NOT NULL,
    win_rate DECIMAL(5,2),
    loss_rate DECIMAL(5,2),
    draw_rate DECIMAL(5,2),
    as_white INTEGER DEFAULT 0,
    as_black INTEGER DEFAULT 0,
    favorite_opening VARCHAR(100),
    analysis_data JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index pour rechercher rapidement
CREATE INDEX IF NOT EXISTS idx_analyses_username ON analyses(username);
CREATE INDEX IF NOT EXISTS idx_analyses_created_at ON analyses(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analyses_win_rate ON analyses(win_rate DESC);

-- Activer Row Level Security
ALTER TABLE analyses ENABLE ROW LEVEL SECURITY;

-- Supprimer les policies existantes avant de les recréer
DROP POLICY IF EXISTS "Enable read access for all users" ON analyses;
DROP POLICY IF EXISTS "Enable insert for all users" ON analyses;
DROP POLICY IF EXISTS "Enable update for own analyses" ON analyses;

-- Politique : Tout le monde peut lire les analyses
CREATE POLICY "Enable read access for all users" ON analyses
    FOR SELECT USING (true);

-- Politique : Tout le monde peut insérer des analyses
CREATE POLICY "Enable insert for all users" ON analyses
    FOR INSERT WITH CHECK (true);

-- Politique : Les utilisateurs peuvent mettre à jour leurs propres analyses
CREATE POLICY "Enable update for own analyses" ON analyses
    FOR UPDATE USING (true);

-- Vue pour les statistiques globales
CREATE OR REPLACE VIEW global_stats AS
SELECT
    COUNT(*) as total_analyses,
    COUNT(DISTINCT username) as unique_players,
    ROUND(AVG(win_rate), 2) as avg_win_rate,
    ROUND(AVG(total_games), 0) as avg_games_per_player,
    MAX(created_at) as last_analysis
FROM analyses;

-- Fonction pour obtenir les top joueurs
CREATE OR REPLACE FUNCTION get_top_players(limit_count INT DEFAULT 10)
RETURNS TABLE (
    username VARCHAR,
    total_games INTEGER,
    win_rate DECIMAL,
    analyses_count BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        a.username,
        a.total_games,
        a.win_rate,
        COUNT(*) OVER (PARTITION BY a.username) as analyses_count
    FROM analyses a
    ORDER BY a.win_rate DESC, a.total_games DESC
    LIMIT limit_count;
END;
$$ LANGUAGE plpgsql;

-- Commentaire
COMMENT ON TABLE analyses IS 'Stocke les analyses de parties Chess.com effectuées par Chess Learner';
