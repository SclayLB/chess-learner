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
    
    // Parser l'URL manuellement pour être robuste
    const protocol = req.headers['x-forwarded-proto'] || 'https';
    const host = req.headers.host;
    const fullUrl = `${protocol}://${host}${req.url}`;
    const url = new URL(fullUrl);
    const endpoint = url.searchParams.get('endpoint');
    
    if (!endpoint) {
        return res.status(400).json({ error: 'Endpoint parameter is required', url: req.url });
    }
    
    // Valider que l'endpoint commence par "player/"
    if (!endpoint.startsWith('player/')) {
        return res.status(400).json({ error: 'Invalid endpoint. Must start with "player/"', received: endpoint });
    }
    
    try {
        const chessApiUrl = `https://api.chess.com/pub/${endpoint}`;
        console.log('Fetching:', chessApiUrl);
        
        const response = await fetch(chessApiUrl, {
            method: 'GET',
            headers: {
                'User-Agent': 'Mozilla/5.0 (compatible; ChessLearner/1.0; +https://github.com/SclayLB/chess-learner)',
                'Accept': 'application/json',
                'Accept-Language': 'en-US,en;q=0.9'
            }
        });
        
        if (!response.ok) {
            const errorText = await response.text();
            console.error('Chess.com API error:', response.status, errorText);
            return res.status(response.status).json({
                error: `Chess.com API error: ${response.status}`,
                url: chessApiUrl,
                details: errorText.substring(0, 500)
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
