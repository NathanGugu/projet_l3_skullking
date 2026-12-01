

//-------------- CONSTANTES --------------
let NB_JOUEURS_MIN = 2;
let NB_JOUEURS_MAX = 8;

//-------------- VARIABLES GLOBALES --------------
let socket = null;
let monPseudo = "";
let monIdPartie = null;
let isHost = false;
let isMyTurn = false;
let joueursEnJeu = [];
let timerEffacement = null;
let plateauActuel = [];
let PhasePari = false;
let prochainTourData = null; //memorise à qui c'est le tour
let carteEnCoursEnvoi = false;

const ecrans = {};


//-------------- INITIALISATION --------------
window.addEventListener("DOMContentLoaded", () => {

    // (DOM) Ecrans
    ecrans.acceuil = document.getElementById("ecran-acceuil");
    ecrans.lobby = document.getElementById("ecran-lobby");
    ecrans.attente = document.getElementById("ecran-attente");
    ecrans.jeu = document.getElementById("ecran-jeu");

    /*
    function verifierConnexion() {
        // On demande au serveur si on a une session
        // (Ou on attend le message 'infos_joueur' du socket)
        socket.emit("etat_connexion");
    }
    */

    // popstate
    window.addEventListener("popstate", (event) => {
        if (event.state && event.state.ecran) {
            const ecranCible = event.state.ecran;


            if (ecrans.jeu && !ecrans.jeu.classList.contains("masque") && ecranCible !== "jeu") {
                history.pushState({ ecran: "jeu" }, "", "#jeu");
                alert("Utilisez le bouton Quitter pour quitter la partie.");
                return;
            }


            if (ecrans.attente && !ecrans.attente.classList.contains("masque") && ecranCible !== "attente") {
                socket.emit("quitter_partie");
                monIdPartie = null;
                isHost = false;
            }

            changerEcran(ecranCible, true);
        } else {
            changerEcran("acceuil", true);
        }
    });

    // Connexion Socket.io 
    socket = io();

    // (DOM) Listener 
    const btnCreer = document.getElementById("btnCreer");
    if (btnCreer) btnCreer.addEventListener("click", creerPartie);

    const btnSolo = document.getElementById("btnSolo");
    if (btnSolo) btnSolo.addEventListener("click", afficherOptionSolo);

    const btnLancerSolo = document.getElementById("btnLancerSolo");
    if (btnLancerSolo) btnLancerSolo.addEventListener("click", lancerSolo);

    const btnRetourLobby = document.getElementById("btnRetourLobby");
    if (btnRetourLobby) btnRetourLobby.addEventListener("click", retourLobby);

    const checkBox = document.getElementById("PiquantMode");
    if (checkBox) {
        checkBox.addEventListener("change", () => {
             socket.emit("piquant_mode", checkBox.checked);
        });
    } 

    const btnRejoindreCode = document.getElementById("btnRejoindreCode");
    if (btnRejoindreCode) btnRejoindreCode.addEventListener("click", rejoindreParCode);

    const btnLancer = document.getElementById("btnLancerPartie");
    if (btnLancer) {
        btnLancer.addEventListener("click", () => {
            const selectBot = document.getElementById("selectBotMulti");
            socket.emit("lancer_partie", selectBot.value);
        });
    }

    const btnQuitter = document.getElementById("btnQuitter");
    if (btnQuitter) btnQuitter.addEventListener("click", () => location.reload());

    const btnValiderPari = document.getElementById("btnValiderPari");
    if (btnValiderPari) btnValiderPari.addEventListener("click", validerPari);

    const btnRetourTaverne = document.getElementById("btnRetourTaverne");
    if (btnRetourTaverne) btnRetourTaverne.addEventListener("click", () => location.reload());

    // Initialisation des Ecouteurs Socket
    gererMessagesSocket();

    socket.emit("etat_connexion");
});

function AffichageAcceuil() {
    changerEcran("acceuil");
    const btnJouer = document.getElementById("btnEntrerLobby");
    if (btnJouer) {
        btnJouer.addEventListener("click", () => {
            changerEcran("lobby");
        });
    }
}

function AffichageLobby() {
    changerEcran("lobby");
}


/** 
    * Function qui Gere les messages Socket.io entrants
    * 
    * @returns {void}
    */
