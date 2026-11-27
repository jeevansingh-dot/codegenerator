
import { BrowserRouter, Routes, Route } from "react-router-dom";

import Upload from "./pages/Upload";
import Questions from "./pages/Questions";
import Viva from "./pages/Viva";
import Report from "./pages/Report";

import PeerViva from "./pages/PeerViva";
import PeerVivaRoom from "./pages/PeerVivaRoom";
import PeerVivaResults from "./pages/PeerVivaResults";
import './App.css'; // Path sahi hona chahiye

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Main PDF Upload */}
        <Route path="/" element={<Upload />} />

        {/* Existing Viva Flow */}
        <Route
          path="/questions/:documentId"
          element={<Questions />}
        />

        <Route
          path="/viva/:documentId"
          element={<Viva />}
        />

        <Route
          path="/report/:documentId"
          element={<Report />}
        />

        {/* Peer Viva Home */}
        <Route
          path="/peer-viva"
          element={<PeerViva />}
        />

        {/* Support existing room URL */}
        <Route
          path="/peer-viva-room/:roomId"
          element={<PeerVivaRoom />}
        />

        {/* Final Results for /peer-viva-room/:roomId */}
        <Route
          path="/peer-viva-room/:roomId/results"
          element={<PeerVivaResults />}
        />

        {/* Also support the alternate URL pattern */}
        <Route
          path="/peer-viva/:roomId/results"
          element={<PeerVivaResults />}
        />

        <Route
          path="/peer-viva/:roomId"
          element={<PeerVivaRoom />}
        />

        {/* Unknown URL */}
        <Route
          path="*"
          element={
            <div style={{ padding: "40px", textAlign: "center" }}>
              <h2>404 - Page Not Found</h2>
              <p>Requested page ka route nahi mila.</p>
              <a href="/">Go to Home</a>
            </div>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;