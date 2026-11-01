const mongoose = require("mongoose");

const AuthSchema = new mongoose.Schema({
  UserName: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },

  Email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },

  Password: {
    type: String,
    required: true,
    trim: true,
  },

  refreshToken: {
    type: String,
    default: null,
    select: false,
  },

  DisplayName: {
    type: String,
    trim: true,
    maxlength: 30,
  },

  ProfilePic: {
    url: { type: String, default: process.env.DEFAULT_PROFILE_PIC },
    fileId: { type: String, default: null }, // null means "using the default pic"
  },
});

const AuthModel = mongoose.model("ChatAuth", AuthSchema);

module.exports = AuthModel;