function gererMessagesSocket() {

    // Reception de la config serveur ; -> UNIQUE CONFIG
    socket.on("config", (data) => {
        NB_JOUEURS_MIN = data.NB_JOUEURS_MIN;
        NB_JOUEURS_MAX = data.NB_JOUEURS_MAX;
        const select = document.getElementById("nbJoueursInput");
        if (select) {
            select.innerHTML = '';
            for (let i = NB_JOUEURS_MIN; i <= NB_JOUEURS_MAX; i++) {
                const option = document.createElement("option");
                option.value = i;
                option.textContent = `${i} Joueurs`;
                if (i === 4) option.selected = true;
                select.appendChild(option);
            }
        }
    });

    // -------------------------------- LOBBY -------------------------------- //

    socket.on("maj_liste_parties", (liste) => afficherListeParties(liste));
    socket.on("erreur", (msg) => {
        alert(`Erreur : ${msg}`);
        // If dans ecran d'attente on recoit une erreur : retourne au lobby
        if (!ecrans.attente.classList.contains("masque")) {
            changerEcran("lobby");
        }
    });

    // Ecoute : connexion reussie a une partie
    socket.on("rejoint_succes", (infos) => {
        monIdPartie = infos.id;
        isHost = infos.isHost;

        changerEcran("attente");

        document.getElementById("lbIdPartie").innerText = monIdPartie;
        afficherJoueursAttente(infos.joueurs);

        //(Chef seulement)
        const divOptions = document.getElementById("bot-options-multi");
        if (divOptions) divOptions.classList.toggle("masque", !isHost);
    });

    // Ecoute : mise a jour du lobby 
    socket.on("maj_lobby", (data) => afficherJoueursAttente(data.joueurs));

    socket.on("maj_piquant", (isPiquant) => {
        const checkBox = document.getElementById("PiquantMode");
        if (checkBox) checkBox.checked = isPiquant;
    });


//fin de parti
    socket.on("fin_partie", (classement) => {
        //on affiche
        const zoneFin = document.getElementById("zone-fin");
        if (zoneFin) zoneFin.classList.remove("masque");

        //texte des resultats
        const resultatsDiv = document.getElementById("resultats-fin");
        if (resultatsDiv) {
            let html = `<p style="color: white; font-size: 18px; margin-bottom: 10px;">Le vainqueur est <strong>${classement[0].pseudo}</strong> avec ${classement[0].score} pts !</p>`;
            
            //ajoute le reste des joueur
            for (let i = 1; i < classement.length; i++) {
                html += `<p style="color: #ccc;">${i + 1}ème : ${classement[i].pseudo} (${classement[i].score} pts)</p>`;
            }
            resultatsDiv.innerHTML = html;
        }
    });




    // -------------------------------- JEU -------------------------------- //

    // Ecoute : debut du jeu
    socket.on("debut_jeu", (etatInit) => {
        console.log("Le jeu commence !", etatInit);

        //liste des joueurs pour l'affichage de la table
        joueursEnJeu = etatInit.joueurs;

        changerEcran("jeu");

        const logs = document.getElementById("logs");
        if (logs) { // <div id="logs">
            logs.innerText = "La partie commence";
        }
    });

    socket.on("ma_main", (cartes) => {
        console.log("Cartes recues :", cartes);
        carteEnCoursEnvoi = false;
        afficherMaMain(cartes);
    });

    socket.on("maj_table", (pli) => {
        //sauvegarde de l'état de la table localement
        plateauActuel = pli;
        //pli c'est un tab de nom associé a une carte
        if (pli.length === 0) {
            if (timerEffacement) {
                return; 
            }
            afficherTable(pli);
        } else {
            //cas ou un joueursjoue une carte pendant le temp d'attente
            if (timerEffacement) {
                clearTimeout(timerEffacement);
                timerEffacement = null;
            }
            afficherTable(pli);
        }
    });

    socket.on("phase_pari", (data) => {
        //bloque le clic sur les cartes
        PhasePari = true;

        if (timerEffacement) {
            clearTimeout(timerEffacement);
            timerEffacement = null;
            
            setTimeout(() => {
                const zoneTable = document.getElementById("zone-table");
                if (zoneTable) zoneTable.innerHTML = "";
                
                //affiche les paris une fois la table vide
                afficherZonePari(data.manche);
                
            }, 2500);
            
        } else {
            afficherZonePari(data.manche);
        }
    });

    socket.on("au_tour_de", (data) => {
        if (data.idJoueur !== socket.id) {
            carteEnCoursEnvoi = false;
        }

        if (timerEffacement) {
            //si les cartes sont encore sur la table,on met en attente
            prochainTourData = data;
        } else {
            //on traite le tour normalement
            //temps d'attente pour attendre l'animation de la carte
            setTimeout(() => {
                traiterTour(data);
            }, 100);
        }
    });

    socket.on("info_paris", (data) => {
        //debloque le clique
        PhasePari = false;

        console.log("Les paris sont faits :", data.paris);

        //ajoute les paris au tableau
        mettreAJourTableauScores(data.paris);

        const logs = document.getElementById("logs");
        if (logs) {
            let msg = "Paris : ";
            data.paris.forEach(p => msg += `${p.pseudo}=${p.pari} `);
            logs.innerText = msg;
        }
    });

    socket.on("pli_gagne", (data) => {
        console.log("Pli gagné par :", data.joueur);
        
        afficherBanniereGagnant(`${data.joueur} remporte le pli !`);

        if (timerEffacement) clearTimeout(timerEffacement);

        //coupe notre tour pendant l'affichage des cartes
        isMyTurn = false; 

        timerEffacement = setTimeout(() => {
            const zoneTable = document.getElementById("zone-table");
            if (zoneTable) zoneTable.innerHTML = "";
            
            //retire la bannière gagnant
            let banniereGagnant = document.getElementById("banniere-gagnant");
            if (banniereGagnant) banniereGagnant.remove();

            timerEffacement = null; //table libre

            //libère l' attente
            if (prochainTourData) {
                traiterTour(prochainTourData);
                prochainTourData = null;
            }
        }, 1800);
    });

    socket.on("fin_manche", (data) => {
        console.log("Fin de la manche", data.manche);
        console.log("Scores :", data.scores);

        // data.scores = [{ pseudo: "Joueur1", score: 20 }, ...]
        mettreAJourTableauScores(null, data.scores);

        // Petit message non bloquant
        const logs = document.getElementById("logs");
        if (logs) logs.innerText = `Fin de la manche ${data.manche} !`;
    });


    socket.on("infos_joueur", (data) => {
        monPseudo = data.pseudo;
        
        if (monPseudo) {
            // SI CONNECTÉ : On va au Lobby direct
            console.log("Connecté en tant que :", monPseudo);
            AffichageLobby(); 
            
            const inputPseudo = document.getElementById("txtPseudo");
            if (inputPseudo) {
                inputPseudo.value = monPseudo;
                inputPseudo.disabled = true; // On bloque le champ puisqu'il vient de la DB
            }
        } else {
            // SI PAS CONNECTÉ : On montre l'accueil
            AffichageAcceuil();
        }
    });


}


