// Serverless Function :Expose la configuration publique Supabase au frontend
// Les variables d'environnement NEXT_PUBLIC_* sont lues côté serveur

module.exports = async (req, res) => {
    // Activer CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    
    if (req.method === 'OPTIONS') {
        res.status(200).end();
        return;
    }
    
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }
    
    // Retourner la configuration publique
    // Ces valeurs sont publiques par design (clé anon Supabase)
    return res.status(200).json({
        supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
        supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
    });
};
