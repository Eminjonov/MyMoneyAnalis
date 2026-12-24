const mongoose = require("mongoose")

const transactionSchema = new mongoose.Schema({
    telegramId: {
        type: String,
        required: true,
        index: true
    },

    type: {
        type: String,
        enum: ["income", "expense"],
        required: true
    },

    amount: {
        type: Number,
        required: true,
        min: 1
    },

    category: String,

    name: String,

    date: {
        type: Date,
        default: Date.now
    }

}, { timestamps: true })

module.exports = mongoose.model(
    "Transaction",
    transactionSchema
)