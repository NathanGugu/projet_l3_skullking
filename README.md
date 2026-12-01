# ☠️ Skull King — Jeu de cartes multijoueur

Adaptation web du jeu de cartes **Skull King**, réalisée dans le cadre d'un projet universitaire de L3 informatique. Le but est de prédire le nombre de plis que l'on va remporter à chaque manche et de terminer la partie avec le meilleur score.

## Fonctionnalités

- Mode solo contre des bots : Simple, Moyen, Difficile, Expert et PIMC.
- Mode multijoueur en temps réel, avec création et recherche de salons (2 à 8 joueurs au total).
- Mode Piquant optionnel.
- Inscription, connexion et profil avec statistiques personnelles.
- Gestion des cartes, des paris, des plis et des scores côté serveur.
- Tests automatisés des règles du jeu et de la gestion des salons.

## Technologies

| Partie | Technologies |
| --- | --- |
| Interface | HTML, CSS, JavaScript |
| Serveur | Node.js, Express |
| Communication temps réel | Socket.IO |
| Base de données | MongoDB, Mongoose |
| Authentification | express-session, bcrypt |
| Tests | Jest |

## Installation et lancement

### 1. Prérequis

- Node.js **22 LTS ou 24 LTS recommandé** (les dépendances MongoDB et Mongoose demandent au minimum Node.js 20.19.0).
- npm (fourni avec Node.js).
- Git pour cloner le dépôt.
- Une base MongoDB locale ou un compte MongoDB Atlas pour utiliser les comptes et les statistiques.

Vérifier l'installation :

```bash
node -v
npm -v
git --version
```

### 2. Récupérer le projet

Remplacer `TON-PSEUDO` par le nom du compte GitHub (et adapter le nom du dépôt si nécessaire) :

```bash
git clone https://github.com/TON-PSEUDO/projet_l3_skullking.git
cd projet_l3_skullking
```

Si le dossier est déjà téléchargé, ouvrir simplement un terminal dans celui-ci.

### 3. Installer les dépendances

```bash
npm ci
```

Cette commande utilise le fichier `package-lock.json` pour installer les versions prévues par le projet. Si nécessaire, `npm install` est une alternative.

### 4. Configurer MongoDB

Créer un fichier `.env` à la racine du projet à partir du modèle fourni :

```bash
cp .env.example .env
```

Sous Windows PowerShell, utiliser `Copy-Item .env.example .env`.

**Option A — MongoDB local :** si un serveur MongoDB est installé et démarré sur le port 27017, utiliser :

```dotenv
MONGO_URI=mongodb://127.0.0.1:27017/skullking
```

Il est également possible de démarrer une base locale avec Docker, si Docker est installé :

```bash
docker run -d --name skullking-mongo -p 127.0.0.1:27017:27017 -v skullking-data:/data/db mongo:8
```

Pour redémarrer ce conteneur ultérieurement : `docker start skullking-mongo`.

**Option B — MongoDB Atlas :** créer un cluster, un utilisateur de base de données et autoriser l'adresse IP de la machine dans les paramètres d'accès réseau. Copier ensuite l'URI fournie par Atlas dans `.env` :

```dotenv
MONGO_URI=mongodb+srv://UTILISATEUR:MOT_DE_PASSE@CLUSTER.mongodb.net/skullking?retryWrites=true&w=majority
```

Remplacer les valeurs fictives par les informations du cluster. Encoder les caractères spéciaux du mot de passe si nécessaire. Aucun identifiant réel ne doit être publié sur GitHub.

### 5. Démarrer le serveur

Depuis la racine du projet :

```bash
node index.js
```

Le terminal doit afficher un message semblable à :

```text
C'est parti ! En attente de connexion sur le port 8080...
Base de données partagée connectée !
```

L'ordre des messages peut varier. Le second confirme que MongoDB est accessible.

### 6. Jouer

Ouvrir le navigateur à l'adresse **[http://localhost:8080](http://localhost:8080)**.

- Saisir un pseudo pour jouer, ou créer un compte pour conserver ses statistiques.
- Pour jouer seul : cliquer sur **Mode Solo**, choisir les bots, puis lancer la partie.
- Pour jouer à plusieurs : créer un salon ou rejoindre une partie existante sur le même serveur.

Pour tester le multijoueur sur un seul ordinateur, ouvrir deux navigateurs ou une fenêtre privée et choisir deux pseudos différents. Sur un réseau local, les autres joueurs peuvent utiliser `http://ADRESSE_IP_DU_SERVEUR:8080` si le réseau et le pare-feu autorisent la connexion.

Arrêter le serveur avec `Ctrl+C` dans le terminal.

## Tests

```bash
npm test
```

Pour lancer les tests séquentiellement :

```bash
npm test -- --runInBand
```

Les tests couvrent les règles du jeu et la gestion des salons.

## Structure du projet

```text
projet_l3_skullking/
├── index.js                    # Serveur Express et Socket.IO
├── package.json                # Dépendances et commande de test
├── package-lock.json           # Versions des dépendances
├── .env.example                # Modèle de configuration MongoDB
├── .gitignore
├── models/
│   └── User.js                 # Modèle des comptes et statistiques
├── public/
│   ├── skullKing.html          # Interface de jeu
│   ├── skullKing.css           # Styles
│   ├── skullKing.js            # Logique côté navigateur
│   ├── Connexion.html          # Connexion
│   └── inscriptions.html       # Inscription
├── src/
│   ├── Game.js                 # Déroulement des parties
│   ├── GameRules.js            # Règles du jeu
│   ├── LobbyManager.js         # Gestion des salons
│   ├── Card.js                 # Cartes
│   ├── Deck.js                 # Paquet de cartes
│   ├── Player.js               # Classe joueur
│   ├── HumanPlayer.js          # Joueur humain
│   ├── BotPlayer.js            # Classe de base des bots
│   └── Bots/                   # Stratégies des bots, dont PIMC
├── tests/
│   ├── GamesRules.test.js
│   └── LobbyManager.test.js
├── simulateur.js
├── simulateur_Stat1.js
├── simulateur_Stat2.js
└── simulateur_Stat_worker.js
```

## Dépannage

| Problème | Solution |
| --- | --- |
| `Cannot find module` | Exécuter `npm ci` depuis la racine. |
| `EADDRINUSE: address already in use :::8080` | Arrêter le programme utilisant le port 8080 ou changer le port dans `index.js` et l'adresse utilisée dans le navigateur. |
| Erreur MongoDB / `MONGO_URI` indéfini | Vérifier le fichier `.env` et l'URI de connexion. |
| MongoDB Atlas inaccessible | Vérifier l'accès réseau, les identifiants, la résolution DNS et la disponibilité du cluster. |
| Erreur de version Node.js | Utiliser Node.js 22 ou 24. |

## Sécurité et publication

- Ne jamais versionner `.env` ni `node_modules/`. Le fichier `.env.example` ne contient que des valeurs d'exemple.
- Le serveur actuel est conçu pour un usage de développement : avant un déploiement public, remplacer notamment le secret de session codé en dur par une valeur confidentielle, sécuriser les sessions et vérifier la validation des entrées.
- GitHub héberge le code source. GitHub Pages seul ne permet pas de lancer ce serveur Node.js, Socket.IO et MongoDB.
- Skull King est un jeu commercial. Cette adaptation est un projet pédagogique non officiel. Vérifier les droits de diffusion des images, du nom et des autres ressources d'origine, ainsi que l'accord des autres contributeurs, avant de rendre le dépôt public.

