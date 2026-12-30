// Application principale Chess Learner - Version refondue

 document.addEventListener('DOMContentLoaded', () => {
    const usernameInput = document.getElementById('username');
    const analyzeBtn = document.getElementById('analyze-btn');
    const loadingSection = document.getElementById('loading');
    const loadingStep = document.getElementById('loading-step');
    const progressFill = document.getElementById('progress-fill');
    const resultsSection = document.getElementById('results');
    const resultsContent = document.getElementById('results-content');
    const errorSection = document.getElementById('error');
    const errorMessage = document.getElementById('error-message');
    const newAnalysisBtn = document.getElementById('new-analysis');
    
    const chessAPI = new ChessAPI();
    const analyzer = new ChessAnalyzer();
    const supabase = new SupabaseClient();
    
    // Gestion des boutons exemples
    document.querySelectorAll('.example-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            usernameInput.value = btn.dataset.username;
            handleAnalyze();
        });
    });
    
    analyzeBtn.addEventListener('click', handleAnalyze);
    usernameInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleAnalyze();
    });
    
    newAnalysisBtn.addEventListener('click', () => {
        usernameInput.value = '';
        hideAllSections();
        usernameInput.focus();
    });
    
    // Simulation de progression
    let progressInterval;
    function startProgress() {
        let progress = 0;
        progressFill.style.width = '0%';
        progressInterval = setInterval(() => {
            progress += Math.random() * 15;
            if (progress > 90) progress = 90;
            progressFill.style.width = progress + '%';
        }, 500);
    }
    
    function completeProgress() {
        clearInterval(progressInterval);
        progressFill.style.width = '100%';
    }
    
    async function handleAnalyze() {
        const username = usernameInput.value.trim();
        
        if (!username) {
            showError('Veuillez entrer un pseudo Chess.com');
            return;
        }
        
        // Réinitialiser l'interface
        hideAllSections();
        showLoading('Validation du pseudo...');
        startProgress();
        analyzeBtn.disabled = true;
        
        try {
            // Étape 1 : Valider le joueur
            setLoadingStep('Validation du pseudo...');
            const profile = await chessAPI.getPlayerProfile(username);
            
            // Étape 2 : Récupérer les parties récentes (3 derniers mois)
            setLoadingStep('Récupération des parties récentes...');
            const games = await chessAPI.getRecentGames(username, 3);
            
            if (games.length === 0) {
                throw new Error('Aucune partie récente trouvée');
            }
            
            // Étape 3 : Filtrer les parties de l'utilisateur
            setLoadingStep('Analyse des parties...');
            const userGames = chessAPI.filterUserGames(games, username);
            
            if (userGames.length === 0) {
                throw new Error('Aucune partie trouvée où vous étiez impliqué');
            }
            
            // Étape 4 : Analyser (stats de base)
            setLoadingStep('Génération de votre leçon personnalisée...');
            const analysis = analyzer.analyze(userGames, username);
            
            // Étape 5 : Analyse moteur Stockfish (accuracy, erreurs, coups brillants)
            const engine = new ChessEngine();
            setLoadingStep('Initialisation du moteur Stockfish...');
            const engineResults = await engine.analyzeGames(userGames, username, (step) => {
                setLoadingStep(step);
            });
            analysis.engine = engineResults;
            
            // Régénérer les leçons avec les données moteur pour des conseils spécifiques
            analysis.lessons = analyzer.generateLessons(
                analysis.stats, analysis.openings, analysis.mistakes, analysis.timeStats, analysis.engine
            );
            
            // Étape 6 : Sauvegarder dans Supabase (si configuré)
            setLoadingStep('Sauvegarde de votre analyse...');
            await supabase.saveAnalysis(analysis);
            
            // Étape 7 : Afficher les résultats
            completeProgress();
            setTimeout(() => showResults(analysis), 500);
            
        } catch (error) {
            console.error('Erreur:', error);
            clearInterval(progressInterval);
            showError(error.message || 'Une erreur est survenue');
        } finally {
            analyzeBtn.disabled = false;
        }
    }
    
    function setLoadingStep(step) {
        loadingStep.textContent = step;
    }
    
    function showLoading(step) {
        loadingSection.classList.remove('hidden');
        loadingStep.textContent = step;
    }
    
    function showResults(analysis) {
        hideAllSections();
        resultsContent.innerHTML = analyzer.generateResultsHTML(analysis);
        resultsSection.classList.remove('hidden');
        // Scroll to results
        resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
