/**
 * Classe lobbys
 */

class LobbyManager {
    static NB_JOUEURS_MIN = 2;
    static NB_JOUEURS_MAX = 8;

    constructor() {
        this.parties = {}; // Stocke toutes les parties (ID -> Objet Partie)
    }

    /**
     * function qui genere un ID aleatoire a 6 chiffres
     * 
     * @returns {string} : L'ID unique généré
     */
    genererIdPartie() {
        let id;
        do {
            id = Math.floor(Math.random() * 900000) + 100000;
        } while (this.parties[id] !== undefined);
        return id.toString();
    }

    /**
     * function qui retourne la liste des parties affichables dans le lobby
     * 
     * @returns {Array} : Liste des parties
     */
    getListeParties() {
        const liste = [];
        for (const id in this.parties) {
            const p = this.parties[id];
            // On n'affiche que les parties en attente et non pleines
            if (!p.enCours && p.joueurs.length < p.nbJoueursTotal) {
                liste.push({
                    id: id,
                    createur: p.joueurs[0].pseudo,
                    nbJoueurs: p.joueurs.length,
                    nbJoueursTotal: p.nbJoueursTotal,
                    isPiquant: p.PiquantMode || false
                });
            }
        }
        return liste;
    }
    
    /**
     * Recupere une partie par son ID
     * 
     * @param {string} id : L'ID de la partie
     */
    getPartie(id) {
        return this.parties[id];
    }

    /**
     * Supprime une partie (cloture forcee)
     *
     * @param {string} idPartie
     * @returns {boolean}
     */
    fermerPartie(idPartie) {
        if (!this.parties[idPartie]) return false;
        delete this.parties[idPartie];
        return true;
    }

    creerPartie(pseudo, socketId, nbJoueursTotal, isPiquant) {
        let totalVoulu = parseInt(nbJoueursTotal);
        
        // Validation des bornes (comme dans ton index.js avant)
        if (isNaN(totalVoulu) || totalVoulu < LobbyManager.NB_JOUEURS_MIN) totalVoulu = LobbyManager.NB_JOUEURS_MIN;
        if (totalVoulu > LobbyManager.NB_JOUEURS_MAX) totalVoulu = LobbyManager.NB_JOUEURS_MAX;

        const idPartie = this.genererIdPartie();

        this.parties[idPartie] = {
            id: idPartie,
            nbJoueursTotal: totalVoulu,
            joueurs: [{ id: socketId, pseudo: pseudo, isHost: true }],
            gameInstance: null,
            PiquantMode: isPiquant || false,
            enCours: false
        };

        return this.parties[idPartie];
    }

    rejoindrePartie(idPartie, pseudo, socketId) {
        const partie = this.parties[idPartie];
            if (!partie) return { erreur: "Partie introuvable." };
            if (partie.enCours) return { erreur: "La partie a deja commence." };
            if (partie.joueurs.length >= partie.nbJoueursTotal) return { erreur: "La partie est pleine." };

        // Ajout du joueur
        partie.joueurs.push({ id: socketId, pseudo: pseudo, isHost: false });
        
        return { succes: partie };
    }

    /**
     *
     * 
     * @param {string} socketId : L'ID du socket deconnecte
     * @returns {Object|null} : Les infos de la partie modifiee/supprimee, ou null
     */
    quitterPartie(socketId) {
        for (const id in this.parties) {
            const partie = this.parties[id];
            const indexJoueur = partie.joueurs.findIndex(j => j.id === socketId);

            if (indexJoueur !== -1) {
                const joueur = partie.joueurs[indexJoueur];
                
                if (partie.enCours) return { action: "en_cours", idPartie: id };

                if (joueur.isHost) {
                    delete this.parties[id];
                    return { action: "supprimee", idPartie: id };
                } else {


                    
                    partie.joueurs.splice(indexJoueur, 1);
                    return { action: "mise_a_jour", idPartie: id, partie: partie };
                }
            }
        }
        return null;
    }
}

module.exports = LobbyManager;