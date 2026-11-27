
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";

//import PeerVivaFinalDashboard from "./PeerVivaFinalDashboard";
import PeerVivaFinalDashboard from "../components/PeerVivaFinalDashboard";

const API_BASE_URL = "https://codegenerator-ji1l.onrender.com";

function PeerVivaResults() {
  const { roomId } = useParams();
  const navigate = useNavigate();

  const [room, setRoom] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchResults = useCallback(async (showLoader = false) => {
    if (showLoader) {
      setLoading(true);
    }

    try {
      setError("");

      const [roomResponse, questionsResponse, answersResponse] =
        await Promise.all([
          axios.get(`${API_BASE_URL}/api/peer-viva/${roomId}`),
          axios.get(`${API_BASE_URL}/api/peer-viva/${roomId}/questions`),
          axios.get(`${API_BASE_URL}/api/peer-viva/${roomId}/answers`),
        ]);

      const roomData =
        roomResponse.data?.room || roomResponse.data?.data?.room ||
        roomResponse.data;

      const questionsData = questionsResponse.data;
      const answersData = answersResponse.data;

      const questionList = Array.isArray(questionsData)
        ? questionsData
        : questionsData?.questions ||
          questionsData?.data?.questions ||
          [];

      const answerList = Array.isArray(answersData)
        ? answersData
        : answersData?.answers ||
          answersData?.data?.answers ||
          [];

      setRoom(roomData);
      setQuestions(questionList);
      setAnswers(answerList);
    } catch (err) {
      console.error("Failed to load Peer Viva results:", err);

      setError(
        err.response?.data?.message ||
          "Unable to load results. Please check the room and backend."
      );
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    fetchResults(true);

    const intervalId = setInterval(() => {
      fetchResults(false);
    }, 3000);

    return () => clearInterval(intervalId);
  }, [fetchResults]);

  if (loading) {
    return (
      <div style={styles.center}>
        <h2>Loading Peer Viva Results...</h2>
        <p>Please wait while we fetch the answers and evaluations.</p>
      </div>
    );
  }

  if (error && !room) {
    return (
      <div style={styles.center}>
        <h2>Unable to Load Results</h2>
        <p>{error}</p>

        <button
          style={styles.button}
          onClick={() => fetchResults(true)}
        >
          Retry
        </button>

        <button
          style={styles.secondaryButton}
          onClick={() => navigate(`/peer-viva-room/${roomId}`)}
        >
          Back to Viva Room
        </button>
      </div>
    );
  }

  if (!room) {
    return (
      <div style={styles.center}>
        <h2>Room Not Found</h2>

        <button
          style={styles.button}
          onClick={() => navigate("/peer-viva")}
        >
          Back to Peer Viva
        </button>
      </div>
    );
  }

  return (
    <div>
      {error && (
        <div style={styles.warning}>
          {error}
        </div>
      )}

      <PeerVivaFinalDashboard
        room={room}
        questions={questions}
        answers={answers}
        onBack={() => navigate(`/peer-viva-room/${roomId}`)}
      />
    </div>
  );
}

const styles = {
  center: {
    minHeight: "100vh",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    padding: "24px",
    textAlign: "center",
    fontFamily: "Arial, sans-serif",
  },
  button: {
    padding: "10px 18px",
    margin: "8px",
    border: "none",
    borderRadius: "8px",
    background: "#2563eb",
    color: "#ffffff",
    cursor: "pointer",
  },
  secondaryButton: {
    padding: "10px 18px",
    margin: "8px",
    border: "1px solid #cbd5e1",
    borderRadius: "8px",
    background: "#ffffff",
    color: "#1e293b",
    cursor: "pointer",
  },
  warning: {
    padding: "10px 16px",
    background: "#fff7ed",
    color: "#9a3412",
    textAlign: "center",
  },
};

export default PeerVivaResults;