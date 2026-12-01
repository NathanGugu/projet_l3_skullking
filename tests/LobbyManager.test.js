// https://jestjs.io/

const LobbyManager = require('../src/LobbyManager');

describe('Tests : LobbyManager', () => {
    let manager;

    beforeEach(() => {
        manager = new LobbyManager();
    });

    test('creerPartie', () => {
        //creerPartie(pseudoCreateur, idSocketCreateur, nbJoueursTotal)
        const partie = manager.creerPartie("pseudo0", "sock0", 4);

        expect(partie).toBeDefined();
        expect(partie.joueurs.length).toBe(1);
        expect(partie.joueurs[0].pseudo).toBe("pseudo0");
        expect(partie.joueurs[0].isHost).toBe(true);
        expect(partie.nbJoueursTotal).toBe(4);
    });

    test('creerPartie:2player-min', () => {
        const partie = manager.creerPartie("pseudo0", "sock0", 1);
        expect(partie.nbJoueursTotal).toBe(2);
    });

    test('getListeParties', () => {
        //vide au debut
        expect(manager.getListeParties().length).toBe(0);

        manager.creerPartie("pseudo0", "sock0", 4);
        const liste = manager.getListeParties();
        expect(liste.length).toBe(1);
        expect(liste[0].createur).toBe("pseudo0");
    });
    
    test('getListeParties:ne-pas-lister-si-pleines', () => {
        const partie = manager.creerPartie("pseudo0", "sock0", 2);
        
        partie.joueurs.push({ pseudo: "pseudo1", id: "sock2" }); // 2e joueur
        // (2/2) -> elle ne doit plus apparaitre
        const liste = manager.getListeParties();
        expect(liste.length).toBe(0);
    });
});