/**
 * GameRules.js
 * 
 *  -> les regles du jeu Skull King
 */

class GameRules {

    /* Types de cartes speciales */
    static TYPES_SPECIAUX = ['FUITE', 'PIRATE', 'SKULLKING', 'SIRENE', 'TIGRESSE', 'KRAKEN', 'BALEINE', 'BUTIN'];


    // ------------------------------------------------ PUISSANCE (HEURISTIQUE) ------------------------------------------------ \\

    /**
     * Calcule la puissance heuristique d'une carte 
     *
     * @param {Object} carte
     * @param {boolean} veutGagner  : true => Tigresse = PIRATE(700), false => FUITE(0)
     * @param {string|null} couleurDemandee : si fournie, les cartes hors-couleur valent moins
     * @returns {number}
     */
    static calculerPuissance(carte, veutGagner = true, couleurDemandee = null) {
        if (!carte) return -1;

        switch (carte.type) {
            case 'SKULLKING': return 900;
            case 'PIRATE':    return 700;
            case 'TIGRESSE':  return veutGagner ? 700 : 0;
            case 'SIRENE':    return 500;
            case 'KRAKEN':    return 400;
            case 'BALEINE':   return 350;
            case 'FUITE':     return 0;
            case 'BUTIN':     return 0;
        }

        // Cartes NOMBRE
        if (carte.color === 'NOIR') return 200 + carte.value;
        if (!couleurDemandee || carte.color === couleurDemandee) return 100 + carte.value;
        return carte.value; // Hors couleur
    }


    // ------------------------------------------------ COULEUR DEMANDEE ------------------------------------------------ \\

    /**
     *  Determine la couleur demandee par le plateau
     */
    static getCouleurDemandee(plateau) {
        if (!plateau || plateau.length === 0) return null;

        const premiereCarte = plateau[0].carte;
        if (premiereCarte.color) return premiereCarte.color;

        // Cas particulier : Si on commence par une Fuite, on cherche la prochaine couleur
        if (premiereCarte.type === 'FUITE') {
            const carteAvecCouleur = plateau.find(p => p.carte.type !== 'FUITE' && p.carte.color !== null);
            if (carteAvecCouleur) return carteAvecCouleur.carte.color;
        }

        return null;
    }


    // ------------------------------------------------ VALIDATION DE COUP ------------------------------------------------ \\

    /**
     * Retourne les cartes jouables depuis une main
     * 
     * @return {Array} cartesValides
     */
    static getCartesValides(main, plateau) {
        if (!plateau || plateau.length === 0) return [...main];

        const couleurDemandee = GameRules.getCouleurDemandee(plateau);
        if (!couleurDemandee) return [...main];

        // Verif si on possede la couleur
        const possedeCouleur = main.some(c => c.color === couleurDemandee);
        if (!possedeCouleur) return [...main];

        // Meme couleur OU une carte speciale
        return main.filter(c =>
            c.color === couleurDemandee ||
            GameRules.TYPES_SPECIAUX.includes(c.type)
        );
    }

    /**
     * Verif si le coup est valide 
     *  -> If Couleur demandee, doit la suivre
     */
    static coupEstValide(joueurMain, carteAJouer, plateau) {
        if (!plateau || plateau.length === 0) return true;

        const couleurDemandee = GameRules.getCouleurDemandee(plateau);
        if (!couleurDemandee) return true;

        if (carteAJouer.color !== couleurDemandee) {
            // Autorise si carte speciale
            const estSpeciale = GameRules.TYPES_SPECIAUX.includes(carteAJouer.type);
            if (estSpeciale) return true;

            const possedeCouleur = joueurMain.some(c => c.color === couleurDemandee);
            if (possedeCouleur) return false; // TRICHE : Il a la couleur mais ne la joue pas
        }

        return true;
    }


    // ------------------------------------------------- RESOLUTION DE PLI ------------------------------------------------ \\

