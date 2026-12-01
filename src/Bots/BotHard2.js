const BotPlayer = require('../BotPlayer');
const GameRules = require('../GameRules');


class BotHard2 extends BotPlayer {
    constructor(nom) {
        super(nom + " (Hard 2)");
        this.cartesJouees = new Map();
    }

    recevoirInfo(type, data) {
        super.recevoirInfo(type, data);
        if (type === 'nouvelle_manche') {
            this.cartesJouees.clear();
        } 
        else if (type === 'carte_jouee') {
            this.cartesJouees.set(data.carte.id, data.carte);
        }
    }

    //---------------------------------------------------- PARI ----------------------------------------------------
 
    /**
     * Pari (choisirPari()) :
     * -> +1.0 a chaque carte invincible (Skull King, Pirate, Sirene, Tigresse)
     * -> +0.3 a +1.0 a chaque atout Noir (>= 7, >= 11)
     * -> +0.2 a +0.9 a chaque carte de couleur forte (11 a 14)
     * 
     * -> Nouveau : Tente le pari 0 si potentiel < 0.7 et aucun (Skull King, Pirate)
     */
    choisirPari() {
        let potentiel = 0;
        let zero = true;

        this.main.forEach(c => {
            // SPECIALES
            if (c.type === 'SKULLKING' || c.type === 'PIRATE' || c.type === 'SIRENE') {
                potentiel += 1.0;
                zero = false;
            } else if (c.type === 'TIGRESSE') {
                potentiel += 1.0;
            // NOIRS
            } else if (c.color === 'NOIR') {
                if (c.value >= 11) { potentiel += 1.0; zero = false; }
                else if (c.value >= 7) { potentiel += 0.6; zero = false; }
                else { potentiel += 0.3; if (this.manche > 5) zero = false; }
            // AUTRE COULEURS
            } else if (c.type === 'NOMBRE') {
                if (c.value === 14) { potentiel += 0.9; zero = false; }
                else if (c.value === 13) potentiel += 0.6; 
                else if (c.value >= 11) potentiel += 0.3;
            }
        });

        const pariArrondi = Math.round(potentiel);
        if (potentiel < 0.7 && zero) return 0; // Pari 0
        return Math.min(Math.max(1, pariArrondi), this.manche);

        // main = { Skull King, Pirate, 10 Noir, 14 Rouge, 12 Rouge, 10 jaune } => potentiel = 1.0 + 1.0 + 0.6 + 0.9 + 0.3 + 0 = 3.8 => arrondi = 4
    }

    //---------------------------------------------------- PLI ----------------------------------------------------

