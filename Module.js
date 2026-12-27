const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true }, // stored as bcrypt hash
  role: { type: String, enum: ["student", "admin"], default: "student" },
  college: { type: String, default: "" },
  phone: { type: String, default: "", trim: true },
}, { timestamps: true });

const eventSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  category: { type: String, enum: ["Hackathon", "College Fest"], required: true },
  venue: { type: String, required: true },
  timing: { type: String, required: true },
  prize: { type: String, required: true },
  maxSeats: { type: Number, default: 100 },
}, { timestamps: true });

const registrationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  event: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },
  phone: { type: String, required: true, trim: true },
  college: { type: String, required: true },
  teamName: { type: String, default: "Solo Participant" },
}, { timestamps: true });

// Prevent duplicate registration for the same event by the same user
registrationSchema.index({ user: 1, event: 1 }, { unique: true });

const User = mongoose.model("User", userSchema);
const Event = mongoose.model("Event", eventSchema);
const Registration = mongoose.model("Registration", registrationSchema);

module.exports = { User, Event, Registration };