    /**
     * Resout un pli complet et retourne le resultat
     * 
     * @param {Array} plateau : Toutes les cartes du pli [{id, pseudo, carte}, ...]
     * @returns {Object} { gagnantId, bonusPli, pliDetruit, krakenJoueurId, butinJoueurId, allieId }
     */
    static resoudrePli(plateau) {
        const VIDE = { gagnantId: null, bonusPli: 0, pliDetruit: true,
                       krakenJoueurId: null, butinJoueurId: null, allieId: null };
        if (!plateau || plateau.length === 0) return VIDE;

        let gagnantId = null;
        let bonusPli = 0;

        // --------- CARTE SPECIALES --------- \\
        const hasSirene = plateau.some(p => p.carte.type === "SIRENE");
        const hasPirate = plateau.some(p => p.carte.type === "PIRATE");
        const hasSkullking = plateau.some(p => p.carte.type === "SKULLKING");
        const has14Noir = plateau.some(p => p.carte.value === 14 && p.carte.color === "NOIR");
        const has14Classique = plateau.some(p => p.carte.value === 14 && (p.carte.color === "JAUNE" || p.carte.color === "ROUGE" || p.carte.color === "BLEU"));

        // --------- CARTE EXTENSIONS --------- \\
        const hasKraken = plateau.find(p => p.carte.type === 'KRAKEN');
        const hasBaleine = plateau.find(p => p.carte.type === 'BALEINE');
        const hasButin = plateau.filter(p => p.carte.type === 'BUTIN');

        //Ordre des verifications :     
        // Kraken/Baleine d'abord (priorite maximale)
        // Sirene avce un Skullking et peu importe les autres
        // SKULLKING sans Sirene
        // Pirate sans SKULLKING
        // SIRENE sans Pirate ni Skullking

        if (hasKraken && hasBaleine) {
            // Les deux : la deuxieme jouee remporte la bataille
            const indexKraken = plateau.findIndex(p => p.carte.type === 'KRAKEN');
            const indexBaleine = plateau.findIndex(p => p.carte.type === 'BALEINE');
            if (indexKraken > indexBaleine) {
                // si Kraken joue en deuxieme -> pli detruit
                return { ...VIDE, krakenJoueurId: plateau[indexKraken].id };
            } else {
                // Si Baleine joue en deuxieme -> cartes numerotees gagnent
                const cartesNumerotes = plateau.filter(p => p.carte.type === 'NOMBRE');
                if (cartesNumerotes.length > 0) {
                    let meilleurPli = cartesNumerotes[0];
                    for (let p of cartesNumerotes) {
                        if(p.carte.value > meilleurPli.carte.value) meilleurPli = p;
                    }
                    gagnantId = meilleurPli.id;
                } else {
                    gagnantId = plateau[indexBaleine].id;
                }
            }
        }
        else if (hasKraken && !hasBaleine) {
            // Kraken seul : le pli est detruit
            return { ...VIDE, krakenJoueurId: plateau.find(p => p.carte.type === 'KRAKEN').id };
        }
        else if (hasBaleine && !hasKraken) {
            // Baleine seule : cartes numerotees gagnent
            const cartesNumerotes = plateau.filter(p => p.carte.type === 'NOMBRE');
            if (cartesNumerotes.length > 0) {
                let meilleurPli = cartesNumerotes[0];
                for (let p of cartesNumerotes) {
                    if(p.carte.value > meilleurPli.carte.value) {
                        meilleurPli = p;
                    }
                }
                gagnantId = meilleurPli.id;
            } else {
                gagnantId = plateau.find(p => p.carte.type === 'BALEINE').id;
            }
        }
        // --------- CARTE SPECIALES (suite) --------- \\
        else if(hasSkullking && hasSirene){
            gagnantId = plateau.find(p => p.carte.type === "SIRENE").id;
            bonusPli += 40;
        }
        else if(hasSkullking){
            gagnantId = plateau.find(p => p.carte.type === "SKULLKING").id;
            if(hasPirate){
                const compteurPirate = plateau.filter(p => p.carte.type === "PIRATE").length;
                bonusPli += 30 * compteurPirate;
            }
        }
        else if(hasPirate){
            gagnantId = plateau.find(p => p.carte.type === "PIRATE").id;
            if(hasSirene){
                const compteurSirene = plateau.filter(p => p.carte.type === "SIRENE").length;
                bonusPli += 20 * compteurSirene;
            }
        }
        else if(hasSirene){
            gagnantId = plateau.find(p => p.carte.type === "SIRENE").id;
        }
        // --------- NOMBRE & FUITES --------- \\
        else {
            // Couleur de reference
            let carteReference = null;
            for(let p of plateau) {
                if (p.carte.type !== 'FUITE') {
                    carteReference = p.carte;
                    break;
                }
            }

            // REGLE : Si que des fuites, le premier joueur gagne par defaut
            if (!carteReference) {
                gagnantId = plateau[0].id;
            } else {
                const couleurDemandee = carteReference.color;
                let meilleurPli = null;

                for (let p of plateau) {
                    const c = p.carte;
                    
                    if (c.type === 'FUITE') continue; 

                    if (!meilleurPli) {
                        meilleurPli = p;
                        continue;
                    }

                    const meilleurCarte = meilleurPli.carte;
                    
                    // NOIR > Other
                    if (c.color === 'NOIR') {
                        if (meilleurCarte.color !== 'NOIR') {
                            meilleurPli = p; // Noir > non-noir
                        } else {
                            if (c.value > meilleurCarte.value) meilleurPli = p; // Noir vs Noir
                        }
                    }
                    
                    //  Other
                    else if (meilleurCarte.color !== 'NOIR' && c.color === couleurDemandee) {
                         if (meilleurCarte.color !== couleurDemandee) {
                             meilleurPli = p; 
                         } else {
                             if (c.value > meilleurCarte.value) meilleurPli = p; // Memes couleurs
                         }
                    }
                }
                gagnantId = meilleurPli.id;
            }
        }

        // ---------------------------------- \\
        // Bonus 14
        if(gagnantId){
            if(has14Noir){
                bonusPli += 20;
            }
            if(has14Classique){
                const compteur14Classique = plateau.filter(p => p.carte.value === 14 && (p.carte.color === "JAUNE" || p.carte.color === "ROUGE" || p.carte.color === "BLEU")).length;
                bonusPli += 10 * compteur14Classique;
            }
        }

        // Carte butin
        let butinJoueurId = null;
        let allieId = null;
        if(gagnantId && hasButin.length > 0){
            butinJoueurId = hasButin[0].id;
            allieId = gagnantId;
        }

        return { gagnantId, bonusPli, pliDetruit: false,
                 krakenJoueurId: null, butinJoueurId, allieId };
    }


    // ------------------------------------------------- CALCUL DES SCORES ------------------------------------------------ \\

    /**
     * Calcule les points de fin de manche pour chaque joueur
     */
    static calculerScoresManche(joueurs, mancheActuelle) {
        return joueurs.map(joueur => {
            const diff = Math.abs(joueur.pari - joueur.plisGagnes);
            let points = 0;

            if (diff === 0) { // Pari reussi
                if (joueur.pari === 0) {
                    points = mancheActuelle * 10;
                } else {
                    points = joueur.pari * 20;
                }
                
                // Add bonus (uniquement si pari reussi)
                points += (joueur.bonusManche || 0);
            } else { // Pari rate
                if (joueur.pari === 0) {
                    points = -(mancheActuelle * 10);
                } else {
                    points = -(diff * 10);
                }
            }

            return { id: joueur.id, points };
        });
    }

}

module.exports = GameRules;
