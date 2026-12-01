/**
 * (Serveur JS) - index.js
 */
"use strict";

//------------------------
const dns = require('dns');
dns.setServers(['8.8.8.8', '8.8.4.4']); // <- Force Google DNS (fix MONGO_URI + srv timeout issue) pour certains FAI
//------------------------


// Chargement des modules 
const express = require('express');
const app = express();
app.use(express.urlencoded({ extended: true }));

require('dotenv').config();
const mongoose = require('mongoose');

const bcrypt = require('bcrypt'); // Fonction pour hasher le mdp
const saltRounds = 10; // la "difficulté" du hash https://stackoverflow.com/questions/46693430/what-are-salt-rounds-and-how-are-salts-stored-in-bcrypt

// Connexion à la base de données
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("Base de données partagée connectée !"))
  .catch(err => console.log(err));
  const User = require('./models/User');


  
const session = require('express-session');

const sessionapp = session({
    secret: 'pirate', // Une phrase aléatoire
    resave: false,
    saveUninitialized: true
});
app.use(sessionapp);

const server = app.listen(8080, function() {
    console.log("C'est parti ! En attente de connexion sur le port 8080...");
});


app.post('/inscription', async (req, res) => {
    try {
        const {pseudo, password} = req.body;

        // on hash le mdp avec bcrypt
        const hashedPassword = await bcrypt.hash(password, saltRounds);

        // 2. Création de l'utilisateur
        const nouvelUtilisateur = new User({
            pseudo: pseudo,
            password: hashedPassword 
        });

        // 3. Sauvegarde dans MongoDB Atlas
        await nouvelUtilisateur.save();
        
        req.session.userPseudo = nouvelUtilisateur.pseudo;
        res.redirect('/');

    } catch (err) {
        if (err.code === 11000) {
            res.send("Ce pseudo est déjà pris par un autre pirate !");
        } else {
            res.status(500).send("Erreur lors de l'inscription : " + err.message);
        }
    }
});

app.post('/login', async (req, res) => {
    try {
        const { pseudo, password } = req.body;

        // 1. Chercher l'utilisateur dans la base Atlas
        const user = await User.findOne({ pseudo: pseudo });

        if (!user) {
            return res.send(`<script>alert("Utilisateur introuvable, moussaillon !"); window.location.href='/Connexion.html';</script>`);
        }

        // on compare le mdp entré avec le hash de la bdd
        const isMatch = await bcrypt.compare(password, user.password);

        // 2. Vérifier le mot de passe
        if (isMatch) {
            req.session.userPseudo = user.pseudo;
            res.redirect('/');
        } else {
            res.send("Mot de passe incorrect !");
        }

    } catch (err) {
        res.send(`<script>alert("Erreur de connexion serveur."); window.location.href='/Connexion.html';</script>`);
    }
});

app.get('/profil', async (req, res) => {
    if (!req.session.userPseudo) return res.redirect('/Connexion.html');

    try {
        // On cherche les infos complètes du joueur dans la DB
        const user = await User.findOne({ pseudo: req.session.userPseudo });
        
        res.send(`
        <!DOCTYPE html>
        <html lang="fr">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Skull King - Mon Profil</title>
            <link rel="stylesheet" href="/skullKing.css">
        </head>
        <body>
            <main>
                <section id="ecran-lobby">
                    
                    <div class="profil-box auth-form">
                        
                        <a href="/" class="btn-retour">Retour</a>
                        
                        <section>
                            <h2>Profil</h2>
                            <p>vos statistiques :</p>
                            
                            <table>
                                <tr>
                                    <td>Votre Pseudo :</td>
                                    <td><strong>${user.pseudo}</strong></td>
                                </tr>
                                <tr>
                                    <td>Score Maximum :</td>
                                    <td><strong>${user.scoreMax || 0} pts</strong></td>
                                </tr>
                                <tr>
                                    <td>Parties Jouées :</td>
                                    <td><strong>${user.partiesJouees || 0}</strong></td>
                                </tr>
                                <tr>
                                    <td>Victoires :</td>
                                    <td><strong>${user.NBVictoires || 0}</strong></td>
                                </tr>
                                <tr>
                                    <td>Défaites :</td>
                                    <td><strong>${user.NBDefaites || 0}</strong></td>
                                </tr>
                            </table>
                        </section>
                        
                        <section>
                            <h2>Déconnexion</h2>
                            <p>
                                <a href="/logout">Se déconnecter</a>
                            </p>
                        </section>
                        
                    </div>
                </section>
            </main>
        </body>
        </html>
        `);
    } catch (err) {
        res.status(500).send("Erreur lors de la récupération du profil.");
    }
});

