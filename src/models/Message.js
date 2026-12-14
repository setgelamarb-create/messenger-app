import mongoose from "mongoose";

const MessageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: String,
      required: true,
      default: "conv-1",
      index: true,
    },
    sender: {
      type: String,
      enum: ["me", "friend"],
      default: "me",
    },
    senderName: {
      type: String,
      default: "You",
    },
    text: {
      type: String,
      default: "",
      trim: true,
    },
    mediaUrl: {
      type: String,
      default: "",
    },
    mediaType: {
      type: String,
      enum: ["", "image", "video"],
      default: "",
    },
    mediaName: {
      type: String,
      default: "",
    },
    reactions: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.models.Message ||
  mongoose.model("Message", MessageSchema);