//---------------- FONCTIONS  ----------------//

function afficherOptionSolo() {
    document.getElementById("btnCreer").classList.add("masque");
    document.getElementById("btnSolo").classList.add("masque");
    document.getElementById("bot-options-solo").classList.remove("masque");
    document.getElementById("btnLancerSolo").classList.remove("masque");
    document.getElementById("btnRetourLobby").classList.remove("masque");
}

function retourLobby() {
    document.getElementById("btnCreer").classList.remove("masque");
    document.getElementById("btnSolo").classList.remove("masque");
    document.getElementById("bot-options-solo").classList.add("masque");
    document.getElementById("btnLancerSolo").classList.add("masque");
    document.getElementById("btnRetourLobby").classList.add("masque");
}

/** 
    * lance une partie solo
    * 
    * @returns {void}
    */
function lancerSolo() {
    const pseudoInput = document.getElementById("txtPseudo");
    monPseudo = pseudoInput ? pseudoInput.value.trim() : "Joueur";

    if (!monPseudo) return alert("Pseudo requis !");

    const piquantMode = document.getElementById("PiquantMode"); 
    const isPiquant = piquantMode ? piquantMode.checked : false;

    
    const nbJoueursInput = document.getElementById("nbJoueursInput");
    const nbTotal = nbJoueursInput.value;

    const botInput = document.getElementById("selectBotSolo");
    const niveau = botInput.value;

    socket.emit("lancer_solo", {
        pseudo: monPseudo,
        piquant: isPiquant,
        nbBots: nbTotal - 1,
        botType: niveau
    });
}

/** 
    * Function qui envoie une requete de creation de partie au serveur
    *  
    * @returns {void}
    */
