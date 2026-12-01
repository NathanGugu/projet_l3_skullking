const BotPlayer = require('../BotPlayer');
const GameRules = require('../GameRules');


class BotHard3 extends BotPlayer {
    constructor(nom) {
        super(nom + " (Hard 3)");
        this.cartesJouees = new Map();

        this.couleursEpuisees = new Map(); // pseudo -> Set(couleurs)

        this.parisJoueurs = [];
        this.nombreJoueurs = 0; //init 0
    }

    recevoirInfo(type, data) {
        super.recevoirInfo(type, data);

        if (type === 'nouvelle_manche') {
            this.cartesJouees.clear();
            this.parisJoueurs = [];
            this.couleursEpuisees.clear();
        } 
        else if (type === 'carte_jouee') {
            this.cartesJouees.set(data.carte.id, data.carte);
            this.cardCouleurCounting(data.joueur, data.carte, data.plateau);
        }
        else if (type === 'info_paris') {
            this.parisJoueurs = data.paris || [];
            this.nombreJoueurs = this.parisJoueurs.length || 4;
            //this.nombreJoueurs = 8;
        }
    }

    //---------------------------------------------------- ANALYSE ----------------------------------------------------

    /**
     * Analyse la couleurs des cartes jouees 
     * pour determiner si un joueur n'a plus de cartes dans une couleur
     * @param {*} joueurPseudo 
     * @param {*} carteJouee 
     * @param {*} plateau 
     */
    cardCouleurCounting(joueurPseudo, carteJouee, plateau) {
        if (plateau.length > 0) { // Correction pour s'assurer qu'il y a une ouverture

            const carteOuverture = plateau[0].carte;
            const couleurOuverture = this.getCouleur(carteOuverture);

            const couleurJouee = this.getCouleur(carteJouee);

            // If la carte jouee n'est pas de la couleur demandee -> cela signifie que le joueur est epuise de cette couleur
            if (couleurOuverture && carteJouee.type === 'NOMBRE' && couleurJouee !== couleurOuverture) {
                if (!this.couleursEpuisees.has(joueurPseudo)) {
                    this.couleursEpuisees.set(joueurPseudo, new Set());
                }
                this.couleursEpuisees.get(joueurPseudo).add(couleurOuverture);
            }
        }
    }
    getCouleur(carte) {
        if (carte.type === 'NOMBRE' || (carte.type !== 'FUITE' && carte.color)) {
            return carte.color;
        }
        return null;
    }

    //---------------------------------------------------- PARI ----------------------------------------------------

    /**
     * Pari (choisirPari()) :
     * -> +1.0 a chaque carte invincible (Skull King, Pirate, Sirene) ou +0.9 (Tigresse)
     * -> +0.4 a +1.0 a chaque atout Noir
     * -> +0.2 a +1.0 a chaque carte de couleur forte (11 a 14)
     * -> Tente le pari 0 si potentiel < 0.6 et aucune carte maudite
     * 
     * -> Nouveau : facteur risque (facteurNbjoueurs) selon le nombre de joueurs (plus de joueurs = couleurs moins sures)
     *      -> Ajuste le potentiel des couleurs selon le nombre de joueurs
     */
    choisirPari() {
        const facteurNbjoueurs = this.nombreJoueurs * 0.1; 
        let potentiel = 0;
        let zero = true;

        this.main.forEach(c => {
            // SPECIALES
            if (['SKULLKING', 'PIRATE', 'SIRENE'].includes(c.type)) {
                potentiel += 1.0;
                zero = false;
            }
            else if (c.type === 'TIGRESSE') {
                potentiel += 0.9;
            }
            // NOIRS
            else if (c.color === 'NOIR') {
                if (c.value >= 12) { potentiel += 1.0; zero = false; }
                else if (c.value >= 8) potentiel += 0.8;
                else { potentiel += 0.4; if (this.manche > 5) zero = false; }
            }
            // AUTRE COULEURS
            else if (c.type === 'NOMBRE') {
                if (c.value === 14) {
                    potentiel += Math.max(0.4, 1.0 - facteurNbjoueurs);
                    if (this.nombreJoueurs <= 3) zero = false;
                }
                else if (c.value === 13) potentiel += Math.max(0.2, 0.8 - facteurNbjoueurs);
                else if (c.value >= 11 && this.nombreJoueurs <= 3) potentiel += 0.3;
            }
        });

        const pariArrondi = Math.round(potentiel);
        if (potentiel < 0.6 && zero) return 0; // Pari 0
        return Math.min(Math.max(1, pariArrondi), this.manche);

        // main = { Skull King, Pirate, 10 Noir, 14 Rouge, 12 Rouge, 10 jaune } NbJoueurs=4 => potentiel = 
    }

