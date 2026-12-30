// Serverless Function : Proxy pour l'API Chess.com
// Contourne les restrictions CORS en faisant les requêtes côté serveur

module.exports = async (req, res) => {
    // Activer CORS pour notre domaine
    res.setHeader('Access-Control-Allow-Credentials', true);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    
    if (req.method === 'OPTIONS') {
        res.status(200).end();
        return;
    }
    
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }
    
    const { endpoint } = req.query;
    
    if (!endpoint) {
        return res.status(400).json({ error: 'Endpoint parameter is required' });
    }
    
    // Valider que l'endpoint commence par "player/"
    if (!endpoint.startsWith('player/')) {
        return res.status(400).json({ error: 'Invalid endpoint. Must start with "player/"' });
    }
    
    try {
        const chessApiUrl = `https://api.chess.com/pub/${endpoint}`;
        
        const response = await fetch(chessApiUrl, {
            method: 'GET',
            headers: {
                'User-Agent': 'ChessLearner/1.0 (https://github.com/SclayLB/chess-learner; contact: your-email@example.com)',
                'Accept': 'application/json'
            }
        });
        
        if (!response.ok) {
            const errorText = await response.text();
            return res.status(response.status).json({
                error: `Chess.com API error: ${response.status}`,
                details: errorText
            });
        }
        
        const data = await response.json();
        
        // Ajouter des headers de cache
        res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate');
        
        return res.status(200).json(data);
        
    } catch (error) {
        console.error('Proxy error:', error);
        return res.status(500).json({
            error: 'Internal server error',
            message: error.message
        });
    }
};
