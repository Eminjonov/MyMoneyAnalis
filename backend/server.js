require("dotenv").config()

const express = require("express")
const mongoose = require("mongoose")
const cors = require("cors")
const User = require("./models/user")
const Transaction = require("./models/transaction")
const Goal = require("./models/goal")
const Limit = require("./models/limit")
const auth = require("./middleware/auth")
const transactionRoutes = require("./routes/transactions")
const goalRoutes = require("./routes/goals")
const limitRoutes = require("./routes/limits")
const profileRoutes = require("./routes/profile")
const migrationRoutes = require("./routes/migration")

const app = express()

app.use(cors())
app.use(express.json())
app.use("/api/transactions", transactionRoutes)
app.use("/api/goals", goalRoutes)
app.use("/api/limits", limitRoutes)
app.use("/api/profile", profileRoutes)
app.use("/api/migrate", migrationRoutes)

app.get("/", function (req, res) {
    res.send("MyMoneyAnalis API ishlayapti!")
})

// app.get("/api/profile", auth, async function (req, res) {
//     try {
//         const user = await User.findOneAndUpdate(
//             { telegramId: req.telegramId },
//             {
//                 $set: {
//                     firstName: req.user.first_name,
//                     lastName: req.user.last_name,
//                     username: req.user.username,
//                     photoUrl: req.user.photo_url
//                 }
//             },
//             {
//                 upsert: true,
//                 new: true,
//                 runValidators: true
//             }
//         )

//         res.json(user)

//     } catch (error) {
//         res.status(500).json({
//             message: "Server xatosi"
//         })
//     }
// })

mongoose.connect(process.env.MONGO_URI)
    .then(function () {
        console.log("MongoDB ulandi!")

        app.listen(process.env.PORT, function () {
            console.log("Server 5000-portda ishlayapti!")
        })
    })
    .catch(function (error) {
        console.log(error)
    })