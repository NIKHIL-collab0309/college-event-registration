import { useState, useEffect } from "react";
import "./App.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:3000";

function App() {
  // Auth states
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [user, setUser] = useState(null);

  // Events & Student booking states
  const [events, setEvents] = useState([]);
  const [category, setCategory] = useState("Hackathon");
  const [selectedEventId, setSelectedEventId] = useState("");
  const [college, setCollege] = useState("");
  const [teamName, setTeamName] = useState("");
  const [bookingMessage, setBookingMessage] = useState("");
  const [myPasses, setMyPasses] = useState([]);

  // Admin Dashboard states
  const [adminTab, setAdminTab] = useState("events"); // "events" | "registrations"
  const [allRegs, setAllRegs] = useState([]);
  const [regFilterEvent, setRegFilterEvent] = useState("ALL");
  const [adminMsg, setAdminMsg] = useState("");
  const [newEvent, setNewEvent] = useState({
    name: "",
    category: "Hackathon",
    venue: "",
    timing: "",
    prize: "",
    maxSeats: 100,
  });

  // Load live events from MongoDB
  async function loadEvents() {
    try {
      const res = await fetch(`${API}/events`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setEvents(data);
        const first = data.find((ev) => ev.category === category) || data[0];
        if (first && !selectedEventId) setSelectedEventId(first._id);
      }
    } catch {
      console.log("Could not load events from backend.");
    }
  }

  useEffect(() => {
    loadEvents();
  }, []);

  const filteredEvents = events.filter((ev) => ev.category === category);
  const currentEventInfo =
    filteredEvents.find((ev) => ev._id === selectedEventId) || filteredEvents[0];

  function handleCategoryChange(newCategory) {
    setCategory(newCategory);
    const first = events.find((ev) => ev.category === newCategory);
    setSelectedEventId(first ? first._id : "");
    setBookingMessage("");
  }

  async function loadMyPasses(token) {
    try {
      const res = await fetch(`${API}/registrations/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (Array.isArray(data)) setMyPasses(data);
    } catch {
      console.log("Could not load passes.");
    }
  }

  async function loadAllRegistrations(token) {
    try {
      const res = await fetch(`${API}/registrations`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (Array.isArray(data)) setAllRegs(data);
    } catch {
      console.log("Could not load registrations.");
    }
  }

  // REGISTER OR LOGIN
  async function handleAuthSubmit(e) {
    e.preventDefault();
    setStatusMessage("Connecting to server...");

    const endpoint = isLogin ? `${API}/login` : `${API}/register`;
    const payload = isLogin ? { email, password } : { name, email, password, phone };

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        setStatusMessage(`❌ ${data.message || data.error}`);
        return;
      }

      if (isLogin) {
        localStorage.setItem("token", data.token);
        setUser(data.user);
        setCollege(data.user.college || "");
        setPhone(data.user.phone || "");
        setStatusMessage("");
        setBookingMessage("");
        setAdminMsg("");
        if (data.user.role === "admin") {
          loadAllRegistrations(data.token);
        } else {
          loadMyPasses(data.token);
        }
      } else {
        setStatusMessage(`✅ ${data.message}`);
        setIsLogin(true);
        setPassword("");
      }
    } catch {
      setStatusMessage("❌ Backend offline. Run npm start in the root folder first.");
    }
  }

  // STUDENT: BOOK AN EVENT
  async function handleEventBooking(e) {
    e.preventDefault();
    if (!currentEventInfo) return;
    setBookingMessage("Confirming your registration...");

    const token = localStorage.getItem("token");

    try {
      const response = await fetch(`${API}/registrations`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          eventId: currentEventInfo._id,
          college,
          teamName,
          phone,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setBookingMessage(`❌ ${data.message}`);
        return;
      }

      setBookingMessage("✅ Pass confirmed! Check your email for details.");
      setTeamName("");
      loadMyPasses(token);
    } catch {
      setBookingMessage("❌ Failed to register for event.");
    }
  }

  // ADMIN: CREATE EVENT
  async function handleCreateEvent(e) {
    e.preventDefault();
    setAdminMsg("Creating event...");
    const token = localStorage.getItem("token");

    try {
      const res = await fetch(`${API}/events`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...newEvent,
          maxSeats: Number(newEvent.maxSeats) || 100,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminMsg(`❌ ${data.message}`);
        return;
      }
      setAdminMsg(`✅ Added "${data.name}"`);
      setNewEvent({
        name: "",
        category: "Hackathon",
        venue: "",
        timing: "",
        prize: "",
        maxSeats: 100,
      });
      loadEvents();
    } catch {
      setAdminMsg("❌ Failed to create event.");
    }
  }

  // ADMIN: DELETE EVENT
  async function handleDeleteEvent(eventId, eventName) {
    const token = localStorage.getItem("token");
    try {
      const res = await fetch(`${API}/events/${eventId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        setAdminMsg("❌ Could not delete event.");
        return;
      }
      setAdminMsg(`🗑️ Deleted "${eventName}"`);
      loadEvents();
    } catch {
      setAdminMsg("❌ Failed to delete event.");
    }
  }

  // ADMIN: EXPORT REGISTRATIONS TO CSV
  function handleExportCSV() {
    const rows = allRegs.filter((r) =>
      regFilterEvent === "ALL" ? true : r.event?._id === regFilterEvent
    );
    const headers = ["Student Name", "Email", "Phone", "College", "Event", "Category", "Team"];
    const csvLines = [
      headers.join(","),
      ...rows.map((r) =>
        [
          r.user?.name || "",
          r.user?.email || "",
          r.phone || r.user?.phone || "",
          r.college || "",
          r.event?.name || "",
          r.event?.category || "",
          r.teamName || "",
        ]
          .map((val) => `"${String(val).replace(/"/g, '""')}"`)
          .join(",")
      ),
    ];

    const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "event_registrations.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  function handleLogout() {
    localStorage.removeItem("token");
    setUser(null);
    setMyPasses([]);
    setAllRegs([]);
    setEmail("");
    setPassword("");
    setStatusMessage("");
    setBookingMessage("");
    setAdminMsg("");
  }

  // =========================================================
  // ADMIN DASHBOARD
  // =========================================================
  if (user && user.role === "admin") {
    const visibleRegs = allRegs.filter((r) =>
      regFilterEvent === "ALL" ? true : r.event?._id === regFilterEvent
    );

    return (
      <div className="portal-card" style={{ maxWidth: "780px" }}>
        <div className="header-block">
          <span className="portal-badge">Admin Dashboard • {user.name}</span>
          <h1>Event Control Panel</h1>
          <p className="subtitle">
            {events.length} Events • {allRegs.length} Total Registrations
          </p>
        </div>

        {/* Admin Tabs */}
        <div className="category-tabs" style={{ marginBottom: "18px" }}>
          <button
            type="button"
            className={`category-btn ${adminTab === "events" ? "active" : ""}`}
            onClick={() => setAdminTab("events")}
          >
            Manage Events
          </button>
          <button
            type="button"
            className={`category-btn ${adminTab === "registrations" ? "active" : ""}`}
            onClick={() => {
              setAdminTab("registrations");
              loadAllRegistrations(localStorage.getItem("token"));
            }}
          >
            Registrations ({allRegs.length})
          </button>
        </div>

        {adminMsg && <p className="status-msg" style={{ marginBottom: "14px" }}>{adminMsg}</p>}

        {adminTab === "events" ? (
          <>
            <form onSubmit={handleCreateEvent} style={{ marginBottom: "22px" }}>
              <div className="form-group">
                <label>Event Name:</label>
                <input
                  type="text"
                  placeholder="e.g., Cloud & DevOps Sprint"
                  value={newEvent.name}
                  onChange={(e) => setNewEvent({ ...newEvent, name: e.target.value })}
                  required
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <div className="form-group">
                  <label>Category:</label>
                  <select
                    value={newEvent.category}
                    onChange={(e) => setNewEvent({ ...newEvent, category: e.target.value })}
                  >
                    <option value="Hackathon">Hackathon</option>
                    <option value="College Fest">College Fest</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Max Seats:</label>
                  <input
                    type="number"
                    min="1"
                    value={newEvent.maxSeats}
                    onChange={(e) => setNewEvent({ ...newEvent, maxSeats: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Venue:</label>
                <input
                  type="text"
                  placeholder="e.g., Seminar Hall 2"
                  value={newEvent.venue}
                  onChange={(e) => setNewEvent({ ...newEvent, venue: e.target.value })}
                  required
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <div className="form-group">
                  <label>Timing:</label>
                  <input
                    type="text"
                    placeholder="e.g., 10:00 AM – 4:00 PM"
                    value={newEvent.timing}
                    onChange={(e) => setNewEvent({ ...newEvent, timing: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Prize / Rewards:</label>
                  <input
                    type="text"
                    placeholder="e.g., ₹10,000 + Certificates"
                    value={newEvent.prize}
                    onChange={(e) => setNewEvent({ ...newEvent, prize: e.target.value })}
                    required
                  />
                </div>
              </div>

              <button type="submit" className="primary-btn">
                + Add Event
              </button>
            </form>

            {/* Existing Events List */}
            <div style={{ textAlign: "left" }}>
              <h3 style={{ margin: "0 0 10px 0", fontSize: "1rem" }}>Live Events</h3>
              {events.map((ev) => (
                <div
                  key={ev._id}
                  className="pass-box"
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "12px",
                    marginBottom: "8px",
                    gap: "12px",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: "600", color: "#fff" }}>{ev.name}</div>
                    <div style={{ fontSize: "0.82rem", color: "#cbd5e1" }}>
                      {ev.category} • {ev.venue} • Max {ev.maxSeats} seats
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteEvent(ev._id, ev.name)}
                    style={{
                      background: "rgba(239,68,68,0.2)",
                      color: "#f87171",
                      border: "1px solid rgba(239,68,68,0.4)",
                      borderRadius: "6px",
                      padding: "6px 10px",
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "10px",
                marginBottom: "14px",
              }}
            >
              <select
                value={regFilterEvent}
                onChange={(e) => setRegFilterEvent(e.target.value)}
                style={{ flex: 1 }}
              >
                <option value="ALL">All Events ({allRegs.length})</option>
                {events.map((ev) => (
                  <option key={ev._id} value={ev._id}>
                    {ev.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="primary-btn"
                style={{ width: "auto", padding: "10px 16px", marginTop: 0 }}
                onClick={handleExportCSV}
              >
                Export CSV
              </button>
            </div>

            {visibleRegs.length === 0 ? (
              <p className="subtitle">No registrations found for this selection.</p>
            ) : (
              <div style={{ overflowX: "auto", textAlign: "left" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.2)", color: "#94a3b8" }}>
                      <th style={{ padding: "8px" }}>Student</th>
                      <th style={{ padding: "8px" }}>Email</th>
                      <th style={{ padding: "8px" }}>Phone</th>
                      <th style={{ padding: "8px" }}>College</th>
                      <th style={{ padding: "8px" }}>Event</th>
                      <th style={{ padding: "8px" }}>Team</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRegs.map((r) => (
                      <tr
                        key={r._id}
                        style={{ borderBottom: "1px solid rgba(255,255,255,0.08)", color: "#e2e8f0" }}
                      >
                        <td style={{ padding: "8px" }}>{r.user?.name}</td>
                        <td style={{ padding: "8px" }}>{r.user?.email}</td>
                        <td style={{ padding: "8px" }}>{r.phone || r.user?.phone || "-"}</td>
                        <td style={{ padding: "8px" }}>{r.college}</td>
                        <td style={{ padding: "8px" }}>{r.event?.name}</td>
                        <td style={{ padding: "8px" }}>{r.teamName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        <button type="button" className="logout-btn" onClick={handleLogout}>
          Logout
        </button>
      </div>
    );
  }

  // =========================================================
  // STUDENT HUB
  // =========================================================
  if (user) {
    return (
      <div className="portal-card" style={{ maxWidth: "520px" }}>
        <div className="header-block">
          <span className="portal-badge">Welcome, {user.name}</span>
          <h1>Campus Fest & Hackathon Hub</h1>
          <p className="subtitle">Register for one or more events below</p>
        </div>

        <form onSubmit={handleEventBooking}>
          <div className="form-group">
            <label>1. Choose Event Category:</label>
            <div className="category-tabs">
              <button
                type="button"
                className={`category-btn ${category === "Hackathon" ? "active" : ""}`}
                onClick={() => handleCategoryChange("Hackathon")}
              >
                💻 Hackathon
              </button>
              <button
                type="button"
                className={`category-btn ${category === "College Fest" ? "active" : ""}`}
                onClick={() => handleCategoryChange("College Fest")}
              >
                🎭 College Fest
              </button>
            </div>
          </div>

          <div className="form-group">
            <label>2. Select Specific Event:</label>
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
            >
              {filteredEvents.map((ev) => (
                <option key={ev._id} value={ev._id}>
                  {ev.name}
                </option>
              ))}
            </select>
          </div>

          {currentEventInfo && (
            <div className="pass-box" style={{ marginTop: "2px", padding: "14px" }}>
              <div className="pass-row">
                <span className="pass-label">📍 Venue</span>
                <span className="pass-value">{currentEventInfo.venue}</span>
              </div>
              <div className="pass-row">
                <span className="pass-label">⏰ Timing</span>
                <span className="pass-value">{currentEventInfo.timing}</span>
              </div>
              <div className="pass-row" style={{ marginBottom: 0 }}>
                <span className="pass-label">🏆 Rewards</span>
                <span className="pass-value">{currentEventInfo.prize}</span>
              </div>
            </div>
          )}

          <div className="form-group">
            <label>3. College / Institution Name:</label>
            <input
              type="text"
              placeholder="e.g., ABES Engineering College"
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>4. Team Name (Optional):</label>
            <input
              type="text"
              placeholder="Leave blank if participating solo"
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
            />
          </div>

          <button type="submit" className="primary-btn">
            Confirm & Generate Entry Pass
          </button>

          {bookingMessage && <p className="status-msg">{bookingMessage}</p>}
        </form>

        {myPasses.length > 0 && (
          <div style={{ marginTop: "22px", textAlign: "left" }}>
            <h3 style={{ margin: "0 0 10px 0", fontSize: "1rem" }}>
              My Registered Passes ({myPasses.length})
            </h3>
            {myPasses.map((reg) => (
              <div
                key={reg._id}
                className="pass-box"
                style={{ padding: "12px", marginBottom: "10px" }}
              >
                <div className="pass-row">
                  <span className="pass-label">Event</span>
                  <span className="pass-value">{reg.event?.name}</span>
                </div>
                <div className="pass-row">
                  <span className="pass-label">Venue</span>
                  <span className="pass-value">{reg.event?.venue}</span>
                </div>
                <div className="pass-row" style={{ marginBottom: 0 }}>
                  <span className="pass-label">Team</span>
                  <span className="pass-value">{reg.teamName}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        <button type="button" className="logout-btn" onClick={handleLogout}>
          Logout
        </button>
      </div>
    );
  }

  // =========================================================
  // LOGIN & REGISTER
  // =========================================================
  return (
    <div className="portal-card">
      <div className="header-block">
        <span className="portal-badge">TechFest & Hackathon 2026</span>
        <h1>{isLogin ? "Student Login" : "Create Student ID"}</h1>
        <p className="subtitle">
          {isLogin
            ? "Login with your registered Email ID & Password"
            : "Register your Student ID to access Fest & Hackathon events"}
        </p>
      </div>

      <form onSubmit={handleAuthSubmit}>
        {!isLogin && (
          <>
          <div className="form-group">
            <label>Full Name:</label>
            <input
              type="text"
              placeholder="Enter your full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
                <label>Phone Number:</label>
                <input
                  type="tel"
                  placeholder="Enter 10-digit phone number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  pattern="[0-9]{10}"
                  required
                />
              </div>
              </>
        )}

        <div className="form-group">
          <label>Student Email ID:</label>
          <input
            type="email"
            placeholder="Enter your email ID"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label>Password:</label>
          <input
            type="password"
            placeholder="Create or enter password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        <button type="submit" className="primary-btn">
          {isLogin ? "Login to Portal" : "Register Student ID"}
        </button>
      </form>

      {statusMessage && <p className="status-msg">{statusMessage}</p>}

      <p className="switch-text">
        {isLogin ? "Don't have a Student ID? " : "Already have an account? "}
        <span
          className="switch-link"
          onClick={() => {
            setIsLogin(!isLogin);
            setStatusMessage("");
          }}
        >
          {isLogin ? "Register here" : "Login here"}
        </span>
      </p>
    </div>
  );
}

export default App;
