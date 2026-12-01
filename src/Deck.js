const Card = require('./Card');

class Deck {
    constructor(modePiquant = false) {
        this.cartes = [];
        this.modePiquant = modePiquant;
        this.genererPaquet();
        this.melanger();
    }

    genererPaquet() {
        const listeCartes = Deck.genererListeCartes(this.modePiquant);
        this.cartes = listeCartes.map(c => new Card(c.type, c.color, c.value));
    }

    /**
     * melange le paquet (Algo de Fisher-Yates)
     */
    melanger() {
        for (let i = this.cartes.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            // echange des cartes
            [this.cartes[i], this.cartes[j]] = [this.cartes[j], this.cartes[i]];
        }
    }

    
    tirerCartes(nombre) {
        return this.cartes.splice(0, nombre);
    }

    /**
     *
     * @param {boolean} : modePiquant
     * @returns {Array<{type, color, value, id}>}
     */
    static genererListeCartes(modePiquant = false) {
        const cartes = [];
        const couleurs = ['BLEU', 'ROUGE', 'JAUNE', 'NOIR'];
        let compteur = 0;

        // Generation des cartes NOMBRE (1 a 14)
        for (const couleur of couleurs) {
            for (let i = 1; i <= 14; i++) {
                cartes.push({ id: `gen-${compteur++}`, type: 'NOMBRE', color: couleur, value: i });
            }
        }

        // Generation des cartes speciales

        // 5 Fuites
        for (let i = 0; i < 5; i++) cartes.push({ id: `gen-${compteur++}`, type: 'FUITE',     color: null, value: null });

        // 5 Pirates
        for (let i = 0; i < 5; i++) cartes.push({ id: `gen-${compteur++}`, type: 'PIRATE',    color: null, value: null });

        // 2 Sirenes
        for (let i = 0; i < 2; i++) cartes.push({ id: `gen-${compteur++}`, type: 'SIRENE',    color: null, value: null });

        // 1 Skull King
        cartes.push({ id: `gen-${compteur++}`, type: 'SKULLKING', color: null, value: null });

        // 1 Tigresse
        cartes.push({ id: `gen-${compteur++}`, type: 'TIGRESSE',  color: null, value: null });

        // Generation des cartes extensions Piquant
        if (modePiquant) {
            // 2 Butins
            for (let i = 0; i < 2; i++) cartes.push({ id: `gen-${compteur++}`, type: 'BUTIN',   color: null, value: null });

            // 1 Kraken
            cartes.push({ id: `gen-${compteur++}`, type: 'KRAKEN',  color: null, value: null });

            // 1 Baleine Blanche
            cartes.push({ id: `gen-${compteur++}`, type: 'BALEINE', color: null, value: null });
        }

        return cartes;
    }
}

module.exports = Deck;