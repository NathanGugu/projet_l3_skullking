/** 
 * CLASSE BotSimple heritant de BotPlayer
 * 
 */
const BotPlayer = require('../BotPlayer');


/* Bot Simple
 * Pari (choisirPari()) :
 * -> +1 a chaque carte speciale (Skull King, Pirate, Sirene
 * -> +1 a chaque Roi ou Reine (13 ou 14), quelle que soit la couleur
 * -> Ne compte pas la Tigresse ni les atouts Noirs
 * ----------------------------------------------------
 * Pli (choisirCarte()) :
 * -> Joue la PREMIERE carte de la liste valide
 * -> Si la carte est une Tigresse, il la joue TOUJOURS en mode "PIRATE"
 */
class BotSimple extends BotPlayer {
    constructor(nom) {
        super(nom + " (Simple)");
    }

    /**
     * Choix du pari par le bot
     */
    choisirPari() {
        let pari = 0;
        
        /**
         * Calcul Heuristique Simple : Binaire
         */
        this.main.forEach(carte => {
            // if Pirate, Skull King ou Sirene
            if (carte.type === 'SKULLKING' || carte.type === 'PIRATE' || carte.type === 'SIRENE') {
                pari++;
            }
            // if roi ou reine (13 ou 14)
            if (carte.type === 'NOMBRE' && (carte.value === 13 || carte.value === 14)) {
                pari++;
            }
        });
        return Math.min(pari, this.manche);
    }

    //--------------------------------------------------------------------------------------------------------
    
    /**
     * Choix de la carte par le bot
     */
    choisirCarte(plateau) {
        const cartesValides = this.cartesEstValide(plateau); //cartes jouables

        const carteChoisie = cartesValides[0]; 

        // clone pour permettre de changer le type pour la Tigresse (PIRATE ou FUITE)
        const c = { ...carteChoisie }; 

        if (c.type === 'TIGRESSE') {
            c.type = 'PIRATE';
        }

        return c;
    }

}
module.exports = BotSimple;