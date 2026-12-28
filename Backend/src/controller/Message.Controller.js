const AuthModel = require("../model/Auth.model");
const MessageModel = require("../model/Message.model");

// const SendMessages = async (req, res) => {
//   const { receiverId, text } = req.body;

//   if (receiverId === req.user._id.toString()) {
//     return res.status(400).json({
//       message: "You Cannot msg Urself",
//     });
//   }

//   // we just want id reciver exist or not , and we dont want to get all the fields , we just want _id field for that we will use exist

//   const receiverExists = await AuthModel.exists({
//     _id: receiverId,
//   });
//   if (!receiverExists) {
//     return res.status(400).json({
//       message: "Receiver not found",
//     });
//   }

//   const Message = await MessageModel.create({
//     sender: req.user._id,
//     receiver: receiverId,
//     text,
//   });

//   res.status(201).json({
//     message: "Message sent",
//     data: Message,
//   });
// };

const GetMessages = async (req, res) => {
  const me = req.user._id;
  const other = req.params.userId;
  const limit = Math.max(1, Math.min(parseInt(req.query.limit, 10) || 30, 50));

  const filter = {
    $or: [
      { sender: me, receiver: other },
      { sender: other, receiver: me },
    ],
  };

  const messages = await MessageModel.find(filter)
    .sort({ createdAt: -1 })
    .limit(limit);

  res.status(200).json({ messages: messages.reverse() });
};

module.exports = { GetMessages };
