const Game = require('./src/Game');
const BotSimple = require('./src/Bots/BotSimple');
const BotMedium = require('./src/Bots/BotMedium');
const BotHard1 = require('./src/Bots/BotHard1');
const BotHard2 = require('./src/Bots/BotHard2');
const BotHard3 = require('./src/Bots/BotHard3');



// Mock IO
const mockIo = {
    to: () => ({ emit: () => {} })  // io.to("partie_id").emit("message", data)
};

async function lancerMatch() {
    const jeu = new Game(mockIo, "simulation-1");

    /*
    jeu.joueurs.push(new BotSimple("Sim"));
    jeu.joueurs.push(new BotMedium("Med"));
    */

    jeu.joueurs.push(new BotSimple("Sim"));
    jeu.joueurs.push(new BotMedium("Med"));
    jeu.joueurs.push(new BotHard1("Hard1"));
    jeu.joueurs.push(new BotHard2("Hard2"));
    jeu.joueurs.push(new BotHard3("Hard3"));

    console.log("test...");
    await jeu.demarrer(); //

}

lancerMatch();