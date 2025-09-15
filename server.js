require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const User = require("./models/User");

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors()); // allow requests (for hackathon allow all). I can restrict later
app.use(express.json()); // parse JSON bodies

// Connect to MongoDB Atlas
mongoose
  .connect(process.env.MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => console.log("✅ Connected to MongoDB"))
  .catch((err) => {
    console.error("MongoDB connection error:", err);
    process.exit(1);
  });

// ROUTES - basic user CRUD + signup/login

// Health
app.get("/", (req, res) => res.json({ ok: true, message: "Backend is live" }));

// SIGNUP - create user
app.post("/api/signup", async (req, res) => {
  try {
    const { username, phone, email, password, age, gender, grade } = req.body;
    if (!username || !phone || !password)
      return res
        .status(400)
        .json({ message: "username, mobile number, password required" });

    //check duplicates
    const existing = await User.findOne({ $or: [{ phone }, { username }] });
    if (existing)
      return res
        .status(400)
        .json({ message: "Mobile number or username already in use" });

    const user = await User.create({
      username,
      phone,
      email,
      password,
      age,
      gender,
      grade,
    });

    // remove password before returning
    const obj = user.toObject();
    delete obj.password;
    res.status(201).json({ message: "Signup success", user: obj });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// LOGIN - and check credentials(kinda necessary data)
app.post("/api/login", async (req, res) => {
  try {
    const { phone, password } = req.body;
    if (!phone || !password)
      return res
        .status(400)
        .json({ message: "mobile number and password required" });

    const user = await User.findOne({ phone });
    if (!user) return res.status(404).json({ message: "User not found" });

    const match = await user.comparePassword(password);
    if (!match) return res.status(401).json({ message: "Invalid credentials" });

    const obj = user.toObject();
    delete obj.password;
    res.json({ message: "Login success", user: obj });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// READ all users (for admin/dev)
app.get("/api/users", async (req, res) => {
  const users = await User.find().select("-password");
  res.json(users);
});

// READ one user
app.get("/api/users/:id", async (req, res) => {
  try {
    const u = await User.findById(req.params.id).select("-password");
    if (!u) return res.status(404).json({ message: "User not found" });
    res.json(u);
  } catch (err) {
    res.status(400).json({ message: "Invalid id" });
  }
});

// UPDATE (partial) - patch fields like age, gender, grade, username
app.patch("/api/users/:id", async (req, res) => {
  try {
    const updates = req.body;
    // prevent password updates here (or allow with hashing logic)
    if (updates.password) delete updates.password;
    const u = await User.findByIdAndUpdate(req.params.id, updates, {
      new: true,
    }).select("-password");
    if (!u) return res.status(404).json({ message: "User not found" });
    res.json({ message: "Updated", user: u });
  } catch (err) {
    res.status(400).json({ message: "Invalid id" });
  }
});

// DELETE user
app.delete("/api/users/:id", async (req, res) => {
  try {
    const u = await User.findByIdAndDelete(req.params.id);
    if (!u) return res.status(404).json({ message: "User not found" });
    res.json({ message: "Deleted", userId: req.params.id });
  } catch (err) {
    res.status(400).json({ message: "Invalid id" });
  }
});

app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
