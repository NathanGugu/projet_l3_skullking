/** 
 * CLASSE BotMedium heritant de BotPlayer
 * 
 */
const BotPlayer = require('../BotPlayer');





class BotMedium extends BotPlayer {
    constructor(nom) {
        super(nom + " (Medium)");
    }




    //---------------------------------------------------- PARI ----------------------------------------------------

    /**
     * Pari (choisirPari()) :
     * -> +1 a chaque carte speciale puissante (Skull King, Pirate, Sirene, Tigresse)
     * -> +1 a chaque atout Noir eleve (valeur >= 10)
     * -> +1 a chaque carte de couleur tres forte (13, 14), meme hors atout
     */
    choisirPari() {
        let pari = 0;

        /**
         * Calcul Heuristique Simple : Binaire
         */
        this.main.forEach(carte => {
            // Valorise les cartes spéciales
            if (['SKULLKING', 'PIRATE', 'SIRENE', 'TIGRESSE'].includes(carte.type)) {
                pari++;
            }
            // Valorise les atouts Noirs élevés (10 a 14)
            if (carte.color === 'NOIR' && carte.value >= 10) {
                pari++;
            }
            // Valorise les tres gros chiffres (13, 14) meme hors atout
            if (carte.type === 'NOMBRE' && carte.value >= 13 && carte.color !== 'NOIR') {
                pari++;
            }
        });
        return Math.min(pari, this.manche);

        // main = { Skull King, Pirate, 10 Noir, 14 Rouge } => pari = 1 + 1 + 1 + 1 = 4
    }

   
    
    //---------------------------------------------------- PLI ----------------------------------------------------

    /**
     * Pli (choisirCarte()) :
     * -> calcule une heuristique de puissance pour chaque carte valide
     *  -> Si plisGagnes < this.pari,  joue la carte valide la plus faible pour eviter de gagner le pli
     *  -> Si plisGagnes >= this.pari, joue la carte valide la plus forte pour tenter de gagner le pli
     *  -> Tigresse : FUITE si plisGagnes >= this.pari, sinon PIRATE
     */
    choisirCarte(plateau) {
        const cartesValides = this.cartesEstValide(plateau); //cartes jouables


        // On trie heuristiquement 
        const mainSorted = [...cartesValides].sort((a, b) => this.calculerPuissance(a) - this.calculerPuissance(b));

        let carteChoisie;

        // CAS 1 : nb de pari atteint 
        if (this.plisGagnes >= this.pari) {
            // joue la carte la plus petite pour essayer de perdre le pli
            carteChoisie = mainSorted[0];
        } 
        // CAS 2 : nb de pari pas encore atteint
        else {
            carteChoisie = mainSorted[mainSorted.length - 1];
        }

        // clone pour permettre de changer le type pour la Tigresse (PIRATE ou FUITE)
        const c = { ...carteChoisie };

        if (c.type === 'TIGRESSE') {
            if (this.plisGagnes >= this.pari) {
                c.type = 'FUITE';
            } else {
                c.type = 'PIRATE';
            }
        }

        return c;
    }


}
module.exports = BotMedium;