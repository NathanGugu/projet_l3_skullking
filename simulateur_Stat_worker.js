const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const { performance } = require('perf_hooks'); 
const os = require('os');

//force tous les setTimeout a 0
global.setTimeout = (fn, delay) => fn(); 
// ---------------------------------------

const Game = require('./src/Game');
const BotSimple = require('./src/Bots/BotSimple');
const BotMedium = require('./src/Bots/BotMedium');
const BotHard1 = require('./src/Bots/BotHard1');
const BotHard2 = require('./src/Bots/BotHard2');
const BotHard3 = require('./src/Bots/BotHard3');

const BotPIMC = require('./src/Bots/PIMC/BotPIMC');


const NB_GAMES = 50;

function createBots() {
    return [
        new BotSimple("simple"),
        new BotMedium("medium"),
        new BotHard1("hard1"),
        new BotHard2("hard2"),
        new BotHard3("hard3"),
        new BotPIMC("pimc"),


        //new BotHard3("hard31"),
        //new BotHard3("hard32"),
        //new BotHard3("hard33"),
        //new BotHard3("hard34"),
        //new BotPIMC("pimc"),
    ];
}

// MAIN THREAD
if (isMainThread) {
    const CPU_CORES = os.cpus().length;
    
    // On divise le travail
    const gamesPerWorker = Math.floor(NB_GAMES / CPU_CORES);
    const remainder = NB_GAMES % CPU_CORES; 

    async function lancerSimulationParallele() {
        console.log(`\n=== DEMARRAGE SIMULATION PARALLELE (${NB_GAMES} parties) ===`);
        console.log(`Cœurs utilisés : ${CPU_CORES}`);
        console.log("Calcul...\n");
        
        const start = performance.now(); // chrono start

        const workers = [];
        const stats = {};

        // Fonction pour lancer un "Worker"
        const lancerWorker = (nbParties) => {
            return new Promise((resolve, reject) => {
                const worker = new Worker(__filename, {
                    workerData: { nbParties: nbParties }
                });

                worker.on('message', (workerStats) => {
                    // Fusionner les résultats
                    for (const [botName, wins] of Object.entries(workerStats)) {
                        if (!stats[botName]) stats[botName] = 0;
                        stats[botName] += wins;
                    }
                    resolve();
                });

                worker.on('error', reject);
                worker.on('exit', (code) => {
                    if (code !== 0) reject(new Error(`Worker stopped with exit code ${code}`));
                });
            });
        };

        // Lancer les workers
        for (let i = 0; i < CPU_CORES; i++) {
            const count = (i === CPU_CORES - 1) ? gamesPerWorker + remainder : gamesPerWorker;
            if (count > 0) {
                workers.push(lancerWorker(count));
            }
        }

        // Attendre que tout le monde ait fini
        await Promise.all(workers);

        const end = performance.now(); // chrono end
        const durationMs = end - start;
        const durationSec = durationMs / 1000;
        const speed = (NB_GAMES / durationSec).toFixed(0);

        console.log("\n=== RESULTATS ===");
        console.log(`Temps total : ${durationSec.toFixed(3)} secondes`);
        console.log(`Vitesse     : ${speed} parties/seconde`);
        console.log("-----------------------------");
        
        const results = Object.keys(stats).map(nom => {
            const victoires = stats[nom];
            const pourcentage = ((victoires / NB_GAMES) * 100).toFixed(1) + "%";
            return { 
                Bot: nom, 
                Victoires: victoires, 
                "Win Rate": pourcentage 
            };
        });
        
        results.sort((a,b) => b.Victoires - a.Victoires);
        console.table(results);
    }

    lancerSimulationParallele().catch(console.error);
}

// WORKER THREAD
else {
    function muteConsole() {
        console.log = function() {};
    }
    
    muteConsole();

    const mockIo = {
        to: () => ({ emit: () => {} })  // io.to("partie_id").emit("message", data)
    };

    class SimGame extends Game {
        constructor(io, idPartie, callback) {
            super(io, idPartie);
            this.callback = callback;
        }

        async enregistrerStats() {} //Mute la fonction d'enregistrement des stats pour éviter les I/O inutiles

        terminerPartie() {
            super.terminerPartie();
            this.joueurs.sort((a, b) => b.score - a.score);
            this.callback(this.joueurs[0].pseudo);
        }
    }

    async function lancerSimulationLocale() {
        const nbParties = workerData.nbParties;
        const localStats = {};  // { "NomDuBot": Victoires }
        const promises = [];

        for (let i = 0; i < nbParties; i++) {
            const p = new Promise((callback) => {
                const jeu = new SimGame(mockIo, `w-${i}`, callback);
                const bots = createBots();
                bots.forEach(b => jeu.joueurs.push(b));
                jeu.demarrer();
            }).then(winnerName => {
                if (!localStats[winnerName]) localStats[winnerName] = 0;
                localStats[winnerName]++;
            });
            promises.push(p);
        }

        await Promise.all(promises);

        parentPort.postMessage(localStats);
    }

    lancerSimulationLocale();
}
