const express = require('express')
const {verifyAccessToken} = require('../Middleware/Auth.Middleware')
const {HistoryValidation,SendValidation} = require('../Middleware/Validate.Middleware')
const MessageController = require('../controller/Message.Controller')

const router = express.Router()


// router.post("/", verifyAccessToken,SendValidation,MessageController.SendMessages)
router.get("/:userId", verifyAccessToken, HistoryValidation, MessageController.GetMessages);

module.exports=router