function creerPartie() {
    const pseudoInput = document.getElementById("txtPseudo");
    const nbJoueursInput = document.getElementById("nbJoueursInput");

    const piquantMode = document.getElementById("PiquantMode"); 
    const isPiquant = piquantMode ? piquantMode.checked : false;

    monPseudo = pseudoInput ? pseudoInput.value.trim() : "Joueur";
    const nbTotal = nbJoueursInput.value;

    if (!monPseudo) return alert("Pseudo requis !");

    socket.emit("creer_partie", {
        pseudo: monPseudo,
        nbJoueursTotal: nbTotal,
        piquant: isPiquant
    });
}

/** 
    * Function qui envoie une requete pour rejoindre une partie par code (a coder)
    * 
    * @returns {void}
    */
function rejoindreParCode() {
    const inputCode = document.getElementById("joinCode");
    if (!inputCode) return;

    const codeBrut = (inputCode.value || "").trim();
    if (!codeBrut) {
        alert("Entrez le code de la partie");
        return;
    }

    if (!/^\d{6}$/.test(codeBrut)) {
        alert("Code invalide (6 chiffres attendus)");
        return;
    }

    envoyerRequeteRejoindre(codeBrut);
}

/** 
    * Function qui envoie une requete de rejoindre une partie au serveur
    * 
    * @param {string} idPartie : L'ID de la partie a rejoindre
    * @returns {void}
    */
function envoyerRequeteRejoindre(idPartie) {
    const pseudoInput = document.getElementById("txtPseudo");
    monPseudo = pseudoInput ? pseudoInput.value.trim() : "Joueur";

    if (!monPseudo) return alert("Pseudo requis !");

    socket.emit("rejoindre_partie", {
        pseudo: monPseudo,
        idPartie: idPartie
    });
}

//---------------- FONCTIONS AFFICHAGE ----------------//

/** 
    * Function qui affiche la liste des parties en attente
    * 
    * @param {Array} liste : liste des parties
    * @returns {void}
    */
function afficherListeParties(liste) {
    const elListe = document.getElementById("liste-salons");
    if (!elListe) return;

    elListe.innerHTML = "";

    if (liste.length === 0) {
        elListe.innerHTML = "<p>Aucune partie en attente.</p>";
        return;
    }

    liste.forEach((p) => {
        const div = document.createElement("div");
        div.className = "salon-item";

        // lst de parties
        const badgeP = p.isPiquant ? "<b class='badge-piquant'>[PIQUANT]</b> " : ""; 
        div.innerHTML = `
            <span>${badgeP}Partie <strong>${p.id}</strong> de ${p.createur} 
            (${p.nbJoueurs}/${p.nbJoueursTotal})</span>
        `;

        const btn = document.createElement("button");
        btn.innerText = "Rejoindre";

        btn.addEventListener("click", () => envoyerRequeteRejoindre(p.id));

        div.appendChild(btn);
        elListe.appendChild(div);
    });
}

/** 
    * Function qui affiche la liste des joueurs en attente dans le lobby
    * 
    * @param {Array} joueurs : liste des joueurs
    * @returns {void}
    */
function afficherJoueursAttente(joueurs) {
    const div = document.getElementById("liste-joueurs-attente");
    if (!div) return;

    div.innerHTML = "<h3>Equipage actuel :</h3>";
    const ul = document.createElement("ul");

    joueurs.forEach((j) => {
        const li = document.createElement("li");
        li.innerText = `${j.pseudo} ${j.isHost ? "(Chef)" : ""}`;
        ul.appendChild(li);
    });

    div.appendChild(ul);
}

/** 
    * Function qui change d'ecran visible
    * 
    * @param {string} nomEcran : Le nom de l'ecran a afficher
    * @param {boolean} HistoriqueNav : true si on vient du popstate
    * @returns {void}
    */
function changerEcran(nomEcran, HistoriqueNav) {
    // Masque all ecrans
    Object.values(ecrans).forEach(ecran => ecran.classList.add("masque"));

    if (ecrans[nomEcran]) {
        ecrans[nomEcran].classList.remove("masque");
    }

    if (!HistoriqueNav) {
        history.pushState({ ecran: nomEcran }, "", "#" + nomEcran);
    }
}