app.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/Connexion.html');
});



// Ecoute sur les websockets
const { Server } = require("socket.io");
const io = new Server(server);

io.engine.use(sessionapp);

// Configuration d'express pour utiliser le repertoire "public"
app.use(express.static('public'));

app.get('/', (req, res) => {
    res.sendFile(__dirname + '/public/skullKing.html');
});

const LobbyManager = require('./src/LobbyManager');
const Game = require('./src/Game'); // import Game from './src/Game.js'; [ES Mdule]
const HumanPlayer = require('./src/HumanPlayer');


const BotSimple = require('./src/Bots/BotSimple');
const BotMedium = require('./src/Bots/BotMedium');
const BotHard1 = require('./src/Bots/BotHard1');
const BotHard2 = require('./src/Bots/BotHard2');
const BotHard3 = require('./src/Bots/BotHard3');
const BotPIMC = require('./src/Bots/PIMC/BotPIMC');

const lobby = new LobbyManager(); // Instance UNIQUE de LobbyManager

//-------------- GESTION SOCKET.IO ------------------//


io.use((socket, next) => {
    const session = socket.request.session;
    if (session && session.userPseudo) {
        socket.pseudo = session.userPseudo; // Le socket sait enfin qui tu es !
    }
    next();
});

io.on('connection', (socket) => {
    console.log(`Connexion client : ${socket.id}`);
    if (socket.pseudo) {
        socket.emit("infos_joueur", { pseudo: socket.pseudo });
    } else {
        socket.emit("infos_joueur", { pseudo: null });
    }

    //Envoie la liste des parties 
    socket.emit("maj_liste_parties", lobby.getListeParties());

    // Envoie la config (source unique de verite)
    socket.emit("config", {
        NB_JOUEURS_MIN: LobbyManager.NB_JOUEURS_MIN,
        NB_JOUEURS_MAX: LobbyManager.NB_JOUEURS_MAX
    });


    //CREER PARTIE------------
    socket.on("creer_partie", (data) => {
        const nouvellePartie = lobby.creerPartie(data.pseudo, socket.id, data.nbJoueursTotal, data.piquant);
        socket.join(nouvellePartie.id);
        
        // createur
        socket.emit("rejoint_succes", { 
            id: nouvellePartie.id, 
            joueurs: nouvellePartie.joueurs,
            isHost: true 
        });
        // Mise a jour globale pour les autres
        io.emit("maj_liste_parties", lobby.getListeParties());
        console.log(`Partie ${nouvellePartie.id} cree par ${data.pseudo} (${nouvellePartie.nbJoueursTotal} places)`);

    });



    
    //LANCER SOLO
    socket.on("lancer_solo", (data) => {
        // Partie privee
        const nbJoueursTotal = data.nbBots + 1;

        const nouvellePartie = lobby.creerPartie(data.pseudo, socket.id, nbJoueursTotal, data.piquant);
        socket.join(nouvellePartie.id);

        //notifie le client
        socket.emit("rejoint_succes", { 
            id: nouvellePartie.id, 
            joueurs: nouvellePartie.joueurs,
            isHost: true 
        });

        // Lancement
        nouvellePartie.enCours = true;
        const jeu = new Game(io, nouvellePartie.id);
        jeu.PiquantMode = nouvellePartie.PiquantMode || false;
        
        // Ajout du joueur humain
        const socketJoueur = io.sockets.sockets.get(socket.id); 
        jeu.joueurs.push(new HumanPlayer(socket.id, data.pseudo, socketJoueur));

        // Remplissage
        ajouterBots(jeu, data.nbBots, data.botType);
        
        // Sauvegarde de l'instance
        nouvellePartie.gameInstance = jeu;

        // Demarrage
        jeu.demarrer();

        console.log(`Partie SOLO ${nouvellePartie.id} lancée pour ${data.pseudo} avec ${data.nbBots} bots ${data.botType}`);
    });





    //REJOINDRE PARTIE------------
    socket.on("rejoindre_partie", (data) => {
        const resultat = lobby.rejoindrePartie(data.idPartie, data.pseudo, socket.id);
        if (resultat.erreur) return socket.emit("erreur", resultat.erreur);

        const partie = resultat.succes;
        socket.join(partie.id);

        //Notification au nouveau membre
        socket.emit("rejoint_succes", { 
            id: partie.id, 
            joueurs: partie.joueurs,
            isHost: false
        });

        // IMPORTANT : Informer le nouvel arrivant de l'état du mode Piquant
        socket.emit("maj_piquant", partie.PiquantMode);

        // Notification aux autres membres de la partie
        io.to(partie.id).emit("maj_lobby", {
            joueurs: partie.joueurs
        });
        io.emit("maj_liste_parties", lobby.getListeParties());
        
        //console.log(`${data.pseudo} rejoint la partie ${data.idPartie}`);
        
    });

    //PIQUANT MODE ------------
    socket.on("piquant_mode", (data) => {
        const idPartie = trouverIdPartieParSocket(socket.id);
        if (!idPartie) return; // Sécurité

        const partie = lobby.getPartie(idPartie);
        if (partie && !partie.enCours) {
             // Sécurité : Vérifier que c'est bien le Host qui change le mode
             const joueur = partie.joueurs.find(j => j.id === socket.id);
             if (joueur && joueur.isHost) {
                 partie.PiquantMode = data;
                 // C'EST ICI QU'IL MANQUAIT LA COMMS :
                 // diffuse le nouvel état à tout le salon
                 io.to(idPartie).emit("maj_piquant", partie.PiquantMode);
                 console.log(`Partie ${idPartie} : Mode Piquant changé à ${partie.PiquantMode}`);
             }
        }
    });





    //LANCER PARTIE ------------
    socket.on("lancer_partie", (botType) => {
        /*let idPartie = null;

        //----------------------------------------
        // recherche
        for (let id in lobby.parties) {
            let partie = lobby.parties[id];

            for (let joueur of partie.joueurs) {
                if (joueur.id === socket.id && joueur.isHost === true) {
                    idPartie = id;
                    break; 
                }
            }
            if (idPartie) break;
        }
        if (!idPartie) return;*/
        //----------------------------------------

        const idPartie = trouverIdPartieParSocket(socket.id);
        if (!idPartie) return;

        // ----------------------  - > RECUPERE LA PARTIE  ----------------------
        const partie = lobby.getPartie(idPartie);

        //  : seul le host lance
        const joueurInfo = partie.joueurs.find(j => j.id === socket.id);
        if (!joueurInfo || !joueurInfo.isHost) return;


        //Instance du jeu
        // ----------------------  - > CREATION DE GAME(Coeur du jeu)  ----------------------
        partie.enCours = true;

        const jeu = new Game(io, idPartie);

        jeu.PiquantMode = partie.PiquantMode || false;
        
        // Ajout des joueurs dans l'instance
        partie.joueurs.forEach(j => {
            // recupere le socket du joueur
            const socketJoueur = io.sockets.sockets.get(j.id); 
            jeu.joueurs.push(new HumanPlayer(j.id, j.pseudo, socketJoueur));
        });

        
        const nbBots = partie.nbJoueursTotal - partie.joueurs.length;
        ajouterBots(jeu, nbBots, botType);

        // Stockage de l'instance dans la partie
        partie.gameInstance = jeu;

        io.emit("maj_liste_parties", lobby.getListeParties());

        // start
        jeu.demarrer();
        
        console.log(`La partie ${idPartie} vient detre lancée par ${socket.id}`);
    });

    //ACTION JEU ------------
    socket.on("envoyer_pari", (data) => {
        const jeu = trouverJeuParSocket(socket.id);
        if (jeu) {
            const joueur = jeu.joueurs.find(j => j.socket && j.socket.id === socket.id);
            if (joueur) jeu.enregistrerPari(joueur, data.pari); //
        }
    });

    socket.on("jouer_carte", (data) => {
        const jeu = trouverJeuParSocket(socket.id);
        if (jeu) {
            const joueur = jeu.joueurs.find(j => j.socket && j.socket.id === socket.id);
            if (joueur) jeu.jouerCarte(joueur, data); // data = carteRecue
        }
    });


    socket.on("quitter_partie", () => {
        gererQuitterJoueur(socket);
    });

    socket.on('disconnect', () => {
        console.log(`Deconnexion client : ${socket.id}`);
        gererQuitterJoueur(socket);
    });


    function gererQuitterJoueur(socketClient) {
        //depart du joueur du lobby
        const resultat = lobby.quitterPartie(socketClient.id);
        
        if (resultat) {

            socketClient.leave(resultat.idPartie);

            if (resultat.action === "supprimee") {
                // emit : 
                io.to(resultat.idPartie).emit("erreur", "Le createur a quitte la partie. Le salon a ete ferme");
                
                //force quitte  des autres joueurs du salon
                const room = io.sockets.adapter.rooms.get(resultat.idPartie);
                if (room) {
                    for (const clientId of room) {
                        const clientSocket = io.sockets.sockets.get(clientId);
                        if (clientSocket) clientSocket.leave(resultat.idPartie);
                    }
                }
                
                // Mise a jour
                io.emit("maj_liste_parties", lobby.getListeParties());
                console.log(`Partie ${resultat.idPartie} supprimee car le createur a quitte.`);
                
            } else if (resultat.action === "mise_a_jour") {
                // joueur normal : Update Lobby
                io.to(resultat.idPartie).emit("maj_lobby", {
                    joueurs: resultat.partie.joueurs
                });
                
                // mise a jour
                io.emit("maj_liste_parties", lobby.getListeParties());
                console.log(`Joueur retire de la partie ${resultat.idPartie}.`);
            } else if (resultat.action === "en_cours") {
                const partie = lobby.getPartie(resultat.idPartie);
                if (partie && partie.gameInstance) {
                    // Stoppe la boucle de jeu cote serveur
                    partie.gameInstance.etat = "FIN";
                }

                io.to(resultat.idPartie).emit("erreur", "Un joueur a quitte: la partie est terminee pour tout le monde !");

                const room = io.sockets.adapter.rooms.get(resultat.idPartie);
                if (room) {
                    for (const clientId of room) {
                        const clientSocket = io.sockets.sockets.get(clientId);
                        if (clientSocket) clientSocket.leave(resultat.idPartie);
                    }
                }

                lobby.fermerPartie(resultat.idPartie);
                io.emit("maj_liste_parties", lobby.getListeParties());
                console.log(`Partie ${resultat.idPartie} terminee: un joueur a quitte en cours de partie.`);
            }
        }
    }





    // ---------------------- HELPER ---------------------- //

    /**
     * Ajoute des bots a une instance de jeu
     * @param {Game} jeuInstance 
     * @param {number} nbBots 
     * @param {string} botType (Simple, Medium, Hard, VeryHard, PIMC)
     */
    function ajouterBots(jeuInstance, nbBots, botType) {
        for (let i = 0; i < nbBots; i++) {
            let bot = null;
            const nom = "Bot " + (i + 1);

            if (botType === "Medium") {
                bot = new BotMedium(nom);
            } else if (botType === "Hard") {
                const r = Math.floor(Math.random() * 2);
                if (r === 0) bot = new BotHard1(nom);
                else bot = new BotHard2(nom);
            } else if (botType === "VeryHard") {
               bot = new BotHard3(nom + " (Expert)");
            } else if (botType === "PIMC") {
                bot = new BotPIMC(nom);
            } else {
               bot = new BotSimple(nom);
            }
            jeuInstance.joueurs.push(bot);
        }
    }

    function trouverIdPartieParSocket(sId) {
        for (const id in lobby.parties) {
            if (lobby.parties[id].joueurs.some(j => j.id === sId)) return id;
        }
        return null;
    }

    function trouverJeuParSocket(sId) {
        const id = trouverIdPartieParSocket(sId);
        return id ? lobby.parties[id].gameInstance : null;
    }

});

