// Serverless Function : Proxy pour l'API Chess.com
// Contourne les restrictions CORS et le blocage des datacenters cloud
// Utilise allorigins.win en fallback si l'appel direct est bloqué

module.exports = async (req, res) => {
    // Activer CORS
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
        return res.status(400).json({ error: 'Endpoint parameter is required' });
    }
    
    if (!endpoint.startsWith('player/')) {
        return res.status(400).json({ error: 'Invalid endpoint. Must start with "player/"' });
    }
    
    const chessApiUrl = `https://api.chess.com/pub/${endpoint}`;
    
    // Liste des méthodes de récupération : direct d'abord, puis proxies en fallback
    const attempts = [
        { name: 'direct', url: chessApiUrl, headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; ChessLearner/1.0; +https://github.com/SclayLB/chess-learner)',
            'Accept': 'application/json'
        }},
        { name: 'allorigins', url: `https://api.allorigins.win/raw?url=${encodeURIComponent(chessApiUrl)}`, headers: {
            'Accept': 'application/json'
        }}
    ];
    
    let lastError = null;
    
    for (const attempt of attempts) {
        try {
            console.log(`[${attempt.name}] Fetching: ${attempt.url.substring(0, 100)}`);
            
            const response = await fetch(attempt.url, {
                method: 'GET',
                headers: attempt.headers
            });
            
            if (!response.ok) {
                lastError = { method: attempt.name, status: response.status };
                console.log(`[${attempt.name}] HTTP ${response.status}, trying next...`);
                continue;
            }
            
            const text = await response.text();
            
            // Vérifier que la réponse est du JSON valide (allorigins peut retourner du HTML d'erreur)
            let data;
            try {
                data = JSON.parse(text);
            } catch (e) {
                lastError = { method: attempt.name, error: 'Invalid JSON response' };
                console.log(`[${attempt.name}] Invalid JSON, trying next...`);
                continue;
            }
            
            // Vérifier que ce n'est pas une erreur Chess.com déguisée
            if (data.code !== undefined && data.message) {
                lastError = { method: attempt.name, error: data.message };
                console.log(`[${attempt.name}] Chess.com error: ${data.message}, trying next...`);
                continue;
            }
            
            console.log(`[${attempt.name}] Success!`);
            res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate');
            return res.status(200).json(data);
            
        } catch (error) {
            lastError = { method: attempt.name, error: error.message };
            console.log(`[${attempt.name}] Exception: ${error.message}, trying next...`);
            continue;
        }
    }
    
    // Tous les attempts ont échoué
    console.error('All attempts failed:', JSON.stringify(lastError));
    return res.status(502).json({
        error: 'Unable to fetch data from Chess.com',
        details: lastError
    });
};
