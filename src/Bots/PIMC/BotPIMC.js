/**
 * BotPIMC.js
 * Perfect Information Monte Carlo (PIMC)
 *
 * Le bot PIMC simule un jeu a information imparfaite :
 *   1 : Simule des mondes possibles (distribution des cartes inconnues)
 *   2 : Pour chaque monde, simuler le jeu avec information parfaite
 *   3 : Choisir l'action qui performe le mieux en moyenne
 */

const BotPlayer     = require('../../BotPlayer');
const PIMCSimulator = require('./PIMCSimulator');
const Deck          = require('../../Deck');

//
const NB_SIMULATIONS   = 60;   // Mondes simuls
const NB_PROJECTIONS   = 3;    // Simulations par monde //Projection

/*
    -> NB_SIMULATIONS = nombre de distributions de cartes differentes 
        -> NB_SIMULATIONS eleve = + il couvre de differentes distribution des cartes adverses
        Exemple :   M1 = J1 a SkullKing & Jaune7, J2 a Pirate & Jaune8, J3 a Tigresse & Jaune9
                    M2 = J1 a SkullKing & Rouge7, J2 a Pirate & Rouge8, J3 a Tigresse & Rouge9
                    M3 ...

    -> NB_PROJECTIONS = nombre de fin de partie simulees pour chaque distribution de cartes (NB_SIMULATIONS)
        Exemple :   M1 + P1 = J1 joue SkullKing, J2 joue Pirate, J3 joue Tigresse   -> Fin de partie simulee -> Score pour chaque joueur
                    M1 + P2 = J1 joue Jaune7,    J2 joue Jaune8, J3 joue Jaune9     -> Fin de partie simulee -> Score pour chaque joueur
*/

class BotPIMC extends BotPlayer {
    constructor(nom) {
        super(nom + " (PIMC)");

        this.cartesJouees      = new Map();
        this.joueursInfo       = [];
        this.toutesCartesJouees = [];
    }

    recevoirInfo(type, data) {
        super.recevoirInfo(type, data);

        switch (type) {
            case 'nouvelle_manche':
                this.cartesJouees.clear();
                this.toutesCartesJouees = [];
                break;

            case 'info_paris':
                this.joueursInfo = data.paris.map(p => ({
                    id:         p.id,
                    pseudo:     p.pseudo,
                    pari:       p.pari,
                    plisGagnes: 0
                }));
                break;

            case 'carte_jouee':
                this.cartesJouees.set(data.carte.id, data.carte);
                this.toutesCartesJouees.push({
                    joueur: data.joueur,
                    carte:  data.carte
                });
                break;

            case 'pli_termine':
                if (data.gagnant && this.joueursInfo.length > 0) {
                    const gagnant = this.joueursInfo.find(j => j.id === data.gagnant);
                    if (gagnant) gagnant.plisGagnes++;
                }
                break;

        }


    }

    //---------------------------------------------------- PARI ----------------------------------------------------

    // Pari (choisirPari()) :
    choisirPari() {
        let potentiel = 0;

        for (const carte of this.main) {
            switch (carte.type) {
                case 'SKULLKING': potentiel += 1.0;  break;
                case 'PIRATE':    potentiel += 0.85; break;
                case 'TIGRESSE':  potentiel += 0.75; break;
                case 'SIRENE':    potentiel += 0.8;  break;
                case 'FUITE':     break;
                default:
                    if (carte.color === 'NOIR') {
                        if      (carte.value >= 12) potentiel += 0.8;
                        else if (carte.value >= 8)  potentiel += 0.5;
                        else                        potentiel += 0.2;
                    } else {
                        if      (carte.value === 14) potentiel += 0.5;
                        else if (carte.value === 13) potentiel += 0.35;
                        else if (carte.value >= 10)  potentiel += 0.15;
                    }
            }
        }

        return Math.min(Math.round(potentiel), this.manche);
    }



    //---------------------------------------------------- PLI ----------------------------------------------------

    /* Pli (choisirCarte()) :
     * PIMC : ChoisirCarte => Simuler des mondes possibles => Evaluer chaque carte dans chaque monde => Choisir la meilleure en moyenne
     */

