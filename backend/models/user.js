const mongoose = require("mongoose")

const userSchema = new mongoose.Schema({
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