    //---------------------------------------------------- PLI ----------------------------------------------------

    /**
     * Pli (choisirCarte()) :
     * -> Si plisGagnes < this.pari : veux gagner
     *      -> Si (Lead),   joue la carte valide la plus forte (sauf Tigresse)
     *          -> Nouveau : Ouvre avec un 14 pour le bonus si possible
     *          -> Nouveau : Evite de gacher les atouts (Pirate/Sirene) si Skull King n'est pas encore joue
     *          -> Nouveau : Strategie Securite Couleurs -> Favorise les couleurs sures
     *      -> Sinon (Follow), joue la carte valide la plus faible qui bat le plateau
     *          -> Nouveau : Privilegie la victoire avec un 14 (Bonus)
     *      -> Nouveau : Si dernier joueur : joue avec certitude absolue (MinWin) sans heuristique
     * 
     * -> Si plisGagnes >= this.pari : veux perdre
     *      -> Si (Lead),   joue la carte valide la moins dangereuse
     *          -> Nouveau : Si un adversaire a parie 0, tente de le pieger avec une carte moyenne (CHASSE au 0)
     *          -> Nouveau : Strategie Provocation Coupe (joue ou quelqu'un est "vide" pour forcer la coupe)
     *      -> Sinon (Follow), joue la carte valide la plus forte qui perd
     *      -> Nouveau : Si dernier joueur : joue avec certitude absolue (MaxLose) sans heuristique
     * 
     * -> Tigresse : FUITE si plisGagnes >= this.pari, sinon PIRATE
     * 
     * -> Nouveau : Primes (Capture Pirate avec Skull King +30pts, Capture Skull King avec Sirene +40pts)
     * -> Nouveau : Preservation de la Tigresse (jouee en dernier recours)
     * -> Nouveau : Analyse les cartes de couleurs jouees pour revaloriser les cartes (11 devient 14 si les gros sont tombes)
     * 
     */
    choisirCarte(plateau) {
        const cartesValides = this.cartesEstValide(plateau);
        const veutGagner = this.plisGagnes < this.pari;
        let carteChoisie = null;

        // ------------------------ Primes ------------------------
        const carteSkullKing = cartesValides.find(c => c.type === 'SKULLKING');
        if (carteSkullKing && plateau.some(p => p.carte.type === 'PIRATE')) {
            return this.finalCarte(carteSkullKing, true); // +30 pts par pirate
        }
        const carteSirene = cartesValides.find(c => c.type === 'SIRENE');
        if (carteSirene && plateau.some(p => p.carte.type === 'SKULLKING')) {
             return this.finalCarte(carteSirene, true); // +40 pts
        }
        const cartePirate = cartesValides.find(c => c.type === 'PIRATE' || (c.type === 'TIGRESSE'));
        if (cartePirate && plateau.some(p => p.carte.type === 'SIRENE') && !plateau.some(p => p.carte.type === 'SKULLKING')) {
            return this.finalCarte(cartePirate, true); // +20 pts par sirene
        }

        if (cartesValides.length === 1) return this.finalCarte(cartesValides[0], veutGagner);

        // TRIE
        cartesValides.sort((a, b) => {
            return this.calculerPuissance(b, veutGagner) - this.calculerPuissance(a, veutGagner);
        });


        // ------------------------ Variables communes ------------------------
        const dernierAJouer = (plateau.length === (this.nombreJoueurs || 4) - 1);
        const premierAJouer = (plateau.length === 0);
        const puissancePlateau = this.getPuissanceMaxPlateau(plateau);
        
        
        // ------------------------ Verif Skull King Deja Joue ------------------------
        let skullKingDejaJoue = false;
        for (const c of this.cartesJouees.values()) {
            if (c?.type === 'SKULLKING') skullKingDejaJoue = true;
        }
        if (plateau.some(p => p.carte.type === 'SKULLKING')) skullKingDejaJoue = true;
        // ---------------------------------------------------------------

        // ======================== GAGNER ========================
        if (veutGagner) {
            
            // Si je ferme le pli   # (Last)
            if (dernierAJouer) {
                //
                for (let i = cartesValides.length - 1; i >= 0; i--) {
                    const c = cartesValides[i];
                    if (this.calculerPuissance(c, true) > puissancePlateau) {
                        carteChoisie = c;
                        
                        // ------- Bonus 14 (Noir +20pts > Classique +10pts) -------
                        const carteBonus14Noir = cartesValides.find(k => k.value === 14 && k.color === 'NOIR' && this.calculerPuissance(k, true) > puissancePlateau);
                        const carteBonus14Classique = cartesValides.find(k => k.value === 14 && k.color !== 'NOIR' && k.type === 'NOMBRE' && this.calculerPuissance(k, true) > puissancePlateau);
                        if (carteBonus14Noir) carteChoisie = carteBonus14Noir; // +20 pts
                        else if (carteBonus14Classique) carteChoisie = carteBonus14Classique; // +10 pts
                        
                        break;
                    }
                }
                if (!carteChoisie) carteChoisie = cartesValides[cartesValides.length - 1]; // Loose (la plus faible)
            }
            
            // Si j'ouvre le pli    # (Lead)
            else if (premierAJouer) {
                // ------- Bonus 14 (Noir +20pts > Classique +10pts) -------
                const carte14Noir = cartesValides.find(c => c.value === 14 && c.color === 'NOIR');
                const carte14Classique = cartesValides.find(c => c.value === 14 && c.color !== 'NOIR' && c.type === 'NOMBRE');
                const carteValeur14 = carte14Noir || carte14Classique; // 14 Noir (+20 pts)
                if (carteValeur14) {
                    carteChoisie = carteValeur14;
                } else {

                    
                    // Strategie Securite Couleurs -> Favorise les couleurs sures
                    const optionsOuverture = [...cartesValides].sort((a, b) => this.comparerCartesWinSecurite(a, b));

                    const carteMeilleure = optionsOuverture[0];
                    const carteMeilleureNonSpeciale = optionsOuverture.find(c => !GameRules.TYPES_SPECIAUX.includes(c.type));

                    carteChoisie = (!skullKingDejaJoue && carteMeilleureNonSpeciale) ? carteMeilleureNonSpeciale : carteMeilleure;
                }
            }
            
            // Si je suis           # (Follow)
            else {
                let meilleurCarte = null;
                let meilleurCarteNonSpeciale = null;

                for (let i = cartesValides.length - 1; i >= 0; i--) {
                    const c = cartesValides[i];
                    if (this.calculerPuissance(c, true) > puissancePlateau) {
                        meilleurCarte = c;
                        if (!GameRules.TYPES_SPECIAUX.includes(c.type) && !meilleurCarteNonSpeciale) {
                            meilleurCarteNonSpeciale = c;
                        }
                        
                        // Optimisation Bonus 14 (Noir +20pts > Classique +10pts)
                        if (c.value === 14 && c.color === 'NOIR') {
                            meilleurCarte = c;
                            meilleurCarteNonSpeciale = c;
                            break; // 14 Noir = meilleur bonus
                        }
                        if (c.value === 14 && c.color !== 'NOIR') {
                            meilleurCarte = c;
                            meilleurCarteNonSpeciale = c;
                        }
                        break;
                    }
                }
                
                const cartePlusFaible = cartesValides[cartesValides.length - 1];
                const candidat = meilleurCarte || cartePlusFaible;
                
                carteChoisie = (!skullKingDejaJoue && meilleurCarteNonSpeciale) ? meilleurCarteNonSpeciale : candidat;
            }
        }
        
        // ======================== PERDRE ========================
        else {
            // Si je ferme le pli   # (Last)
            if (dernierAJouer) {
                // Plus FORTE carte qui PERD
                for (const c of cartesValides) {
                    if (this.calculerPuissance(c, false) < puissancePlateau) {
                        carteChoisie = c;
                        break;
                    }
                }
                // Si obliger de gagner, prendre la plus forte 
                if (!carteChoisie) carteChoisie = cartesValides[0];
            }
            
            // Si j'ouvre le pli    # (Lead)
            else if (premierAJouer) {
                
                // ---------- Strategie : Chasse au 0 ----------
                const totalParis = this.parisJoueurs.reduce((acc, p) => acc + p.pari, 0) + this.pari;
                const ambiancePari = totalParis < this.manche ? 'SOUS-PARI' : 'SUR-PARI';
                const adversaireZero = this.parisJoueurs.find(p => p.pari === 0);
                
                let cartePiege = null;
                if (adversaireZero && ambiancePari === 'SOUS-PARI') {
                    cartePiege = cartesValides.find(c => c.value >= 8 && c.value <= 10 && c.type !== 'TIGRESSE');
                }

                // ---------- Strategie : Provocation Coupe ----------
                if (cartePiege) {
                    carteChoisie = cartePiege;
                } else {
                    // Sinon jouer la moins dangereuse
                    // Jouer ou quelqu'un est "vide" pour forcer la coupe
                    const optionsOuverture = [...cartesValides].sort((a, b) => this.prioriteCouleurEpuisee(a, b));
                    carteChoisie = optionsOuverture[0];
                }
            }
            
            // Si je suis           # (Follow)
            else {
                // Chercher la plus forte carte qui perd 
                let pireCarte = null;
                for (const c of cartesValides) {
                    if (this.calculerPuissance(c, false) < puissancePlateau) {
                        pireCarte = c;
                        break;
                    }
                }
                carteChoisie = pireCarte || cartesValides[0];
            }
        }

        return this.finalCarte(carteChoisie, veutGagner);
    }