function afficherMaMain(cartes) {
    const zoneMain = document.getElementById("ma-main-container");
    if (!zoneMain) return;

    zoneMain.innerHTML = ""; //on vide avant d'afficher

    const divCartes = document.createElement("div");

    cartes.forEach((carte, index) => {
        const cardEl = document.createElement("div");
        cardEl.className = "carte";

        let nomFichier = "";

        if (carte.type === 'NOMBRE') {
            //"jaune-4.png"
            nomFichier = `${carte.color.toLowerCase()}-${carte.value}.png`;
        } else if (carte.type === 'PIRATE') {

            //"pirate-158" -> 158
            const partiesId = carte.id.split('-');
            const numeroUnique = parseInt(partiesId[partiesId.length - 1]);

            //obtenir un chiffre entre 1 et 5
            const numeroImage = (numeroUnique % 5) + 1;

            //"pirate-1.png", "pirate-2.png"
            nomFichier = `pirate-${numeroImage}.png`;

        } else {
            nomFichier = `${carte.type.toLowerCase()}.png`;
        }

        cardEl.style.backgroundImage = `url('/img/cartes/${nomFichier}')`;

        cardEl.addEventListener("click", () => {
            //annule le clic sur les cartes
            if (PhasePari) return;
            if (timerEffacement) return;
            if (carteEnCoursEnvoi) return;

            if (!isMyTurn) return;

            //validation local pour gerer les animations
            const typesSpeciaux = ['FUITE', 'PIRATE', 'SKULLKING', 'SIRENE', 'TIGRESSE', 'KRAKEN', 'BALEINE', 'BUTIN'];
            let couleurDemandee = null;
            
            //couleur de reference
            for (let p of plateauActuel) {
                if (p.carte.color) {
                    couleurDemandee = p.carte.color;
                    break;
                }
            }


            if (couleurDemandee && carte.color !== couleurDemandee && !typesSpeciaux.includes(carte.type)) {
                const possedeCouleur = cartes.some(c => c.color === couleurDemandee);
                if (possedeCouleur) {
                    alert(`interdit! jouez une catre de couleur ${couleurDemandee}.`);
                    return;//pas d'animation, pas d'envoi au serveur
                }
            }

            //copie de la carte pour l'envoyer au serveur
            let carteAEnvoyer = { ...carte };

            if (carte.type === 'TIGRESSE') {
                //choix du joueur
                const choix = confirm("Voulez-vous jouer la Tigresse en tant que PIRATE ?\n\n[OK] = PIRATE\n[Annuler] = FUITE");

                //change le type de la carte qui part au serveur
                carteAEnvoyer.type = choix ? 'PIRATE' : 'FUITE';
            }

            console.log("clique sur :", carteAEnvoyer.id, "Type envoyé:", carteAEnvoyer.type);

            // Verrou local pour eviter les doubles clics et doubles envois
            carteEnCoursEnvoi = true;
            isMyTurn = false;

            animerCarteVersLeCentre(cardEl);

            //envoie la carte au serveur
            setTimeout(() => {
                socket.emit("jouer_carte", carteAEnvoyer);
            }, 700);
        });

        divCartes.appendChild(cardEl);
    });

    zoneMain.appendChild(divCartes);
}


