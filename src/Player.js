/**
 * CLASSE Player
 */
class Player {
    constructor(id, pseudo) {
        this.id = id;
        this.pseudo = pseudo;
        this.main = [];
        this.score = 0;
        this.bonusManche = 0; // Points bonus temp

        this.pari = -1; //-1 = pas encore parié
        this.plisGagnes = 0; 
    }
}

module.exports = Player;
