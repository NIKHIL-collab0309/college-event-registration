const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer");

dotenv.config();
const connectDB = require("./Mdb_connection");
const { User, Event, Registration } = require("./Module.js");

connectDB();

const app = express();
app.use(cors());
app.use(express.json());

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD,
  },
});

// Middleware: verify JWT token
function protect(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Not authorized. Please log in." });
  }
  try {
    const token = authHeader.split(" ")[1];
    req.user = jwt.verify(token, process.env.JWT_SECRET); // { id, role, email }
    next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired token." });
  }
}

// Middleware: admin check
function adminOnly(req, res, next) {
  if (req.user.role !== "admin") {
    return res.status(403).json({ message: "Admin access required." });
  }
  next();
}

// --- AUTH ---
app.post("/register", async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;
    if (!name || !email || !password || !phone || password.length < 6) {
      return res.status(400).json({ message: "Valid name, email, phone, and password (6+ chars) required." });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(400).json({ message: "Email is already registered." });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await User.create({ name, email, password: hashedPassword, phone });

    try {
      await transporter.sendMail({
        from: process.env.EMAIL_USER,
        to: email,
        subject: "Welcome to TechFest & Hackathon 2026",
        text: `Hello ${name},\n\nYour student account (${email}) has been created successfully! Log in to the portal to register for events.\n\nBest regards,\nOrganizing Committee`,
      });
    } catch (mailErr) {
      console.log("Email skipped:", mailErr.message);
    }

    res.status(201).json({ message: "Account created! Please log in." });
  } catch (err) {
    res.status(500).json({ message: "Registration failed", error: err.message });
  }
});

app.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email?.toLowerCase() });
    if (!user) return res.status(401).json({ message: "Invalid Email ID or Password" });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ message: "Invalid Email ID or Password" });

    const token = jwt.sign(
      { id: user._id, role: user.role, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.status(200).json({
      message: "Login successful!",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        college: user.college,
        phone: user.phone,
      },
    });
  } catch (err) {
    res.status(500).json({ message: "Login failed", error: err.message });
  }
});

// --- EVENTS (Public Read, Admin CRUD) ---
app.get("/events", async (req, res) => {
  try {
    const events = await Event.find().sort({ category: 1, name: 1 });
    res.json(events);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch events", error: err.message });
  }
});

app.post("/events", protect, adminOnly, async (req, res) => {
  try {
    const event = await Event.create(req.body);
    res.status(201).json(event);
  } catch (err) {
    res.status(400).json({ message: "Could not create event", error: err.message });
  }
});

app.put("/events/:id", protect, adminOnly, async (req, res) => {
  try {
    const event = await Event.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!event) return res.status(404).json({ message: "Event not found" });
    res.json(event);
  } catch (err) {
    res.status(400).json({ message: "Could not update event", error: err.message });
  }
});

app.delete("/events/:id", protect, adminOnly, async (req, res) => {
  try {
    const event = await Event.findByIdAndDelete(req.params.id);
    if (!event) return res.status(404).json({ message: "Event not found" });
    res.json({ message: "Event deleted" });
  } catch (err) {
    res.status(400).json({ message: "Could not delete event", error: err.message });
  }
});

// --- REGISTRATIONS ---
app.post("/registrations", protect, async (req, res) => {
  try {
    const { eventId, college, teamName, phone } = req.body;
    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: "Event not found" });

    const count = await Registration.countDocuments({ event: eventId });
    if (count >= event.maxSeats) {
      return res.status(400).json({ message: "This event is full." });
    }

    const user = await User.findById(req.user.id);
    const finalPhone = phone?.trim() || user?.phone || "";
    if (!finalPhone) {
      return res.status(400).json({ message: "Phone number is required." });
    }

    const registration = await Registration.create({
      user: req.user.id,
      event: eventId,
      college,
      phone: finalPhone,
      teamName: teamName?.trim() || "Solo Participant",
    });

    await User.findByIdAndUpdate(req.user.id, { college, phone: finalPhone });
    const populated = await registration.populate("event");

    try {
      await transporter.sendMail({
        from: process.env.EMAIL_USER,
        to: req.user.email,
        subject: `Entry Pass Confirmed: ${event.name}`,
        text: `Your registration for ${event.name} (${event.category}) is confirmed!\n\nPass ID: ${registration._id}\nVenue: ${event.venue}\nTiming: ${event.timing}\nTeam: ${registration.teamName}\nCollege: ${college}`,
      });
    } catch (mailErr) {
      console.log("Pass email skipped:", mailErr.message);
    }

    res.status(201).json({ message: "Registration confirmed!", registration: populated });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ message: "You are already registered for this event." });
    }
    res.status(500).json({ message: "Booking failed", error: err.message });
  }
});

app.get("/registrations/me", protect, async (req, res) => {
  try {
    const myRegs = await Registration.find({ user: req.user.id }).populate("event");
    res.json(myRegs);
  } catch (err) {
    res.status(500).json({ message: "Could not load passes", error: err.message });
  }
});

app.get("/registrations", protect, adminOnly, async (req, res) => {
  try {
    const allRegs = await Registration.find()
      .populate("user", "name email")
      .populate("event", "name category");
    res.json(allRegs);
  } catch (err) {
    res.status(500).json({ message: "Could not load registrations", error: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
