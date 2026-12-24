const mongoose = require("mongoose")

const limitSchema = new mongoose.Schema({
    telegramId: {
        type: String,
        required: true,
        unique: true
    },

    monthlyLimit: {
        type: Number,
        default: 0,
        min: 0
    }

}, { timestamps: true })

module.exports = mongoose.model("Limit", limitSchema)