    /**
     * Pli (choisirCarte()) :
     * -> Si plisGagnes < this.pari
     *      -> Si j'ouvre,  (Lead),   joue la carte valide la plus forte (sauf Tigresse)
     *      -> Sinon ,      (Follow), joue la carte valide la plus faible qui bat le plateau 
     * -> Si plisGagnes >= this.pari, 
     *      -> Si j'ouvre,  (Lead),   joue la carte valide la moins dangereuse 
     *      -> Sinon,       (Follow), joue la carte valide la plus forte qui perd
     * 
     * -> Tigresse : FUITE si plisGagnes >= this.pari, sinon PIRATE
     * 
     */
    choisirCarte(plateau) {
        const cartesValides = this.cartesEstValide(plateau);
        const veutGagner = this.plisGagnes < this.pari;
        let carteChoisie = null;

        if (cartesValides.length === 1) {
            carteChoisie = cartesValides[0];
        } 
        else {
            const puissancePlateau = this.getPuissanceMaxPlateau(plateau);

            // TRIE 
            cartesValides.sort((a, b) => {
                return this.calculerPuissance(b, veutGagner) - this.calculerPuissance(a, veutGagner);
            });
            
            //----------------------
            let skullKingDejaJoue = false;
            for (const c of this.cartesJouees.values()) {
                if (c?.type === 'SKULLKING') skullKingDejaJoue = true;
            }
            if (plateau.some(p => p.carte.type === 'SKULLKING')) skullKingDejaJoue = true;
            //----------------------

            if (veutGagner) {
                // GAGNER --------------------------
                let meilleurCarte = null;
                let meilleurCarteNonSpeciale = null;

                // Si j'ouvre le pli    # (Lead)
                if (plateau.length === 0) {

                    // Tigresse a une force 0 (Joker).
                   /* cartesValides.sort((a, b) => {
                        const pA = a.type === 'TIGRESSE' ? 0 : this.calculerPuissance(a);
                        const pB = b.type === 'TIGRESSE' ? 0 : this.calculerPuissance(b);
                        return pB - pA;
                    }); */
                    
                    // carteChoisie = cartesValides[0]; 

                    meilleurCarte = cartesValides[0];
                    meilleurCarteNonSpeciale = cartesValides.find(c => !GameRules.TYPES_SPECIAUX.includes(c.type));

                    carteChoisie = (!skullKingDejaJoue && meilleurCarteNonSpeciale) ? meilleurCarteNonSpeciale : meilleurCarte;
                    //if (!carteChoisie) carteChoisie = cartesValides[0];

                // Si je suis           # (Follow)
                } else {
                    //cartesValides.sort((a, b) => this.calculerPuissance(a) - this.calculerPuissance(b));
                    
                    /*
                    let meilleurChoix = null;
                    let meilleurChoixNonSpecial = null;
                    
                    for (const c of cartesValides) {
                        const p = this.calculerPuissance(c, true);
                        if (p > puissancePlateau) {
                            if (!meilleurChoix) meilleurChoix = c;
                            if (SCORES[c.type] === undefined && !meilleurChoixNonSpecial) {
                                meilleurChoixNonSpecial = c;
                            }
                        }
                    }
                    //carteChoisie = meilleurChoix || cartesValides[0];
                    carteChoisie = (!skullKingDejaJoue && meilleurChoixNonSpecial) ? meilleurChoixNonSpecial : (meilleurChoix || cartesValides[0]);
                    */

                    for (let i = cartesValides.length - 1; i >= 0; i--) {
                        const c = cartesValides[i];
                        if (this.calculerPuissance(c, true) > puissancePlateau) {
                            meilleurCarte = c;
                            if (!GameRules.TYPES_SPECIAUX.includes(c.type) && !meilleurCarteNonSpeciale) {
                                meilleurCarteNonSpeciale = c;
                            }
                            break; 
                        }
                    }

                    // Si rien ne bat le plateau, on joue la plus faible (la dernière)
                    const cartePlusFaible = cartesValides[cartesValides.length - 1];
                    
                    const candidat = meilleurCarte || cartePlusFaible;

                    // Application logique Skull King (préférer non spécial si possible)
                    carteChoisie = (!skullKingDejaJoue && meilleurCarteNonSpeciale) ? meilleurCarteNonSpeciale : candidat;
                }
            }
            else {
                // PERDRE --------------------------

                // Si j'ouvre le pli    # (Lead)
                if (plateau.length === 0) {
                    /*cartesValides.sort((a, b) => {
                        // La Tigresse vaut 0 (Fuite) si on veut perdre, sinon puissance normale
                        const pA = (a.type === 'TIGRESSE') ? 0 : this.calculerPuissance(a);
                        const pB = (b.type === 'TIGRESSE') ? 0 : this.calculerPuissance(b);
                        return pA - pB;
                    });
                    carteChoisie = cartesValides[0];*/


                    carteChoisie = cartesValides[cartesValides.length - 1];

                // Si je suis           # (Follow)
                } else {
                    let pireCarte = null;
                    //cartesValides.sort((a, b) => this.calculerPuissance(b) - this.calculerPuissance(a));
                    for (const c of cartesValides) {
                        if (this.calculerPuissance(c, false) < puissancePlateau) {
                            pireCarte = c;
                            break;
                        }
                    }
                    carteChoisie = pireCarte || cartesValides[0];
                }
            }
        }

        const c = { ...carteChoisie };
        if (c.type === 'TIGRESSE') {
            c.type = veutGagner ? 'PIRATE' : 'FUITE';
        }
        return c;
    }

}
 
module.exports = BotHard2;