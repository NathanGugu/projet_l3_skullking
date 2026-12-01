const Deck = require('./Deck');
const GameRules = require('./GameRules');
const User = require('../models/User');
const Card = require('./Card');

class Game {
    constructor(io, idPartie) {
        this.io = io;
        this.idPartie = idPartie;

        this.joueurs = [];  // Format : { pseudo, socket, main: [], pari: -1, plisGagnes: 0, score: 0 }
        this.plateau = [];  // Format : { id, pseudo, carte } 

        this.PiquantMode = false;
        this.allieManche = null;
        this.butinManche = null;

        // ---------- ETAT DU JEU ---------- \\
        this.mancheActuelle = 1;
        this.manchesTotal = 10;

        this.indexJoueurCourant = 0; 
        this.etat = "ATTENTE"; // ATTENTE, PARI, JEU, FIN
    }


    // ------------------------------------------------ INIT ------------------------------------------------ \\

    /**
     *  Demarre la partie
     * 
     * @return {}
     */
    async demarrer() {
        console.log(`Demarrage de la partie ${this.idPartie}`);

        // Repart sur une base propre a chaque nouvelle partie
        Card.resetCompteur();

        //Emit "debut_jeu" a tous les player de la partie
        this.io.to(this.idPartie).emit("debut_jeu", {
            mancheActuelle: this.mancheActuelle,
            joueurs: this.joueurs.map(j => ({ id: j.id, pseudo: j.pseudo }))
        });

        /*
        // Distribution des cartes
        this.distribuer();

        // Lancement de la phase de pari (1er etape du jeu)
        this.lancerPhasePari();
        */

        this.lancerManche();
    }

    lancerManche() {
        this.deck = new Deck(this.PiquantMode);
        this.joueurs.forEach(j => {
             j.bonusManche = 0;
             j.plisGagnes = 0;
             j.pari = -1;
        });

        // Send info : BotPlayer : nouvelle_manche
        this.joueurs.forEach(j => {
            if (!j.socket && typeof j.recevoirInfo === 'function') {
                j.recevoirInfo("nouvelle_manche", { manche: this.mancheActuelle });
            }
        });

        this.distribuerCartes();
        this.lancerPhasePari();
    }

    /**
     *  Distribution des cartes aux joueurs 
     * 
     */
    distribuerCartes() {
        this.joueurs.forEach(joueur => {
            const main = this.deck.tirerCartes(this.mancheActuelle);
            
            // Affectation de la main au joueur
            joueur.main = main;
            joueur.pari = -1; // Reset pari
            joueur.plisGagnes = 0; // Reset plisGagnes

            console.log(`Main de ${joueur.pseudo} :`, main);

            if (joueur.socket) {
                joueur.socket.emit("ma_main", main);
            }
        });
    }


    // ------------------------------------------------ PARI ------------------------------------------------ \\

    lancerPhasePari() {
        this.etat = "PARI";
        console.log("--- Phase de PARI ---");

        //(ALERT) emit phase_pari a tous les joueurs
        this.io.to(this.idPartie).emit("phase_pari", { 
            manche: this.mancheActuelle 
        });

        this.joueurs.forEach(joueur => {
            // Si pas de socket -> c'est un Bot
            if (!joueur.socket) { 
                const pariBot = joueur.choisirPari();
                //console.log(`${joueur.pseudo} parie ${pariBot}`);
                this.enregistrerPari(joueur, pariBot);
            }
        });
    }
    enregistrerPari(joueur, valeur) {
        
        if (this.etat !== "PARI") return;
        
        let pariValide = parseInt(valeur);
        if (isNaN(pariValide) || pariValide < 0) pariValide = 0;
        if (pariValide > this.mancheActuelle) pariValide = this.mancheActuelle;

        joueur.pari = pariValide;
        console.log(`${joueur.pseudo} a parie ${pariValide}`);

        if (this.joueurs.every(j => j.pari !== -1)) {

            // Send info : HumanPlayer (via Socket)
            this.io.to(this.idPartie).emit("info_paris", {
                paris: this.joueurs.map(j => ({ id: j.id, pseudo: j.pseudo, pari: j.pari }))
            });

            // send info : BotPlayer : info_paris
            this.joueurs.forEach(j => {
                if (!j.socket && typeof j.recevoirInfo === 'function') {
                    j.recevoirInfo("info_paris", {
                        paris: this.joueurs.map(p => ({ id: p.id, pseudo: p.pseudo, pari: p.pari }))
                    });
                }
            });

            this.lancerNouveauPli();
        }
    }


    // ------------------------------------------------ JEU ------------------------------------------------ \\

