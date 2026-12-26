require("dotenv").config();
const connectDB = require("./Mdb_connection");
const { Event } = require("./Module");

const EVENTS = [
  { name: "24-Hour Full-Stack Buildathon", category: "Hackathon", venue: "Main Auditorium, Block A", timing: "10:00 AM (Day 1) – 10:00 AM (Day 2)", prize: "₹25,000 Cash Pool + Internship Offers", maxSeats: 120 },
  { name: "AI & Machine Learning Sprint", category: "Hackathon", venue: "AI Innovation Lab, 3rd Floor", timing: "11:00 AM – 7:00 PM", prize: "₹15,000 + Cloud Credits", maxSeats: 80 },
  { name: "Cybersecurity CTF Challenge", category: "Hackathon", venue: "Network Security Center, Block C", timing: "12:00 PM – 6:00 PM", prize: "₹12,000 + Security Vouchers", maxSeats: 60 },
  { name: "UI/UX Product Design Jam", category: "Hackathon", venue: "Design Studio, Block B", timing: "10:30 AM – 4:30 PM", prize: "₹10,000 + Goodies", maxSeats: 60 },
  { name: "Battle of Bands (Music)", category: "College Fest", venue: "Open Air Amphitheatre", timing: "5:00 PM – 9:00 PM", prize: "₹20,000 + Trophy", maxSeats: 50 },
  { name: "RoboWars & Drone Race", category: "College Fest", venue: "Central Sports Ground", timing: "11:00 AM – 4:00 PM", prize: "₹18,000 + Robotics Kit", maxSeats: 40 },
  { name: "Street Dance Face-Off", category: "College Fest", venue: "Main Courtyard Stage", timing: "2:00 PM – 5:30 PM", prize: "₹12,000 + Certificates", maxSeats: 50 },
  { name: "Code & Quiz Arena", category: "College Fest", venue: "Seminar Hall 1", timing: "10:00 AM – 1:30 PM", prize: "₹8,000 + Medals", maxSeats: 100 },
];

(async () => {
  await connectDB();
  await Event.deleteMany({});
  await Event.insertMany(EVENTS);
  console.log("Events seeded!");
  process.exit(0);
})();
