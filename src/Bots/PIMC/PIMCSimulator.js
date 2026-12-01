/**
 * PIMCSimulator.js
 * Simulateur PIMC
 * 
 */

const GameRules = require('../../GameRules');

class PIMCSimulator {

    /**
     * @param {Array} joueurs
     * @param {number} indexJoueurActuel
     * @param {Array} plateau
     * @param {number} manche
     */
    constructor(joueurs, indexJoueurCourant, plateau, manche) {
        this.joueurs = joueurs.map(j => ({
            id:          j.id,
            pseudo:      j.pseudo,
            main:        j.main.map(c => ({ ...c })),
            pari:        j.pari,
            plisGagnes:  j.plisGagnes,
            bonusManche: j.bonusManche || 0
        }));


        this.indexJoueurCourant = indexJoueurCourant;
        this.plateau = plateau.map(p => ({
            id:     p.id,
            pseudo: p.pseudo,
            carte:  { ...p.carte }

        }));


        this.manche       = manche;
        this.allieManche  = null;
        this.butinManche  = null;
    }


    /**
     * Simule le reste de la manche
     * @param {string} joueurCibleId
     * @returns {number}
     */
    simulerJusquaFinManche(joueurCibleId) {
        //
        this.completerPli();
        this.appliquerResolution();

        let securite = 0;
        while (this.joueurs[0].main.length > 0 && securite++ < 20) {
            this.simulerUnPli();
        }



        // SCORE FINAL
        this.calculerScores();

        const cible = this.joueurs.find(j => j.id === joueurCibleId);

        return cible ? cible.scoreSimule : 0;
    }




    //----------------------------

    completerPli() {
        while (this.plateau.length < this.joueurs.length) {
            const joueur = this.joueurs[this.indexJoueurCourant];
            const carte = this.choisirCarte(joueur);
            if (!carte) break;

            this.retirerDeLaMain(joueur, carte);
            this.plateau.push({ id: joueur.id, pseudo: joueur.pseudo, carte });
            this.indexJoueurCourant = (this.indexJoueurCourant + 1) % this.joueurs.length;
        }
    }


    simulerUnPli() {
        this.plateau = [];
        for (let i = 0; i < this.joueurs.length; i++) {
            const joueur = this.joueurs[this.indexJoueurCourant];
            const carte = this.choisirCarte(joueur);
            if (!carte) continue;

            this.retirerDeLaMain(joueur, carte);
            this.plateau.push({ id: joueur.id, pseudo: joueur.pseudo, carte });
            this.indexJoueurCourant = (this.indexJoueurCourant + 1) % this.joueurs.length;
        }
        this.appliquerResolution();
    }


    appliquerResolution() {
        if (this.plateau.length === 0) return;

        const resultat = GameRules.resoudrePli(this.plateau);


        if (resultat.pliDetruit) {
            if (resultat.krakenJoueurId) {
                this.indexJoueurCourant = this.joueurs.findIndex(j => j.id === resultat.krakenJoueurId);
            }

            return;
        }

        if (resultat.gagnantId) {
            const gagnant = this.joueurs.find(j => j.id === resultat.gagnantId);
            if (gagnant) {
                gagnant.bonusManche += resultat.bonusPli;
                gagnant.plisGagnes++;
            }


            if (resultat.butinJoueurId) {
                this.butinManche = resultat.butinJoueurId;
                this.allieManche = resultat.allieId;
           
            }


            this.indexJoueurCourant = this.joueurs.findIndex(j => j.id === resultat.gagnantId);
        }
    }



    calculerScores() {
        const resultats = GameRules.calculerScoresManche(this.joueurs, this.manche);

        for (const { id, points } of resultats) {
            const j = this.joueurs.find(x => x.id === id);
            if (j) j.scoreSimule = points;
        }



        let parieAllie = false;
        let parieButin = false;

        for (const j of this.joueurs) {
            if (this.allieManche && j.id === this.allieManche && j.pari === j.plisGagnes) {
                parieAllie = true;
            }

            if (this.butinManche && j.id === this.butinManche && j.pari === j.plisGagnes) {
                parieButin = true;

            }
        }



        if (parieAllie && parieButin) {
            const allie = this.joueurs.find(j => j.id === this.allieManche);
            const butin = this.joueurs.find(j => j.id === this.butinManche);
            if (allie) allie.scoreSimule += 20;
            if (butin) butin.scoreSimule += 20;
        }
    }


    /**
     * Pli (choisirCarte()) :
     *   - if veut gagner, joue la plus petite carte qui peut gagner
     *   - if veut perdre, joue la plus forte carte qui perd : eco faibles
     */
    choisirCarte(joueur) {
        const cartesValides = GameRules.getCartesValides(joueur.main, this.plateau);
        if (cartesValides.length === 0) return null;

        const veutGagner = joueur.plisGagnes < joueur.pari;

        if (cartesValides.length === 1) return this.finalCarte(cartesValides[0], veutGagner);

        const puissanceMax = this.getPuissanceMaxPlateau(this.plateau);

        if (veutGagner) {
            // Plus petite carte qui peut gagner
            let meilleureCarte = null;
            for (const c of cartesValides) {
                const p = this.calculerPuissance(c, true);
                if (p > puissanceMax) {
                    if (!meilleureCarte || p < this.calculerPuissance(meilleureCarte, true)) meilleureCarte = c;
                }
            }
            return this.finalCarte(meilleureCarte || cartesValides[Math.floor(Math.random() * cartesValides.length)], veutGagner);
        } else {
            // Plus forte carte qui perd
            let pireCarte = null;
            for (const c of cartesValides) {
                const p = this.calculerPuissance(c, false);
                if (p < puissanceMax) {
                    if (!pireCarte || p > this.calculerPuissance(pireCarte, false)) pireCarte = c;
                }
            }
            return this.finalCarte(pireCarte || cartesValides[Math.floor(Math.random() * cartesValides.length)], veutGagner);
        }
    }



    finalCarte(carteChoisie, veutGagner) {
        const c = { ...carteChoisie };
        if (c.type === 'TIGRESSE') {
            c.type = veutGagner ? 'PIRATE' : 'FUITE';
        }
        return c;
    }



    /** Retire une carte de la main du joueur. */
    retirerDeLaMain(joueur, carte) {
        const idx = joueur.main.findIndex(c => c.id === carte.id);
        if (idx !== -1) joueur.main.splice(idx, 1);
    }

    //---------------------------------------------------- PUISSANCE ----------------------------------------------------

    calculerPuissance(carte, veutGagner = true) {
        const couleur = GameRules.getCouleurDemandee(this.plateau);
        return GameRules.calculerPuissance(carte, veutGagner, couleur);
    }

    getPuissanceMaxPlateau(plateau) {
        if (!plateau || plateau.length === 0) return 0;
        return Math.max(...plateau.map(p => this.calculerPuissance(p.carte, true)));
    }
}


module.exports = PIMCSimulator;