    lancerNouveauPli() {
        this.etat = "JEU";
        this.plateau = [];
        
        // Nettoyage table client
        this.io.to(this.idPartie).emit("maj_table", []);

        // Notification au joueur qui doit jouer
        this.notifierJoueurCourant();
    }
    notifierJoueurCourant() {
        const joueur = this.joueurs[this.indexJoueurCourant];
        console.log(`[SERVEUR] Au tour de ${joueur.pseudo} (ID: ${joueur.id})`);
        
        this.io.to(this.idPartie).emit("au_tour_de", { 
            pseudo: joueur.pseudo,
            idJoueur: joueur.id 
        });

        // BOT PLAYER : joue automatiquement
        if (!joueur.socket) {
            setTimeout(() => {
                const carteChoisie = joueur.choisirCarte(this.plateau);
                if (carteChoisie) {
                    this.jouerCarte(joueur, carteChoisie);
                }
            }, 1200);
        }
    }



    // ------------------------------------------------- ACTION JOUEUR ------------------------------------------------ \\

    jouerCarte(joueur, carteRecue) {
        if (this.etat !== "JEU" || this.joueurs[this.indexJoueurCourant] !== joueur) return;


        // Verif que le joueur a bien la carte
        const index = joueur.main.findIndex(c => c.id === carteRecue.id);
        if (index === -1) return; // Le joueur n'a pas cette carte

        // 
        const vraieCarte = joueur.main[index];

        // --------------------------------
        if (!this.coupEstValide(joueur, vraieCarte)) {
            if (joueur.socket) joueur.socket.emit("erreur", "faut jouer la couleur demandee !");
            return;
        }
        // --------------------------------


        //exeption pour la tigresse
        if (vraieCarte.type === 'TIGRESSE') {
            //seulement PIRATE ou FUITE
            if (carteRecue.type === 'PIRATE' || carteRecue.type === 'FUITE') {
                //c'est valide : on applique la transformation sur la vraie carte
                vraieCarte.type = carteRecue.type; 
            } else {
                //le joueur envoie SKULLKING avec une tigresse -> Triche/Bug
                console.log("transformation invalide pour la Tigresse");
                //par defaut en fuite ou on rejette
                vraieCarte.type = 'FUITE'; 
            }
        }

        console.log(`${joueur.pseudo} joue ${vraieCarte.type} (ID: ${vraieCarte.id})`);

        // deplace la carte de la main -> vers le plateau
        joueur.main.splice(index, 1);
        this.plateau.push({ id: joueur.id, pseudo: joueur.pseudo, carte: vraieCarte });

        // On ping Tout le monde de l'info
        this.io.to(this.idPartie).emit("maj_table", this.plateau);

        // send info : BotPlayer : carte_jouee
        this.joueurs.forEach(j => {
            if (!j.socket && typeof j.recevoirInfo === 'function') {
                j.recevoirInfo("carte_jouee", { 
                    joueur: joueur.pseudo, 
                    carte: vraieCarte, 
                    plateau: this.plateau 
                });
            }
        });

        // Emit la nouvelle main au joueur
        if (joueur.socket) joueur.socket.emit("ma_main", joueur.main);

        // -> next -> 
        this.passerAuSuivant();
    }




    /**
     * Verif si le coup est valide 
     * 
     * 
     */
    coupEstValide(joueur, carteAJouer) {
        return GameRules.coupEstValide(joueur.main, carteAJouer, this.plateau);
    }


    // ------------------------------------------------------------------------------------------------- \\









    // ------------------------------------------------- LOGIQUE DE JEU ------------------------------------------------ \\







    passerAuSuivant() {
        if (this.plateau.length === this.joueurs.length) {
            this.resoudrePli();
        } else {
            this.indexJoueurCourant = (this.indexJoueurCourant + 1) % this.joueurs.length;
            this.notifierJoueurCourant();
        }
    }

    resoudrePli() {
        console.log("--- Le pli est termine, calcul du gagnant... ---");
        

        if(this.plateau.length === this.joueurs.length){

            // Resolution via GameRules
            const resultat = GameRules.resoudrePli(this.plateau);

            if(resultat.pliDetruit){
                // Kraken : le pli est detruit
                if(resultat.krakenJoueurId){
                    this.indexJoueurCourant = this.joueurs.findIndex(j => j.id === resultat.krakenJoueurId);
                }
                console.log("Pli detruit par le Kraken !");
            }
            else if(resultat.gagnantId){
                const gagnant = this.joueurs.find(j => j.id === resultat.gagnantId);
                console.log("Le joueur qui a gagne le pli est : ", gagnant.pseudo);

                gagnant.bonusManche += resultat.bonusPli;
                if(resultat.bonusPli > 0){
                    console.log(`Bonus de ${resultat.bonusPli} points pour ${gagnant.pseudo}`);
                }

                if(gagnant) gagnant.plisGagnes++;

                // Carte butin
                if(resultat.butinJoueurId){
                    this.butinManche = resultat.butinJoueurId;
                    this.allieManche = resultat.allieId;
                }

                this.io.to(this.idPartie).emit("pli_gagne", { 
                    joueur: gagnant.pseudo,
                    idJoueur: resultat.gagnantId 
                });
                this.indexJoueurCourant = this.joueurs.findIndex(j => j.id === resultat.gagnantId);
            }

            // send info : BotPlayer : pli_termine
            this.joueurs.forEach(j => {
                if (!j.socket && typeof j.recevoirInfo === 'function') {
                    j.recevoirInfo("pli_termine", { 
                        gagnant: resultat.gagnantId, 
                        plateau: this.plateau 
                    });
                }
            });
        }

        const resteDesCartes = this.joueurs[0].main.length > 0;

        if (resteDesCartes) {
            setTimeout(() => {
                this.lancerNouveauPli();
            }, 2000);

        }else {
            setTimeout(() => {
                this.terminerManche();
            }, 2000);
        }
    }



