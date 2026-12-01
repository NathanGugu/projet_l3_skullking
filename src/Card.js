class Card {
    /**
     * @param {string} type : Le type principal -> 'NOMBRE', 'FUITE', 'PIRATE', 'SKULLKING', 'SIRENE', 'TIGRESSE'
     * @param {string|null} color : La couleur -> 'ROUGE', 'BLEU', 'JAUNE', 'NOIR' (null pour les spéciaux)
     * @param {number|null} value : La valeur -> 1 à 14 (ou null)
     */
    constructor(type, color = null, value = null) {
        this.type = type;
        this.color = color;
        this.value = value;
        
        this.id = this.genererId();
    }

    genererId() {
        Card.compteur++; 

        if (this.type === 'NOMBRE') {
            // Ex: "bleu-13-156" (Couleur - Valeur - NuméroUnique)
            return `${this.color.toLowerCase()}-${this.value}-${Card.compteur}`;
        }
        
        // Ex: "fuite-157"
        return `${this.type.toLowerCase()}-${Card.compteur}`;
    }

    static resetCompteur() {
        Card.compteur = 0;
    }
}

Card.compteur = 0;

module.exports = Card;