
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  getVivaHistory,
  deleteVivaSession,
  clearVivaHistory,
} from "../utils/vivaHistory";

function History() {
  const [sessions, setSessions] = useState([]);

  useEffect(() => {
    setSessions(getVivaHistory());
  }, []);

  const handleDelete = (sessionId) => {
    if (!window.confirm("Delete this viva session from history?")) {
      return;
    }

    setSessions(deleteVivaSession(sessionId));
  };

  const handleClearAll = () => {
    if (!sessions.length) return;

    if (!window.confirm("Delete all viva history? This cannot be undone.")) {
      return;
    }

    clearVivaHistory();
    setSessions([]);
  };

  const totalSessions = sessions.length;

  const averageScore = totalSessions
    ? (
        sessions.reduce(
          (sum, session) => sum + (Number(session.score) || 0),
          0
        ) / totalSessions
      ).toFixed(1)
    : "0.0";

  const formatDate = (date) => {
    if (!date) return "Date unavailable";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "Date unavailable";
    }

    return parsedDate.toLocaleString();
  };

  const styles = {
    page: {
      minHeight: "100vh",
      padding: "32px 18px",
      background: "#f4f7fb",
      color: "#172033",
      fontFamily: "Arial, sans-serif",
    },
    container: {
      maxWidth: "1050px",
      margin: "0 auto",
    },
    header: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      flexWrap: "wrap",
      gap: "16px",
      marginBottom: "26px",
    },
    button: {
      border: "none",
      borderRadius: "8px",
      padding: "11px 16px",
      cursor: "pointer",
      fontWeight: "bold",
      textDecoration: "none",
      display: "inline-block",
    },
    stats: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
      gap: "16px",
      marginBottom: "28px",
    },
    card: {
      background: "#ffffff",
      padding: "22px",
      borderRadius: "14px",
      boxShadow: "0 3px 14px rgba(0,0,0,0.05)",
    },
    session: {
      background: "#ffffff",
      padding: "22px",
      borderRadius: "14px",
      marginBottom: "15px",
      boxShadow: "0 3px 14px rgba(0,0,0,0.05)",
    },
    muted: {
      color: "#687386",
      fontSize: "14px",
      lineHeight: 1.7,
    },
  };

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <header style={styles.header}>
          <div>
            <h1 style={{ margin: "0 0 8px" }}>Viva Session History</h1>
            <p style={styles.muted}>
              Review your previous AI Viva and Peer Viva sessions.
            </p>
          </div>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <Link
              to="/upload"
              style={{
                ...styles.button,
                background: "#2563eb",
                color: "#ffffff",
              }}
            >
              + New Viva
            </Link>

            <Link
              to="/"
              style={{
                ...styles.button,
                background: "#e2e8f0",
                color: "#172033",
              }}
            >
              Home
            </Link>
          </div>
        </header>

        <div style={styles.stats}>
          <div style={styles.card}>
            <p style={styles.muted}>Total Sessions</p>
            <h2>{totalSessions}</h2>
          </div>

          <div style={styles.card}>
            <p style={styles.muted}>Average Score</p>
            <h2>{averageScore}</h2>
          </div>

          <div style={styles.card}>
            <p style={styles.muted}>AI Viva Sessions</p>
            <h2>
              {sessions.filter(
                (session) => session.sessionType === "AI Viva"
              ).length}
            </h2>
          </div>

          <div style={styles.card}>
            <p style={styles.muted}>Peer Viva Sessions</p>
            <h2>
              {sessions.filter(
                (session) => session.sessionType === "Peer Viva"
              ).length}
            </h2>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap",
            marginBottom: "18px",
          }}
        >
          <h2>Previous Sessions</h2>

          <button
            onClick={handleClearAll}
            disabled={!sessions.length}
            style={{
              ...styles.button,
              background: sessions.length ? "#fee2e2" : "#e5e7eb",
              color: sessions.length ? "#b91c1c" : "#6b7280",
              cursor: sessions.length ? "pointer" : "not-allowed",
            }}
          >
            Clear All History
          </button>
        </div>

        {!sessions.length ? (
          <div style={{ ...styles.card, textAlign: "center", padding: "45px 20px" }}>
            <h2>No Viva History Yet</h2>
            <p style={styles.muted}>
              Completed sessions will appear here after they are connected
              to the history system.
            </p>

            <Link
              to="/upload"
              style={{
                ...styles.button,
                background: "#2563eb",
                color: "#ffffff",
              }}
            >
              Start a Viva
            </Link>
          </div>
        ) : (
          sessions.map((session) => (
            <div key={session.id} style={styles.session}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "15px",
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <h3 style={{ margin: "0 0 8px" }}>
                    {session.fileName || "Untitled Document"}
                  </h3>

                  <p style={styles.muted}>
                    {session.sessionType || "AI Viva"} ·{" "}
                    {session.questionType || "Mixed Questions"}
                  </p>

                  <p style={styles.muted}>
                    Completed: {formatDate(session.completedAt)}
                  </p>

                  <p style={styles.muted}>
                    Questions: {session.attemptedQuestions || 0} attempted
                    {" / "}
                    {session.totalQuestions || 0} total
                  </p>

                  {session.documentId && (
                    <Link to={`/report/${session.documentId}`}>
                      Open Report
                    </Link>
                  )}
                </div>

                <div style={{ minWidth: "110px", textAlign: "center" }}>
                  <h2 style={{ margin: "5px 0" }}>
                    {Number(session.score) || 0}
                  </h2>
                  <p style={styles.muted}>Score</p>

                  <button
                    onClick={() => handleDelete(session.id)}
                    style={{
                      ...styles.button,
                      background: "#fee2e2",
                      color: "#b91c1c",
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default History;