    terminerManche() {
        let parieAllie = false;
        let parieButin = false;
        console.log(`--- Fin de la Manche ${this.mancheActuelle} ---`);
        
        // ----------------- Calcul des scores ----------------- \\
        this.calculerScoresManche();

        this.joueurs.forEach(joueur => {

             
             if(this.allieManche && joueur.id === this.allieManche && Math.abs(joueur.pari - joueur.plisGagnes) === 0){
                 parieAllie = true;
             }
             if(this.butinManche && joueur.id === this.butinManche && Math.abs(joueur.pari - joueur.plisGagnes) === 0){
                 parieButin = true;
             }
        });

        // Ajout score bonus butin (Alliance)
        if(parieAllie && parieButin){
            const Allie = this.joueurs.find(j => j.id === this.allieManche);
            const Butin = this.joueurs.find(j => j.id === this.butinManche);
            if(Allie) Allie.score += 20;
            if(Butin) Butin.score += 20;
            if(Allie && Butin) console.log(`Bonus de 20 points pour l'alliance entre ${Allie.pseudo} et ${Butin.pseudo}`);
        }
        this.allieManche = null;
        this.butinManche = null;

        // Emit fin_manche pour afficher les scores

        this.io.to(this.idPartie).emit("fin_manche", {
            scores: this.joueurs.map(j => ({ id: j.id, pseudo: j.pseudo, score: j.score })),
            manche: this.mancheActuelle
        });


        if (this.mancheActuelle < this.manchesTotal) {
            this.mancheActuelle++;
            setTimeout(() => {
                this.lancerManche();
            }, 1); 
        } else {
            this.terminerPartie();
        }
    }

    calculerScoresManche() {
        const resultats = GameRules.calculerScoresManche(this.joueurs, this.mancheActuelle);
        resultats.forEach(({ id, points }) => {
            const joueur = this.joueurs.find(j => j.id === id);
            joueur.score += points;
            console.log(`Score ${joueur.pseudo} : ${joueur.score} (Pari: ${joueur.pari}, Plis: ${joueur.plisGagnes})`);
        });
    }

  

    terminerPartie() {
        console.log("--- FIN DE LA PARTIE ---");

        //trie les joueurs du plus grand score au plus petit
        const classementFinal = [...this.joueurs].sort((a, b) => b.score - a.score);
        
        //que les infos necessaires au navigateur
        const dataClassement = classementFinal.map(j => ({
            pseudo: j.pseudo,
            score: j.score
        }));

        this.enregistrerStats(dataClassement);
        this.io.to(this.idPartie).emit("fin_partie", dataClassement);
    }

        async enregistrerStats(classement) {
        if (!classement || classement.length === 0) return;

        // Le premier du classement a forcément le meilleur score
        const meilleurScore = classement[0].score; 
        for (let joueur of classement) {
            if (joueur.pseudo && !joueur.pseudo.startsWith("Bot")) {
                try {
                    // 1. On cherche le joueur dans la base Atlas
                    const userDB = await User.findOne({ pseudo: joueur.pseudo });
                    
                    if (userDB) {
                        // 2. On ajoute +1 au nombre de parties jouées
                        userDB.partiesJouees += 1;

                        if (joueur.score === meilleurScore) {
                            userDB.NBVictoires = (userDB.NBVictoires || 0) + 1;
                            console.log(`Victoire enregistrée pour ${joueur.pseudo}`);
                        } else {
                            userDB.NBDefaites = (userDB.NBDefaites || 0) + 1;
                            console.log(`Défaite enregistrée pour ${joueur.pseudo}`);
                        }
                        
                        // 3. On vérifie s'il a battu son record personnel
                        if (joueur.score > userDB.scoreMax) {
                            userDB.scoreMax = joueur.score;
                        }
                        
                        // 4. On sauvegarde les modifications dans la base
                        await userDB.save();
                    }
                } catch (err) {
                    console.error(`Erreur lors de la sauvegarde des stats de ${joueur.pseudo} :`, err);
                    }
                }
            }
        }
}

module.exports = Game;