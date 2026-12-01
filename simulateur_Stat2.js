const { performance } = require('perf_hooks');  // chrono // https://nodejs.org/api/perf_hooks.html

const Game = require('./src/Game');
const BotSimple = require('./src/Bots/BotSimple');
const BotMedium = require('./src/Bots/BotMedium');
const BotHard1 = require('./src/Bots/BotHard1');
const BotHard2 = require('./src/Bots/BotHard2');
const BotHard3 = require('./src/Bots/BotHard3');

const NB_GAMES = 10000;

function createBots() {
    return [
        new BotSimple("simple"),
        new BotMedium("medium"),
        new BotHard1("hard1"),
        new BotHard2("hard2"),
        new BotHard3("hard3"),
    ];

    /* 
    return [
        new BotSimple("simple"),
        new BotMedium("medium"),
        new BotHard1("hard1"),
        new BotHard2("hard2"),
    ];
    */

    /*
    return [
        new BotHard1("hard1a"),
        new BotHard1("hard1b"),
    ];*/

    /*
    return [
        new BotHard2("hard2"),
    ];*/

    
}

//------------------------

const newLog = console.log;
function muteConsole() {
    console.log = function() {};
}
function unmuteConsole() {
    console.log = newLog;
}

class SimGame extends Game {
    constructor(io, idPartie, resolveCallback) {
        super(io, idPartie);
        this.resolveCallback = resolveCallback;
    }

        async enregistrerStats() {} //Mute la fonction d'enregistrement des stats pour éviter les I/O inutiles

    terminerPartie() {
        super.terminerPartie();
        this.resolveCallback(this.joueurs);
    }
}

//------------------------

// Mock IO
const mockIo = {
    to: () => ({ emit: () => {} })  // io.to("partie_id").emit("message", data)
};

async function lancerOneGame(gameId) {
    return new Promise((resolve) => {
        const jeu = new SimGame(mockIo, `sim-${gameId}`, resolve);
        const bots = createBots();
        bots.forEach(b => jeu.joueurs.push(b));
        jeu.demarrer();
    });
}


async function lancerSimulationParallele() {
    unmuteConsole();
    console.log(`\n=== DEMARRAGE SIMULATION (${NB_GAMES} parties) ===`);
    //console.log("Bots : " + createBots().map(b => b.pseudo).join(", "));
    console.log("Calcul...\n");

    const stats = {};  // { "NomDuBot": Victoires }
    
    muteConsole();

    const start = performance.now(); // chrono start

    const promises = [];
    for (let i = 1; i <= NB_GAMES; i++) {
        //if (i % 50 === 0) newLog(`Progress ${i}/${NB_GAMES}`);
        const p = lancerOneGame(i).then(joueursFinaux => {
            //if (i % 50 === 0) newLog(`Progress ${i}/${NB_GAMES}`);
            
            //if (i % 100 === 0) process.stdout.write("."); 

            // Statistiques
            joueursFinaux.sort((a, b) => b.score - a.score);
            const gagnant = joueursFinaux[0];
            const nomGagnant = gagnant.pseudo; 
            if (!stats[nomGagnant]) stats[nomGagnant] = 0;
            stats[nomGagnant]++;

        });
        promises.push(p);
    }
    
    await Promise.all(promises); //https://developer.mozilla.org/fr/docs/Web/JavaScript/Reference/Global_Objects/Promise/all

    const end = performance.now(); // chrono end
    const durationMs = end - start;
    const durationSec = durationMs / 1000;
    const speed = (NB_GAMES / durationSec).toFixed(0);

    unmuteConsole();
    console.log("\n\n=== RESULTATS ===");
    console.log(`Temps total : ${durationSec.toFixed(3)} secondes`);
    console.log(`Vitesse     : ${speed} parties/seconde`);
    console.log("-----------------------------");

    const results = Object.keys(stats).map(nom => {
        const victoires = stats[nom];
        const pourcentage = ((victoires / NB_GAMES) * 100).toFixed(1) + "%";
        return { Bot: nom, Victoires: victoires, "Win Rate": pourcentage };
    });
    
    // Sort
    results.sort((a,b) => b.Victoires - a.Victoires);

    console.table(results);
}

lancerSimulationParallele();