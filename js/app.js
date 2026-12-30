// Application principale Chess Learner

 document.addEventListener('DOMContentLoaded', () => {
    const usernameInput = document.getElementById('username');
    const analyzeBtn = document.getElementById('analyze-btn');
    const loadingSection = document.getElementById('loading');
    const loadingStep = document.getElementById('loading-step');
    const resultsSection = document.getElementById('results');
    const resultsContent = document.getElementById('results-content');
    const errorSection = document.getElementById('error');
    const errorMessage = document.getElementById('error-message');
    
    const chessAPI = new ChessAPI();
    const analyzer = new ChessAnalyzer();
    
    analyzeBtn.addEventListener('click', handleAnalyze);
    usernameInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleAnalyze();
    });
    
    async function handleAnalyze() {
        const username = usernameInput.value.trim();
        
        if (!username) {
            showError('Veuillez entrer un pseudo Chess.com');
            return;
        }
        
        // Réinitialiser l'interface
        hideAllSections();
        showLoading('Validation du pseudo...');
        analyzeBtn.disabled = true;
        
        try {
            // Étape 1 : Valider le joueur
            showLoading('Validation du pseudo...');
            const profile = await chessAPI.getPlayerProfile(username);
            
            // Étape 2 : Récupérer la liste des archives
            showLoading('Récupération de l\'historique...');
            const archives = await chessAPI.getPlayerGames(username);
            
            if (!archives.archives || archives.archives.length === 0) {
                throw new Error('Aucune partie trouvée pour ce joueur');
            }
            
            // Étape 3 : Récupérer les parties récentes (3 derniers mois)
            showLoading('Récupération des parties récentes...');
            const games = await chessAPI.getRecentGames(username, 3);
            
            if (games.length === 0) {
                throw new Error('Aucune partie récente trouvée');
            }
            
            // Étape 4 : Filtrer les parties de l'utilisateur
            showLoading('Analyse des parties...');
            const userGames = chessAPI.filterUserGames(games, username);
            
            if (userGames.length === 0) {
                throw new Error('Aucune partie trouvée où vous étiez impliqué');
            }
            
            // Étape 5 : Analyser
            showLoading('Génération de votre leçon personnalisée...');
            const analysis = analyzer.analyze(userGames, username);
            
            // Étape 6 : Afficher les résultats
            showResults(analysis);
            
        } catch (error) {
            console.error('Erreur:', error);
            showError(error.message || 'Une erreur est survenue');
        } finally {
            analyzeBtn.disabled = false;
        }
    }
    
    function showLoading(step) {
        loadingSection.classList.remove('hidden');
        loadingStep.textContent = step;
    }
    
    function showResults(analysis) {
        hideAllSections();
        resultsContent.innerHTML = analyzer.generateResultsHTML(analysis);
        resultsSection.classList.remove('hidden');
    }
    
    function showError(message) {
        hideAllSections();
        errorMessage.textContent = message;
        errorSection.classList.remove('hidden');
    }
    
    function hideAllSections() {
        loadingSection.classList.add('hidden');
        resultsSection.classList.add('hidden');
        errorSection.classList.add('hidden');
    }
});