//fonction d'affiche des cartes
function afficherTable(pli) {
    const zoneTable = document.getElementById("zone-table");
    zoneTable.innerHTML = "";

    const rayon = 150;

    //4 par défaut pour éviter les bug
    const nbTotalJoueurs = joueursEnJeu.length > 0 ? joueursEnJeu.length : 4;

    //cherche ou je suis pour connaitre ma place
    let monIndex = joueursEnJeu.findIndex(j => j.id === socket.id);
    if (monIndex === -1 && joueursEnJeu.length > 0) monIndex = 0;

    pli.forEach((action, index) => {
        const div = document.createElement("div");
        div.className = "carte-posee";

        //si c'est la carte qui vient d'être jouée par un adversaire
        const estDerniereCarte = (index === pli.length - 1);
        const estAdversaire = (action.id !== socket.id);

        if (estDerniereCarte && estAdversaire) {
            div.classList.add("nouvelle-carte-adversaire");
        }

        // --- gestion img ---
        let nomFichier = "";
        const carte = action.carte;
        if (carte.type === 'NOMBRE') {
            nomFichier = `${carte.color.toLowerCase()}-${carte.value}.png`;
        } else if (carte.type === 'PIRATE') {
            const partiesId = carte.id.split('-');
            const numeroUnique = parseInt(partiesId[partiesId.length - 1]);
            const numeroImage = (numeroUnique % 5) + 1;
            nomFichier = `pirate-${numeroImage}.png`;
        } else {
            nomFichier = `${carte.type.toLowerCase()}.png`;
        }

        // --- calcule position relative ---
        
        //index du joueur qui a joué la carte
        let indexAbsoluJoueur = joueursEnJeu.findIndex(j => j.id === action.id);
        if (indexAbsoluJoueur === -1) indexAbsoluJoueur = 0;

        //calcule l'écart par rapport à moi
        const relativeIndex = (indexAbsoluJoueur - monIndex + nbTotalJoueurs) % nbTotalJoueurs;

        //calcul de l'angle
        const angle = (Math.PI / 2) + (relativeIndex * (2 * Math.PI) / nbTotalJoueurs);

        const x = Math.cos(angle) * rayon;
        const y = Math.sin(angle) * rayon;
        
        //rotation de la carte (pour qu'elle pointe vers le centre)
        const rotation = (angle * 180 / Math.PI) + 90; //+90 pour l'aligner

        div.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) rotate(${rotation}deg)`;

        // --- affichage ---
        div.innerHTML = `
            <div class="pseudo" style="
                color: white; 
                font-weight: bold; 
                margin-bottom: 5px; 
                text-shadow: 1px 1px 2px black;
                transform: rotate(${-rotation}deg); 
                position: relative; 
                z-index: 10;
            ">${action.pseudo}</div>
            
            <div class="carte" style="
                background-image: url('/img/cartes/${nomFichier}'); 
                width: 90px; 
                height: 145px; 
                cursor: default;
            "></div>
        `;
        zoneTable.appendChild(div);
    });
}

function afficherZonePari(manche) {
    const zone = document.getElementById("zone-pari");
    const conteneur = document.getElementById("boutons-pari-container");
    const btnValider = document.getElementById("btnValiderPari");
    const input = document.getElementById("valeurPari");
    if (!zone || !input) return;

    //reinitialisation
    conteneur.innerHTML = "";
    input.value = "-1"; 
    btnValider.disabled = true;

    //creation des jetons de 0 à 'manche'
    for (let i = 0; i <= manche; i++) {
        const btn = document.createElement("button");
        btn.className = "btn-jeton-pari";
        btn.innerText = i;
        
        //quand on clique sur une pièce
        btn.addEventListener("click", () => {
            document.querySelectorAll(".btn-jeton-pari").forEach(b => b.classList.remove("selectionne"));
            btn.classList.add("selectionne");
            
            input.value = i;
            
            btnValider.disabled = false;
        });
        
        conteneur.appendChild(btn);
    }

    zone.classList.remove("masque");

    const logs = document.getElementById("logs");
    if (logs) logs.innerText = `Phase de pari (Manche ${manche})`;
}

function validerPari() {
    const input = document.getElementById("valeurPari");
    if (!input) return;

    const val = parseInt(input.value);
    if (isNaN(val) || val < 0) return alert("selectionné un jeton");

    socket.emit("envoyer_pari", { pari: val });

    //masque
    const zone = document.getElementById("zone-pari");
    if (zone) zone.classList.add("masque");

    const logs = document.getElementById("logs");
    if (logs) logs.innerText = "Pari envoyé...";
}








/*
function afficherScores(scores, manche) {
    const logs = document.getElementById("logs");

    let msg = `--- FIN MANCHE ${manche} ---\n`;
    scores.sort((a, b) => b.score - a.score); //sort decroissant

    scores.forEach(s => {
        msg += `${s.pseudo} : ${s.score} pts\n`;
    });

    if (logs) logs.innerText = msg;
    alert(msg);
}*/


/**
 * met à jour le tableau des scores
 * peut recevoir soit des paris, soit des scores, soit les deux
 * @param {Array} paris [{nom: "Joueur", pari: 2}, ...]
 * @param {Array} scores [{pseudo: "Joueur", score: 100}, ...]
 */
let memoireScores = {}; //garde les infos en mémoire entre les updates

function mettreAJourTableauScores(paris = null, scores = null) {
    const div = document.getElementById("panneau-scores");
    if (div) div.classList.remove("masque");

    const tbody = document.getElementById("liste-scores-body");
    if (!tbody) return;

    //maj de la mémoire locale
    if (paris) paris.forEach(p => {
        const id = p.id;
        if (!memoireScores[id]) memoireScores[id] = { pseudo: p.pseudo, pari: "-", score: 0 };
        memoireScores[id].pari = p.pari;
        memoireScores[id].pseudo = p.pseudo;
    });

    if (scores) scores.forEach(s => {
        const id = s.id;
        if (!memoireScores[id]) memoireScores[id] = { pseudo: s.pseudo, pari: "-", score: 0 };
        memoireScores[id].score = s.score;
        memoireScores[id].pseudo = s.pseudo;
    });

    //reconstruction du tab HTML
    tbody.innerHTML = "";
    Object.keys(memoireScores).forEach(id => {
        const info = memoireScores[id];
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${info.pseudo}</td>
            <td><strong>${info.pari}</strong></td>
            <td>${info.score} pts</td>
        `;
        tbody.appendChild(tr);
    });
}

