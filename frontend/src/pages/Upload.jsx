
import { useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";

const API_BASE_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000";

const QUESTION_TYPES = [
  { value: "MCQ", label: "MCQ", description: "Multiple-choice questions with options" },
  { value: "Short Questions", label: "Short Questions", description: "Brief answers in a few sentences" },
  { value: "Long Questions", label: "Long Questions", description: "Detailed, explanatory answers" },
  { value: "Mixed Questions", label: "Mixed Questions", description: "A combination of all three types" },
];

function Upload() {
  const navigate = useNavigate();

  const [file, setFile] = useState(null);
  const [language, setLanguage] = useState("Hinglish");
  const [questionType, setQuestionType] = useState("MCQ");
  const [customCount, setCustomCount] = useState("8");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [documentId, setDocumentId] = useState("");
  const [questionCount, setQuestionCount] = useState(0);
  const [uploadComplete, setUploadComplete] = useState(false);

  const handleUpload = async (event) => {
    event.preventDefault();

    if (!file) {
      setMessage("Please select a PDF file first.");
      return;
    }

    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      setMessage("Please select a valid PDF file.");
      return;
    }

    if (file.size === 0) {
      setMessage("The selected PDF is empty.");
      return;
    }

    const count = Number(customCount);

    if (!Number.isInteger(count) || count < 1 || count > 50) {
      setMessage("Please enter a question count between 1 and 50.");
      return;
    }

    try {
      setLoading(true);
      setMessage("Uploading your PDF...");
      setDocumentId("");
      setQuestionCount(0);
      setUploadComplete(false);

      // STEP 1: Upload PDF and language.
      const formData = new FormData();
      formData.append("pdf", file);
      formData.append("language", language);

      const uploadResponse = await axios.post(
        `${API_BASE_URL}/api/pdf/upload`,
        formData
      );

      const data = uploadResponse.data;

      const id =
        data.documentId ||
        data.document?._id ||
        data.document?.id ||
        data._id ||
        data.data?.documentId ||
        data.data?.document?._id;

      if (!id) {
        console.error("Upload API response:", data);
        throw new Error(
          "PDF uploaded, but document ID was not returned."
        );
      }

      setDocumentId(id);
      setMessage("PDF uploaded. Generating selected questions...");

      // STEP 2: Generate using selected type and count.
      // Backend must read these options for them to affect generation.
      const questionResponse = await axios.post(
        `${API_BASE_URL}/api/questions/generate/${id}`,
        {
          questionType,
          questionCount: count,
          language,
        }
      );

      console.log(
        "Question generation response:",
        questionResponse.data
      );

      const questions = questionResponse.data?.questions;

      if (!Array.isArray(questions) || questions.length === 0) {
        setMessage(
          "PDF uploaded, but no questions were generated. Check the backend."
        );
        return;
      }

      // STEP 3: Save settings for the AI Viva and Peer Viva pages.
      const settings = {
        documentId: id,
        questionType,
        questionCount: count,
        language,
      };

      localStorage.setItem(
        `vivaSettings_${id}`,
        JSON.stringify(settings)
      );

      setQuestionCount(questions.length);
      setUploadComplete(true);
      setMessage(
        `Success! ${questions.length} questions generated.`
      );
      setFile(null);
    } catch (error) {
      console.error(
        "Upload or question generation error:",
        error.response?.data || error
      );

      const serverMessage =
        error.response?.data?.error ||
        error.response?.data?.message ||
        error.message;

      setMessage(`Error: ${serverMessage || "Something went wrong."}`);
    } finally {
      setLoading(false);
    }
  };

  const openPage = (page) => {
    if (!documentId) {
      setMessage("Please upload a PDF first.");
      return;
    }

    if (!uploadComplete) {
      setMessage(
        "Please generate questions successfully before starting your viva."
      );
      return;
    }

    if (page === "peer-viva") {
      navigate(`/peer-viva?documentId=${documentId}`);
    } else {
      navigate(`/${page}/${documentId}`);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <header style={styles.header}>
          <div style={styles.logo}>AI Viva Generator</div>
          <p style={styles.subtitle}>
            Upload your PDF and prepare for your viva with AI.
          </p>
        </header>

        <main style={styles.card}>
          <h1 style={styles.title}>Upload Your PDF</h1>

          <p style={styles.description}>
            Upload your resume, project report, programming notes,
            syllabus, or other study material to generate viva questions.
          </p>

          <form onSubmit={handleUpload}>
            <label style={styles.label}>Select PDF File</label>

            <input
              type="file"
              accept=".pdf,application/pdf"
              disabled={loading}
              onChange={(event) => {
                setFile(event.target.files?.[0] || null);
                setMessage("");
                setDocumentId("");
                setQuestionCount(0);
                setUploadComplete(false);
              }}
              style={styles.fileInput}
            />

            {file && (
              <div style={styles.fileInfo}>
                <span>📄 {file.name}</span>
                <span>{(file.size / 1024).toFixed(1)} KB</span>
              </div>
            )}

            <label style={styles.label}>Viva Language</label>

            <select
              value={language}
              disabled={loading}
              onChange={(event) => setLanguage(event.target.value)}
              style={styles.select}
            >
              <option value="Auto Detect">Auto Detect</option>
              <option value="English">English</option>
              <option value="Hindi">Hindi</option>
              <option value="Hinglish">Hinglish</option>
            </select>

            <label style={styles.label}>Choose Question Type</label>

            <div style={styles.typeGrid}>
              {QUESTION_TYPES.map((type) => (
                <button
                  key={type.value}
                  type="button"
                  disabled={loading}
                  onClick={() => setQuestionType(type.value)}
                  style={{
                    ...styles.typeCard,
                    ...(questionType === type.value
                      ? styles.selectedTypeCard
                      : {}),
                  }}
                >
                  <span style={styles.typeTitle}>{type.label}</span>
                  <span style={styles.typeDescription}>
                    {type.description}
                  </span>
                  {questionType === type.value && (
                    <span style={styles.selectedLabel}>Selected ✓</span>
                  )}
                </button>
              ))}
            </div>

            <label style={styles.label}>Number of Questions</label>

            <input
              type="number"
              min="1"
              max="50"
              step="1"
              value={customCount}
              disabled={loading}
              onChange={(event) => setCustomCount(event.target.value)}
              style={styles.select}
              required
            />

            <p style={styles.helper}>
              Choose any number from 1 to 50.
            </p>

            <button
              type="submit"
              disabled={loading}
              style={{
                ...styles.uploadButton,
                opacity: loading ? 0.7 : 1,
                cursor: loading ? "wait" : "pointer",
              }}
            >
              {loading
                ? "Uploading & Generating Questions..."
                : "Upload PDF & Generate Questions"}
            </button>
          </form>

          {message && (
            <div
              role="status"
              style={{
                ...styles.message,
                background: uploadComplete
                  ? "#dcfce7"
                  : message.startsWith("Error:")
                  ? "#fee2e2"
                  : "#fff7ed",
                color: uploadComplete
                  ? "#166534"
                  : message.startsWith("Error:")
                  ? "#991b1b"
                  : "#9a3412",
              }}
            >
              {message}
            </div>
          )}

          {uploadComplete && documentId && (
            <section style={styles.actions}>
              <h2 style={styles.actionTitle}>Your PDF Is Ready!</h2>

              <p style={styles.description}>
                Generated questions: <strong>{questionCount}</strong>
                <br />
                Language: <strong>{language}</strong>
                <br />
                Question type: <strong>{questionType}</strong>
                <br />
                Requested count: <strong>{customCount}</strong>
              </p>

              <button
                type="button"
                style={styles.primaryButton}
                onClick={() => openPage("questions")}
              >
                View Questions
              </button>

              <button
                type="button"
                style={styles.primaryButton}
                onClick={() => openPage("viva")}
              >
                Start AI Viva
              </button>

              <button
                type="button"
                style={styles.primaryButton}
                onClick={() => openPage("report")}
              >
                View Report
              </button>

              <button
                type="button"
                style={styles.peerButton}
                onClick={() => openPage("peer-viva")}
              >
                👥 Start Peer Viva
              </button>
            </section>
          )}
        </main>

        <footer style={styles.footer}>
          AI Viva Generator · Learn, Practice, Improve
        </footer>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "linear-gradient(135deg, #eef2ff, #f8fafc)",
    padding: "40px 16px",
    fontFamily: "Arial, sans-serif",
    color: "#172033",
    boxSizing: "border-box",
  },
  container: { maxWidth: "760px", margin: "0 auto" },
  header: { textAlign: "center", marginBottom: "28px" },
  logo: { fontSize: "30px", fontWeight: "800", color: "#4338ca" },
  subtitle: { color: "#64748b", lineHeight: 1.6 },
  card: {
    background: "#ffffff",
    padding: "30px",
    borderRadius: "18px",
    boxShadow: "0 12px 35px rgba(15, 23, 42, 0.08)",
    border: "1px solid #e2e8f0",
  },
  title: { fontSize: "26px", margin: "0 0 12px" },
  description: {
    color: "#64748b",
    lineHeight: 1.6,
    marginBottom: "24px",
  },
  label: {
    display: "block",
    fontWeight: "700",
    marginBottom: "10px",
    marginTop: "20px",
  },
  fileInput: {
    width: "100%",
    boxSizing: "border-box",
    padding: "14px",
    border: "1px dashed #a5b4fc",
    background: "#f8fafc",
    borderRadius: "10px",
  },
  fileInfo: {
    display: "flex",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: "8px",
    padding: "12px",
    marginTop: "10px",
    background: "#eef2ff",
    color: "#3730a3",
    borderRadius: "8px",
    fontSize: "14px",
  },
  select: {
    width: "100%",
    padding: "13px",
    border: "1px solid #cbd5e1",
    borderRadius: "9px",
    background: "#ffffff",
    fontSize: "15px",
    boxSizing: "border-box",
  },
  typeGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "12px",
  },
  typeCard: {
    textAlign: "left",
    padding: "16px",
    border: "1px solid #cbd5e1",
    borderRadius: "12px",
    background: "#ffffff",
    cursor: "pointer",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },
  selectedTypeCard: {
    border: "2px solid #4f46e5",
    background: "#eef2ff",
  },
  typeTitle: { fontWeight: "700", color: "#1e293b", fontSize: "15px" },
  typeDescription: { color: "#64748b", fontSize: "13px", lineHeight: 1.5 },
  selectedLabel: { color: "#4338ca", fontSize: "12px", fontWeight: "700" },
  helper: { color: "#64748b", fontSize: "13px", marginTop: "8px" },
  uploadButton: {
    width: "100%",
    marginTop: "24px",
    padding: "14px",
    border: "none",
    borderRadius: "9px",
    background: "#4f46e5",
    color: "#ffffff",
    fontSize: "16px",
    fontWeight: "700",
  },
  message: {
    padding: "14px",
    borderRadius: "9px",
    marginTop: "20px",
    lineHeight: 1.6,
    overflowWrap: "anywhere",
  },
  actions: {
    borderTop: "1px solid #e2e8f0",
    marginTop: "28px",
    paddingTop: "24px",
    display: "grid",
    gap: "12px",
  },
  actionTitle: { fontSize: "21px", margin: "0" },
  primaryButton: {
    padding: "13px",
    border: "none",
    borderRadius: "9px",
    background: "#4f46e5",
    color: "#ffffff",
    fontWeight: "700",
    fontSize: "15px",
    cursor: "pointer",
  },
  peerButton: {
    padding: "14px",
    border: "none",
    borderRadius: "9px",
    background: "#0f766e",
    color: "#ffffff",
    fontWeight: "700",
    fontSize: "15px",
    cursor: "pointer",
  },
  footer: {
    textAlign: "center",
    color: "#64748b",
    fontSize: "13px",
    marginTop: "24px",
  },
};

export default Upload;