    finalCarte(carteChoisie, veutGagner) {
        const c = { ...carteChoisie };
        if (c.type === 'TIGRESSE') {
            c.type = veutGagner ? 'PIRATE' : 'FUITE';
        }
        return c;
    }





    calculerPuissance(carte, veutGagner = true) {
        if (!carte) return -1;
        
        // Kraken 
        if (carte.type === 'KRAKEN') {
            return veutGagner ? -100 : 400;
        }


        let scoreCalcule = GameRules.calculerPuissance(carte, veutGagner);


        if (carte.type === 'NOMBRE') {
            let cartesSuperieuresJouees = 0;
            for (const j of this.cartesJouees.values()) {
                if (j.color === carte.color && j.value > carte.value) {
                    cartesSuperieuresJouees++;
                }
            }
            scoreCalcule += cartesSuperieuresJouees;
        }

        return scoreCalcule;
    }

    getPuissanceMaxPlateau(plateau) {
        if (!plateau?.length) return 0;
        return Math.max(...plateau.map(p => this.calculerPuissance(p.carte, true)));
    }

    verifCouleursEpuisees(carte) {
        if (!carte.color || carte.type !== 'NOMBRE') return false; 
        
        for (const p of this.parisJoueurs) {
            // regarde que les adversaires
            if (this.couleursEpuisees.has(p.joueur)) {
                if (this.couleursEpuisees.get(p.joueur).has(carte.color)) {
                    return true;
                }
            }
        }
        return false;
    }

