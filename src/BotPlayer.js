/** 
 * CLASSE Bots Player heritant de Player
 * 
 */
const Player = require('./Player');
const GameRules = require('./GameRules');




class BotPlayer extends Player {
    constructor(nom) {
        const id = "bot-" + Date.now() + "-" + Math.floor(Math.random() * 1000);
        super(id, nom);
        this.manche = 0;
    }

    /**
     */
    recevoirInfo(type, data) {
        if (type === 'nouvelle_manche') {
            this.manche = data.manche;
        }
    }

    /**
     * 
     */
    choisirPari() {
        throw new Error(`choisirPari()  doit etre implémentée dans ${this.constructor.name}`);
    }

    /**
     * 
     */
    choisirCarte(plateau) {
        throw new Error(`choisirCarte() doit etre implémentée dans ${this.constructor.name}`);
    }

    /**
     * Verif si le coup est valide 
     *  -> If Couleur demandée, doit la suivre
     * 
     * @return {Array} cartesValides
     */
    cartesEstValide(plateau) {
        return GameRules.getCartesValides(this.main, plateau);
    }
    
    /**
     * surcharge
     */
    calculerPuissance(carte, veutGagner = true) {
        return GameRules.calculerPuissance(carte, veutGagner);
    }

    /**
     * Retourne la puissance max sur le plateau actuel
     */
    getPuissanceMaxPlateau(plateau) {
        if (!plateau?.length) return 0;
        return Math.max(...plateau.map(p => this.calculerPuissance(p.carte, true)));
    }

    /**
     * Format type (socket.emit), mais local
     */
} 

module.exports = BotPlayer;