/**
 * crée un clone de la carte cliquée et l'anime
 * @param carteElementOriginel la div .carte de la main
 */
function animerCarteVersLeCentre(carteElementOriginel) {
    const rectDepart = carteElementOriginel.getBoundingClientRect();
    const zoneTable = document.getElementById("zone-table");
    const rectArrivee = zoneTable.getBoundingClientRect();

    const centreX = rectArrivee.left + (rectArrivee.width / 2);
    const centreY = rectArrivee.top + (rectArrivee.height / 2);

    const rayon = 150; 
    const angle = Math.PI / 2; 
    
    const offsetX = Math.cos(angle) * rayon; 
    const offsetY = Math.sin(angle) * rayon;
    const rotationFinale = (angle * 180 / Math.PI) + 90;

    const clone = carteElementOriginel.cloneNode(true);
    clone.classList.add("carte-animee");

    clone.style.left = `${rectDepart.left}px`;
    clone.style.top = `${rectDepart.top}px`;
    clone.style.width = `${rectDepart.width}px`;
    clone.style.height = `${rectDepart.height}px`;
    clone.style.margin = "0"; 

    clone.style.filter = "drop-shadow(10px 10px 10px rgba(0,0,0,0.6))";

    document.body.appendChild(clone);
    carteElementOriginel.style.opacity = "0";

    //lancement de l'animation
    requestAnimationFrame(() => {
        const largeurCible = 90;
        const hauteurCible = 145;

        //la place prise par le Pseudo
        const correctionPseudoY = -12; 

        const destinationX = centreX + offsetX - (largeurCible / 2);
        const destinationY = centreY + offsetY - (hauteurCible / 2) + correctionPseudoY;

        clone.style.left = `${destinationX}px`;
        clone.style.top = `${destinationY}px`;
        clone.style.width = `${largeurCible}px`;
        clone.style.height = `${hauteurCible}px`;
        clone.style.transform = `rotate(${rotationFinale}deg)`;
        
        clone.style.filter = "drop-shadow(2px 4px 6px rgba(0,0,0,0.4))";
    });

    //nettoyage au moment où le serveur affiche la vraie carte
    setTimeout(() => {
        if (clone.parentNode) {
            clone.parentNode.removeChild(clone);
        }
    }, 700);
}

function afficherBanniereTour() {
    let banniere = document.getElementById("banniere-tour");

    //creation banniere
    if (!banniere) {
        banniere = document.createElement("div");
        banniere.id = "banniere-tour";
        banniere.innerText = "À VOTRE TOUR !";
        document.getElementById("ecran-jeu").appendChild(banniere);
    }
    
    banniere.classList.remove("animation-tour");
    void banniere.offsetWidth; //force le navigateur à recalculer
    banniere.classList.add("animation-tour");
}

function afficherBanniereGagnant(texte) {
    let banniere = document.getElementById("banniere-gagnant");
    if (!banniere) {
        banniere = document.createElement("div");
        banniere.id = "banniere-gagnant";
        document.getElementById("ecran-jeu").appendChild(banniere);
    }
    banniere.innerText = texte;
    banniere.classList.remove("animation-gagnant");
    void banniere.offsetWidth; 
    banniere.classList.add("animation-gagnant");
}

function traiterTour(data) {
    console.log("Tour de :", data.idJoueur, "Moi :", socket.id);
    isMyTurn = (data.idJoueur === socket.id);
    
    const logs = document.getElementById("logs");

    if (isMyTurn) {
        afficherBanniereTour();
    }
}