    /**
     * Tri pour GAGNER (Lead) : 
     */
    comparerCartesWinSecurite(a, b) {
        // Preservation Tigresse (toujours en dernier)
        if (a.type === 'TIGRESSE') return 1;
        if (b.type === 'TIGRESSE') return -1;
        
        // Privilegier couleurs non-risquees (ou tout le monde peut fournir)
        const risqueA = this.verifCouleursEpuisees(a) ? 1 : 0;
        const risqueB = this.verifCouleursEpuisees(b) ? 1 : 0;
        if (risqueA !== risqueB) return risqueA - risqueB;

        // Trier par puissance decroissante (forte -> faible)
        return this.calculerPuissance(b, true) - this.calculerPuissance(a, true);
    }

    /**
     * Tri pour PERDRE (Lead) :
     */
    prioriteCouleurEpuisee(a, b) {
        // Privilegier couleurs risquees (ou quelqu'un est "vide")
        const risqueA = this.verifCouleursEpuisees(a) ? 1 : 0;
        const risqueB = this.verifCouleursEpuisees(b) ? 1 : 0;
        if (risqueA !== risqueB) return risqueB - risqueA;

        // Trier par puissance croissante (faible -> forte)
        return this.calculerPuissance(a, false) - this.calculerPuissance(b, false);
    }
}

module.exports = BotHard3;