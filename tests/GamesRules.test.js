const GameRules = require('../src/GameRules');

describe('GameRules - Règles de Skull King', () => {
    
    // ------------------------------------------------ //
    describe('calculerPuissance()', () => {
        it('devrait donner 900 pour le Skull King', () => {
            const carte = { type: 'SKULLKING' };
            expect(GameRules.calculerPuissance(carte)).toBe(900);
        });

        it('devrait calculer correctement la puissance des cartes NOIR', () => {
            const carte = { type: 'NOMBRE', color: 'NOIR', value: 14 };
            expect(GameRules.calculerPuissance(carte)).toBe(214);
        });

        it('devrait donner 0 pour une FUITE', () => {
            const carte = { type: 'FUITE' };
            expect(GameRules.calculerPuissance(carte)).toBe(0);
        });
    });

    // ------------------------------------------------ //
    describe('getCouleurDemandee()', () => {
        it('devrait retourner la couleur de la première carte', () => {
            const plateau = [
                { carte: { type: 'NOMBRE', color: 'ROUGE', value: 5 } },
                { carte: { type: 'NOMBRE', color: 'BLEU', value: 10 } }
            ];
            expect(GameRules.getCouleurDemandee(plateau)).toBe('ROUGE');
        });

        it('devrait ignorer les FUITES au début du pli', () => {
            const plateau = [
                { carte: { type: 'FUITE' } },
                { carte: { type: 'NOMBRE', color: 'JAUNE', value: 3 } }
            ];
            expect(GameRules.getCouleurDemandee(plateau)).toBe('JAUNE');
        });
    });

    // ------------------------------------------------ //
    describe('coupEstValide()', () => {
        const main = [
            { type: 'NOMBRE', color: 'ROUGE', value: 5 },
            { type: 'NOMBRE', color: 'BLEU', value: 2 },
            { type: 'PIRATE' }
        ];

        it('devrait refuser une autre couleur si le joueur possède la couleur demandée', () => {
            const plateau = [{ carte: { type: 'NOMBRE', color: 'ROUGE', value: 10 } }];
            const carteAJouer = { type: 'NOMBRE', color: 'BLEU', value: 2 };
            expect(GameRules.coupEstValide(main, carteAJouer, plateau)).toBe(false);
        });

        it('devrait autoriser une carte spéciale même si le joueur a la couleur demandée', () => {
            const plateau = [{ carte: { type: 'NOMBRE', color: 'ROUGE', value: 10 } }];
            const carteAJouer = { type: 'PIRATE' };
            expect(GameRules.coupEstValide(main, carteAJouer, plateau)).toBe(true);
        });
    });

    // ------------------------------------------------ //
    describe('calculerScoresManche()', () => {
        it('devrait calculer les points d\'un pari réussi (> 0)', () => {
            const joueurs = [{ id: 'j1', pari: 2, plisGagnes: 2, bonusManche: 10 }];
            const scores = GameRules.calculerScoresManche(joueurs, 5);
            // 2 plis réussis = 40 pts + 10 de bonus = 50
            expect(scores[0].points).toBe(50);
        });

        it('devrait calculer les points d\'un pari raté (> 0)', () => {
            const joueurs = [{ id: 'j2', pari: 3, plisGagnes: 1, bonusManche: 0 }];
            const scores = GameRules.calculerScoresManche(joueurs, 5);
            // Différence de 2 plis * -10 = -20
            expect(scores[0].points).toBe(-20);
        });

        it('devrait calculer le bonus spécial pour un pari de 0 pli réussi', () => {
            const joueurs = [{ id: 'j3', pari: 0, plisGagnes: 0, bonusManche: 0 }];
            const scores = GameRules.calculerScoresManche(joueurs, 4);
            // Manche 4 * 10 = 40
            expect(scores[0].points).toBe(40);
        });
    });

    // ------------------------------------------------ //
        //Ordre des verifications :     
        // Kraken/Baleine d'abord (priorite maximale)
        // Sirene avce un Skullking et peu importe les autres
        // SKULLKING sans Sirene
        // Pirate sans SKULLKING
        // SIRENE sans Pirate ni Skullking
    describe('resoudrePli() - Hiérarchie des personnages', () => {

        it('Cas 1 : Le Kraken doit détruire le pli et annuler le gagnant', () => {
            const plateau = [
                { id: 'j1', carte: { type: 'PIRATE' } },
                { id: 'j2', carte: { type: 'KRAKEN' } },
                { id: 'j3', carte: { type: 'SKULLKING' } }
            ];
            const resultat = GameRules.resoudrePli(plateau);
            expect(resultat.pliDetruit).toBe(true);
            expect(resultat.gagnantId).toBeNull();
            expect(resultat.krakenJoueurId).toBe('j2');
        });
        it('Cas 1 : La Baleine doit annuler les cartes spéciales et faire gagner le plus haut chiffre', () => {
            const plateau = [
                { id: 'j1', carte: { type: 'SKULLKING' } },
                { id: 'j2', carte: { type: 'BALEINE' } },
                { id: 'j3', carte: { type: 'NOMBRE', color: 'BLEU', value: 8 } },
                { id: 'j4', carte: { type: 'NOMBRE', color: 'ROUGE', value: 7 } }
            ];
            const resultat = GameRules.resoudrePli(plateau);
            expect(resultat.gagnantId).toBe('j3');
        });

        it('Cas 2 : Sirène + Skull King + Pirate -> La Sirène l\'emporte', () => {
            const plateau = [
                { id: 'j1', carte: { type: 'PIRATE' } },
                { id: 'j2', carte: { type: 'SKULLKING' } },
                { id: 'j3', carte: { type: 'SIRENE' } }
            ];
            const resultat = GameRules.resoudrePli(plateau);
            
            expect(resultat.gagnantId).toBe('j3');
            expect(resultat.bonusPli).toBe(40);
        });

        it('Cas 3 : Skull King + Pirates (sans Sirène) -> Le Skull King l\'emporte', () => {
            const plateau = [
                { id: 'j1', carte: { type: 'PIRATE' } },
                { id: 'j2', carte: { type: 'NOMBRE', color: 'JAUNE', value: 10 } },
                { id: 'j3', carte: { type: 'SKULLKING' } },
                { id: 'j4', carte: { type: 'PIRATE' } }
            ];
            const resultat = GameRules.resoudrePli(plateau);
            
            expect(resultat.gagnantId).toBe('j3');
            expect(resultat.bonusPli).toBe(60);
        });

        it('Cas 4 : Pirate + Sirènes (sans Skull King) -> Le Pirate l\'emporte ', () => {
            const plateau = [
                { id: 'j1', carte: { type: 'SIRENE' } },
                { id: 'j2', carte: { type: 'PIRATE' } },
                { id: 'j3', carte: { type: 'SIRENE' } }
            ];
            const resultat = GameRules.resoudrePli(plateau);
            
            // C'est le premier Pirate joué qui gagne
            expect(resultat.gagnantId).toBe('j2'); 
            expect(resultat.bonusPli).toBe(40);
        });

        it('Cas 5 : Sirène seule (sans Pirate ni Skull King) -> La Sirène l\'emporte sur les cartes classiques', () => {
            const plateau = [
                { id: 'j1', carte: { type: 'NOMBRE', color: 'NOIR', value: 12 } },
                { id: 'j2', carte: { type: 'NOMBRE', color: 'ROUGE', value: 6 } },
                { id: 'j3', carte: { type: 'SIRENE' } }
            ];
            const resultat = GameRules.resoudrePli(plateau);
            
            expect(resultat.gagnantId).toBe('j3');
            expect(resultat.bonusPli).toBe(0);
        });

        it('Cas 6 : Plusieurs Pirates (sans Skull King) -> Le premier Pirate joué l\'emporte', () => {
            const plateau = [
                { id: 'j1', carte: { type: 'NOMBRE', color: 'JAUNE', value: 12 } },
                { id: 'j2', carte: { type: 'PIRATE' } },
                { id: 'j3', carte: { type: 'PIRATE' } }
            ];
            const resultat = GameRules.resoudrePli(plateau);
            
            expect(resultat.gagnantId).toBe('j2');
            expect(resultat.bonusPli).toBe(0);
        });

        it('Cas 7 : Une carte NOIR doit battre la couleur demandée même si sa valeur est inférieure', () => {
            const plateau = [
                { id: 'j1', carte: { type: 'NOMBRE', color: 'JAUNE', value: 14 } },
                { id: 'j2', carte: { type: 'NOMBRE', color: 'NOIR', value: 1 } },
                { id: 'j3', carte: { type: 'NOMBRE', color: 'JAUNE', value: 14 } }
            ];
            const resultat = GameRules.resoudrePli(plateau);
            expect(resultat.gagnantId).toBe('j2');
        });

        it('Cas 8 : La carte BUTIN doit créer une alliance entre son poseur et le gagnant', () => {
            const plateau = [
                { id: 'j1', carte: { type: 'BUTIN' } },
                { id: 'j2', carte: { type: 'NOMBRE', color: 'ROUGE', value: 10 } },
                { id: 'j3', carte: { type: 'PIRATE' } }
            ];
            const resultat = GameRules.resoudrePli(plateau);
            expect(resultat.gagnantId).toBe('j3');
            expect(resultat.butinJoueurId).toBe('j1');
            expect(resultat.allieId).toBe('j3');
        });

    });

    // ------------------------------------------------ //
    describe('resoudrePli() - Points Bonus', () => {
        
        it('La Sirène doit battre le Skull King et donner 40 points', () => {
            const plateau = [
                { id: 'j1', carte: { type: 'SKULLKING' } },
                { id: 'j2', carte: { type: 'SIRENE' } },
                { id: 'j3', carte: { type: 'NOMBRE', color: 'NOIR', value: 3 } }
            ];
            const resultat = GameRules.resoudrePli(plateau);
            expect(resultat.gagnantId).toBe('j2');
            expect(resultat.bonusPli).toBe(40);
        });

        it('Le Skull King doit battre les Pirates et donner 30 points par Pirate', () => {
            const plateau = [
                { id: 'j1', carte: { type: 'PIRATE' } },
                { id: 'j2', carte: { type: 'NOMBRE', color: 'ROUGE', value: 9 } },
                { id: 'j3', carte: { type: 'SKULLKING' } },
                { id: 'j4', carte: { type: 'PIRATE' } }
            ];
            const resultat = GameRules.resoudrePli(plateau);
            expect(resultat.gagnantId).toBe('j3');
            expect(resultat.bonusPli).toBe(60);
        });
        
        it('Le pirate doit battre les Sirènes et donner 20 points par Sirène', () => {
            const plateau = [
                { id: 'j1', carte: { type: 'SIRENE' } },
                { id: 'j2', carte: { type: 'PIRATE' } },
                { id: 'j3', carte: { type: 'SIRENE' } }
            ];
            const resultat = GameRules.resoudrePli(plateau);
            
            expect(resultat.gagnantId).toBe('j2'); 
            expect(resultat.bonusPli).toBe(40);
        });
        it('Bonus des 14 : Un 14 Classique donne 10 pts, un 14 Noir donne 20 pts', () => {
            const plateau = [
                { id: 'j1', carte: { type: 'NOMBRE', color: 'BLEU', value: 14 } },
                { id: 'j2', carte: { type: 'NOMBRE', color: 'NOIR', value: 14 } }
            ];
            const resultat = GameRules.resoudrePli(plateau);

            expect(resultat.gagnantId).toBe('j2');
            expect(resultat.bonusPli).toBe(30);
        });
    });
});