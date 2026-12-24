const mongoose = require("mongoose")

const goalSchema = new mongoose.Schema({
    telegramId: {
        type: String,
        required: true,
        index: true
    },

    name: {
        type: String,
        required: true
    },

    target: {
        type: Number,
        required: true,
        min: 1
    },

    saved: {
        type: Number,
        default: 0,
        min: 0
    }

}, { timestamps: true })

module.exports = mongoose.model("Goal", goalSchema)