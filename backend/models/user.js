const mongoose = require("mongoose")

const userSchema = new mongoose.Schema({

    expenseCategoryList: {
        type: [String],
        default: undefined
    },

    incomeCategories: {
        type: [String],
        default: []
    },

    incomeCategoryList: {
        type: [String],
        default: undefined
    },

    telegramId: {
        type: String,
        required: true,
        unique: true
    },
    incomeCategoryList: {
        type: [String],
        default: undefined
    },
    telegramId: {
        type: String,
        required: true,
        unique: true
    },

    firstName: String,

    lastName: String,

    username: String,

    photoUrl: String,

    theme: {
        type: String,
        enum: ["light", "dark"],
        default: "dark"
    }

}, { timestamps: true })

module.exports = mongoose.model("User", userSchema)