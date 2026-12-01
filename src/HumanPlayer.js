/**
 * CLASSE Human Player heritant de Player
 * 
 */
const Player = require('./Player');

class HumanPlayer extends Player {
    constructor(id, nom, socket) {
        super(id, nom);
        this.socket = socket;
    }
}

module.exports = HumanPlayer;
