# Chess Learner - Configuration Supabase
# À exécuter dans votre projet Supabase SQL Editor

-- Table pour stocker les analyses
CREATE TABLE IF NOT EXISTS analyses (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    username VARCHAR(50) NOT NULL,
    total_games INTEGER NOT NULL,
    win_rate DECIMAL(5,2),
    loss_rate DECIMAL(5,2),
    draw_rate DECIMAL(5,2),
    analysis_data JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index pour rechercher rapidement par username
CREATE INDEX IF NOT EXISTS idx_analyses_username ON analyses(username);
CREATE INDEX IF NOT EXISTS idx_analyses_created_at ON analyses(created_at DESC);

-- Politique RLS (Row Level Security) - optionnel pour l'instant
-- ALTER TABLE analyses ENABLE ROW LEVEL SECURITY;

-- Permitto à tous de lire (pour une app publique)
-- CREATE POLICY "Enable read access for all users" ON analyses
--     FOR SELECT USING (true);

-- Permitto à tous d'insérer (pour une app publique)
-- CREATE POLICY "Enable insert for all users" ON analyses
--     FOR INSERT WITH CHECK (true);
