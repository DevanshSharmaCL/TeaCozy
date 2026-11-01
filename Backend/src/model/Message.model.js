const mongoose = require("mongoose");

const MessageSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ChatAuth",
      required: true,
    },
    receiver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ChatAuth",
      required: true,
    },
    text: { type: String, required: function () {
        return !this.isDeleted; // text is required, unless the message was deleted
      }, trim: true, maxlength: 1000 },
    editedAt: { type: Date, default: null },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }, // gives createdAt and updatedAt, which the 15-minute and 1-day rules will use
);

// makes loading a conversation fast
MessageSchema.index({ sender: 1, receiver: 1, createdAt: -1 });
MessageSchema.index({ receiver: 1, sender: 1, createdAt: -1 });

const MessageModel = mongoose.model("Message", MessageSchema);

module.exports = MessageModel;
