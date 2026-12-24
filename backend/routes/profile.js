const express = require("express")
const User = require("../models/user")
const auth = require("../middleware/auth")

const router = express.Router()

router.use(auth)

// Profil ma'lumotlarini olish

router.get("/", async function (req, res) {
    try {
        const user = await User.findOneAndUpdate(
            { telegramId: req.telegramId },
            {
                $set: {
                    firstName: req.user.first_name,
                    lastName: req.user.last_name || "",
                    username: req.user.username || "",
                    photoUrl: req.user.photo_url || ""
                }
            },
            {
                upsert: true,
                new: true,
                runValidators: true
            }
        )

        res.json(user)

    } catch (error) {
        res.status(500).json({
            message: "Server xatosi"
        })
    }
})

// Light va Dark rejimini saqlash

router.patch("/theme", async function (req, res) {
    try {
        const { theme } = req.body

        if (!["light", "dark"].includes(theme)) {
            return res.status(400).json({
                message: "Theme noto'g'ri"
            })
        }

        const user = await User.findOneAndUpdate(
            { telegramId: req.telegramId },
            {
                $set: { theme }
            },
            {
                upsert: true,
                new: true,
                runValidators: true
            }
        )

        res.json(user)

    } catch (error) {
        res.status(500).json({
            message: "Server xatosi"
        })
    }
})

module.exports = router