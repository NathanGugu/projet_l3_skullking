const BotPlayer = require('../BotPlayer');
const GameRules = require('../GameRules');


const PROBA_PARI = {
    SKULLKING: 1,
    PIRATE:    0.9,
    TIGRESSE:  0.8,
    SIRENE:    0.85,
    KRAKEN:    0.3,
    BALEINE:   0.6,
    BUTIN:     0,
    FUITE:     0
};

class BotHard1 extends BotPlayer {
    constructor(nom) {
        super(nom + " (Hard 1)");
        this.cartesJouees = new Map(); // format : { idCarte -> carte }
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
     * -> +1 a chaque carte speciale (Skull King, Pirate, Sirene, Tigresse)
     * -> +1 a chaque atout Noir eleve (valeur >= 10)
     * -> +1 a chaque carte de couleur tres forte (13, 14), meme hors atout
     */
    choisirPari() {
        /**
         * Calcul Heuristique Simple : Probabiliste
         */
        let potentiel = 0;

        this.main.forEach(c => {
            if (PROBA_PARI[c.type] !== undefined) {
                potentiel += PROBA_PARI[c.type];
            } else if (c.color === 'NOIR') {
                potentiel += c.value >= 10 ? 0.7 : 0.3;
            } else {
                potentiel += c.value >= 13 ? 0.5 : 0;
            }
        });

        return Math.min(Math.round(potentiel), this.manche);

        // main = { Skull King, Pirate, 10 Noir, 14 Rouge, 12 Rouge, 10 jaune } => potentiel = 1 + 0.9 + 0.7 + 0.5 + 0 + 0 = 3.1 => arrondi = 3
    }



    //---------------------------------------------------- PLI ----------------------------------------------------

    /**
     * Pli (choisirCarte()) :
     * -> calcule une heuristique de puissance pour chaque carte valide
     * -> Si plisGagnes < this.pari
     *      -> joue la carte valide la plus faible qui bat le plateau         // Pour Re gagner les plis prochains
     * -> Si plisGagnes >= this.pari
     *      -> joue la carte valide la plus forte qui perd contre le plateau // Pour Re perdre les plis prochains
     * 
     * -> Si le Skull King n'est pas encore joue, evite de gaspiller un special fort
     * -> Tigresse : FUITE si plisGagnes >= this.pari, sinon PIRATE
     */

    /**
     * Choix de la carte par le bot
     */
    choisirCarte(plateau) {
        const cartesValides = this.cartesEstValide(plateau); //cartes jouables
        const veutGagner = this.plisGagnes < this.pari;
        let carteChoisie = null;

        if (cartesValides.length === 1) {
            carteChoisie = cartesValides[0];
        } 
        else {
            const puissancePlateau = this.getPuissanceMaxPlateau(plateau);

            //----------------------
            let skullKingDejaJoue = false;
            for (const c of this.cartesJouees.values()) {
                if (c?.type === 'SKULLKING') skullKingDejaJoue = true;
            }
            //----------------------
            

            if (veutGagner) {
            // GAGNER : --------------------------
                let meilleurCarte = null;
                let meilleurCarteNonSpeciale = null;
                for (const c of cartesValides) {
                    const p = this.calculerPuissance(c);
                    if (p > puissancePlateau) {
                        if (!meilleurCarte || p < this.calculerPuissance(meilleurCarte)) meilleurCarte = c;
                        if (!GameRules.TYPES_SPECIAUX.includes(c.type) && (!meilleurCarteNonSpeciale || p < this.calculerPuissance(meilleurCarteNonSpeciale))) {
                            meilleurCarteNonSpeciale = c;
                        }
                    }
                }

                // Si le Skull King est pas encore joue, on evite de gaspiller un special fort
                carteChoisie = (!skullKingDejaJoue && meilleurCarteNonSpeciale) ? meilleurCarteNonSpeciale : (meilleurCarte || cartesValides[0]);
            }
            else {
            // PERDRE : --------------------------
                //  -> choisir la plus forte carte qui perd contre le plateau.
                //    # On estime que tout le monde souhaite gagner leur pari
                let pireCarte = null;
                for (const c of cartesValides) {
                    const p = this.calculerPuissance(c);
                    if (p < puissancePlateau) {
                        if (!pireCarte || p > this.calculerPuissance(pireCarte)) pireCarte = c;
                    }
                }
                carteChoisie = pireCarte || cartesValides[0];
            }
        }

        // Gestion finale (Tigresse) et clonage
        const c = { ...carteChoisie };
        if (c.type === 'TIGRESSE') {
            c.type = veutGagner ? 'PIRATE' : 'FUITE';
        }
        return c;
    }





}

module.exports = BotHard1;