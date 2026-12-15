const mongoose = require('mongoose');



const counterSchema = new mongoose.Schema({
    _id: {
        type: String,
        required: true
    },
    sequence: {
        type: Number,
        default: 0,
        min: 0,
        required: true
    }
});



const SequenceCounter = mongoose.model('Counter', counterSchema);



module.exports = SequenceCounter;