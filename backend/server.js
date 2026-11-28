const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const dotenv = require("dotenv");
dotenv.config();
const k = process.env.GEMINI_API_KEY || "";
console.log("KEY CHECK:", k.slice(0, 6), "len:", k.length);
const app = express();

// ===============================
// MIDDLEWARES (Dynamic CORS for all Vercel & Local origins)
// ===============================
app.use(
  cors({
    origin: function (origin, callback) {
      // Postman ya non-browser tools ke liye jinka origin nahi hota
      if (!origin) return callback(null, true);
      
      const isLocal = origin.startsWith("http://localhost") || origin.startsWith("http://127.0.0.1");
      const isVercel = origin.endsWith(".vercel.app");

      if (isLocal || isVercel || origin === process.env.CLIENT_URL) {
        return callback(null, true);
      }
      
      return callback(new Error("CORS policy violation: This origin is not allowed."), false);
    },
    methods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS"
    ],
    allowedHeaders: [
      "Content-Type",
      "Authorization"
    ],
    credentials: true
  })
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// ===============================
// ROUTES IMPORTS
// ===============================
const pdfRoutes = require("./routes/pdfRoutes");
const questionRoutes = require("./routes/questionRoutes");
const evaluationRoutes = require("./routes/evaluationRoutes");
const vectorRoutes = require("./routes/vectorRoutes");
const peerVivaRoutes = require("./routes/peerVivaRoutes");

// ===============================
// ROUTE ENDPOINTS
// ===============================
app.use("/api/peer-viva", peerVivaRoutes);
app.use("/api/pdf", pdfRoutes);
app.use("/api/questions", questionRoutes);
app.use("/api/evaluation", evaluationRoutes);
app.use("/api/vector", vectorRoutes);

// ===============================
// HEALTH CHECK
// ===============================
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "AI PDF Viva Backend Running"
  });
});

// ===============================
// 404 HANDLER
// ===============================
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
    path: req.originalUrl
  });
});

// ===============================
// GLOBAL ERROR HANDLER
// ===============================
app.use((err, req, res, next) => {
  console.error("Global Error:", err.stack || err.message);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || "Internal Server Error"
  });
});

// ===============================
// DATABASE & SERVER STARTUP
// ===============================
const MONGO_URI = process.env.MONGO_URI;
const PORT = process.env.PORT || 5000;

if (!MONGO_URI) {
  console.error("FATAL ERROR: MONGO_URI is missing in .env");
  process.exit(1);
}

mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log("MongoDB Connected Successfully");
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on http://localhost:${PORT}`);
      console.log("CORS configured dynamically for Vercel & local frontend.");
    });
  })
  .catch((error) => {
    console.error("MongoDB Connection Error:", error.message);
    process.exit(1);
  });