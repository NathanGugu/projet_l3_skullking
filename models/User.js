const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    pseudo: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    scoreMax: { type: Number, default: 0 },
    partiesJouees: { type: Number, default: 0 },
    NBVictoires: { type: Number, default: 0 },
    NBDefaites: { type: Number, default: 0 }
});

module.exports = mongoose.model('User', userSchema);