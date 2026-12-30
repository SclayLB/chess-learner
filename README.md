# ♟️ Chess Learner

Analysez vos parties Chess.com et recevez une leçon personnalisée pour améliorer votre jeu.

> **Non affilié à Chess.com** - Cette application utilise l'API publique Chess.com.

## ✨ Fonctionnalités

- 🔍 Analyse de vos parties Chess.com récentes
- 📊 Statistiques détaillées (winrate, ouvertures préférées)
- 🎓 Leçons personnalisées basées sur votre style de jeu
- 💡 Détection de patterns et recommandations d'amélioration
- 🆓 **100% Gratuit** (hébergement Vercel + API Chess.com publique)

## 🚀 Déploiement Rapide

### Option 1 : Déployer sur Vercel (Recommandé)

1. **Fork ce repository** sur GitHub
2. Allez sur [Vercel](https://vercel.com/new)
3. Importez votre repository
4. Cliquez sur **Deploy**
5. Votre site est en ligne en 2 minutes ! 🎉

### Option 2 : Déployer sur GitHub Pages + Backend séparé

Si vous préférez GitHub Pages pour le frontend :

1. Activez GitHub Pages dans les settings du repository
2. Déployez le backend sur Vercel séparément
3. Mettez à jour l'URL de l'API dans `js/chess-api.js`

## 🛠️ Développement Local

```bash
# Installer Vercel CLI
npm i -g vercel

# Lancer en local
vercel dev
```

## 📁 Structure du Projet

```
chess-learner/
├── index.html          # Page principale
├── css/
│   └── style.css       # Styles
├── js/
│   ├── app.js          # Logique principale
│   ├── chess-api.js    # Client API Chess.com
│   └── analyzer.js     # Moteur d'analyse
├── api/
│   └── chess-proxy.js  # Serverless function (proxy CORS)
├── supabase/
│   └── schema.sql      # Schéma base de données (optionnel)
├── vercel.json         # Configuration Vercel
└── package.json
```

## 🔧 Architecture Technique

```
Navigateur
    ↓
Vercel Serverless Function (/api/chess-proxy)
    ↓
API Chess.com PubAPI
    ↓
Retour des données → Analyse → Affichage
```

**Pourquoi un proxy ?** L'API Chess.com ne supporte pas CORS, donc nous devons passer par un backend.

## 📊 Analyse Effectuée

L'application analyse :
- ✅ Vos parties des 3 derniers mois
- ✅ Votre taux de victoire/défaite/nul
- ✅ Vos ouvertures les plus jouées
- ✅ Vospatterns d'erreurs (timeouts, blunders)
- ✅ Génère des leçons personnalisées

## 🔒 Aspects Légaux

- ✅ Utilise uniquement l'API publique Chess.com (PubAPI)
- ✅ Respecte les termes d'utilisation Chess.com
- ✅ Mentionne clairement la non-affiliation
- ✅ Pas de scraping, utilisation de l'API officielle
- ✅ Usage commercial autorisé par Chess.com

## 🤝 Contribution

Les contributions sont les bienvenues ! N'hésitez pas à ouvrir une issue ou une pull request.

## 📝 Licence

MIT License - voir le fichier LICENSE

## 🔗 Liens Utiles

- [API Chess.com PubAPI](https://support.chess.com/en/articles/9650547-what-is-the-pubapi-and-how-do-i-use-it)
- [Vercel Documentation](https://vercel.com/docs)
- [Supabase Documentation](https://supabase.com/docs)

---

Fait avec ❤️ pour la communauté des échecs