    choisirCarte(plateau) {
        const cartesValides = this.cartesEstValide(plateau);

        const veutGagner = this.plisGagnes < this.pari;

        if (cartesValides.length === 1) {
            return this.finalCarte(cartesValides[0], veutGagner);
        }



        // Eval chaque carte valide -> ( PIMC )
        let meilleurCarte = cartesValides[0];
        let meilleurScore  = -Infinity;


        for (const carte of cartesValides) {
            const score = this.evaluerCarte(carte, plateau);

            if (score > meilleurScore) {
                meilleurScore  = score;
                meilleurCarte = carte;
            }
        }

        return this.finalCarte(meilleurCarte, veutGagner);
    }

    /**
     * PIMC : Score moyen obtenu en jouant cette carte : -> sur N mondes × M tentative.
     */
    evaluerCarte(carte, plateau) {
        let scoreTotal = 0;

        for (let i = 0; i < NB_SIMULATIONS; i++) {
            const monde = this.genererMonde(plateau);


            for (let j = 0; j < NB_PROJECTIONS; j++) {
                scoreTotal += this.simulerMonde(monde, carte, plateau);
            }
        }


        return scoreTotal / (NB_SIMULATIONS * NB_PROJECTIONS);
    }


    //PIMC : Generer un monde possible (distribution des cartes inconnues dans les mains adverses)
    genererMonde(plateau) {
        const cartesDisponibles = this.getCartesRestantes();
        BotPIMC.melanger(cartesDisponibles);

        const joueurs = [];
        let i = 0;

        for (const info of this.joueursInfo) {
            const joueurSimule = {
                id:          info.id,
                pseudo:      info.pseudo,
                pari:        info.pari,
                plisGagnes:  info.plisGagnes,
                bonusManche: 0,
                main:        []
            };

            if (info.id === this.id) {
                // main BOTPIMC (connue)
                joueurSimule.main = this.main.map(c => ({ ...c }));

            } else {
                // Adversaire : nbr de cartes restantes en main
                const cartesJouees = this.toutesCartesJouees
                    .filter(cj => cj.joueur === info.pseudo).length;
                const nbCartes = this.manche - cartesJouees;

                for (let k = 0; k < nbCartes && i < cartesDisponibles.length; k++) {
                    joueurSimule.main.push({ ...cartesDisponibles[i++] });
                }
            }

            joueurs.push(joueurSimule);
        }

        return joueurs;
    }

    /**
     * PIMC : Cartes restantes possibles
     */
    getCartesRestantes() {
        const pool = Deck.genererListeCartes(false); // false = !piquant

        // Retirer les cartes connues (notre main + cartes jouees dans la manche)
        const connues = [
            ...this.main,
            ...this.toutesCartesJouees.map(c => c.carte)
        ];

        for (const connue of connues) {
            const idx = pool.findIndex(c =>
                c.type  === connue.type &&
                c.color === connue.color &&
                c.value === connue.value
            );
            if (idx !== -1) pool.splice(idx, 1);
        }

        return pool;
    }

    //---------------------------------------------------- SIMULATION ----------------------------------------------------

    /**
     *
     */
    simulerMonde(joueursSimules, carteAJouer, plateauActuel) {
        const monIndex = joueursSimules.findIndex(j => j.id === this.id);

        // Historique Plateau + notre carte jouee
        const nouveauPlateau = plateauActuel.map(p => ({
            id: p.id, pseudo: p.pseudo, carte: { ...p.carte }
        }));

        nouveauPlateau.push({
            id:     this.id,
            pseudo: this.pseudo,
            carte:  this.finalCarte({ ...carteAJouer }, this.plisGagnes < this.pari)
        });

        // Clone mains
        const joueursClones = joueursSimules.map(j => ({
            ...j,
            main: j.main.filter(c => c.id !== carteAJouer.id)
        }));

        const prochainIndex = (monIndex + 1) % joueursClones.length;

        const sim = new PIMCSimulator(
            joueursClones,
            prochainIndex,
            nouveauPlateau,
            this.manche
        );

        return sim.simulerJusquaFinManche(this.id);
    }


    finalCarte(carteChoisie, veutGagner) {
        const c = { ...carteChoisie };
        if (c.type === 'TIGRESSE') {
            c.type = veutGagner ? 'PIRATE' : 'FUITE';
        }
        return c;
    }

    /** Algo : Fisher-Yates https://fr.wikipedia.org/wiki/M%C3%A9lange_de_Fisher-Yates */
    static melanger(arr) {
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
    }
}

module.exports = BotPIMC;
