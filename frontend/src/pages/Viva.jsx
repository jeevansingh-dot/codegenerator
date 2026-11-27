import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { saveVivaSession } from "../utils/vivaHistory";
import "./Viva.css";
// CHANGE 1: env se base URL (local pe localhost, deploy pe VITE_API_URL)
const API_BASE_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000";

function Viva() {
    const { documentId } = useParams();
    const navigate = useNavigate();

    const [questions, setQuestions] = useState([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [answer, setAnswer] = useState("");

    const [loading, setLoading] = useState(true);
    const [evaluating, setEvaluating] = useState(false);

    const [evaluation, setEvaluation] = useState(null);
    const [error, setError] = useState("");
    const [results, setResults] = useState([]);

    const [examinerMode, setExaminerMode] = useState("Friendly");

    const [hintLevel, setHintLevel] = useState(0);
    const [currentHint, setCurrentHint] = useState("");

    const [isListening, setIsListening] = useState(false);
    const [speechSupported, setSpeechSupported] = useState(true);

    // Check browser speech support
    useEffect(() => {
        if (
            !("webkitSpeechRecognition" in window) &&
            !("SpeechRecognition" in window)
        ) {
            setSpeechSupported(false);
        }
    }, []);

    // Load questions and any existing answers for this document
    useEffect(() => {
        let isMounted = true;

        const fetchQuestions = async () => {
            try {
                setLoading(true);
                setError("");

                // CHANGE 2: /api prefix added
                const response = await axios.get(
                    `${API_BASE_URL}/api/questions/${documentId}`
                );

                let fetchedQuestions = [];

                if (Array.isArray(response.data)) {
                    fetchedQuestions = response.data;
                } else if (Array.isArray(response.data?.questions)) {
                    fetchedQuestions = response.data.questions;
                }

                if (!isMounted) return;

                setQuestions(fetchedQuestions);

                if (fetchedQuestions.length === 0) {
                    setError("No questions available for this document.");
                    return;
                }

                const savedResults = JSON.parse(
                    localStorage.getItem(`vivaResults_${documentId}`) || "[]"
                );

                if (Array.isArray(savedResults)) {
                    setResults(savedResults);
                }
            } catch (err) {
                console.error("Error fetching questions:", err);

                if (isMounted) {
                    setError("Failed to load viva questions.");
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };

        fetchQuestions();

        return () => {
            isMounted = false;
        };
    }, [documentId]);

    const currentQuestion = questions[currentIndex];

    // Reset progressive hints
    const resetHint = () => {
        setHintLevel(0);
        setCurrentHint("");
    };

    // Progressive hints
    const handleGetHint = () => {
        if (!currentQuestion || hintLevel >= 3) return;

        const hint = currentQuestion.hint;

        if (!hint) {
            setCurrentHint("No hint is available for this question.");
            setHintLevel((previous) => Math.min(previous + 1, 3));
            return;
        }

        if (hintLevel === 0) {
            setHintLevel(1);
            setCurrentHint(
                "Think about the main concept mentioned in the question."
            );
        } else if (hintLevel === 1) {
            setHintLevel(2);
            setCurrentHint(hint);
        } else {
            setHintLevel(3);
            setCurrentHint(`Final Hint: ${hint}`);
        }
    };

    // Voice input
    const startVoiceInput = () => {
        const SpeechRecognition =
            window.SpeechRecognition || window.webkitSpeechRecognition;

        if (!SpeechRecognition) {
            setError("Voice input is not supported in this browser.");
            return;
        }

        const recognition = new SpeechRecognition();

        recognition.lang = "en-US";
        recognition.continuous = false;
        recognition.interimResults = false;

        recognition.onstart = () => {
            setIsListening(true);
            setError("");
        };

        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;

            setAnswer((previousAnswer) =>
                previousAnswer
                    ? `${previousAnswer} ${transcript}`
                    : transcript
            );
        };

        recognition.onerror = (event) => {
            console.error("Speech recognition error:", event.error);

            if (event.error === "not-allowed") {
                setError(
                    "Microphone permission was denied. Please allow microphone access."
                );
            } else if (event.error === "no-speech") {
                setError("No speech detected. Please try again.");
            } else {
                setError("Voice input failed. Please try again.");
            }

            setIsListening(false);
        };

        recognition.onend = () => {
            setIsListening(false);
        };

        try {
            recognition.start();
        } catch (err) {
            console.error("Could not start recognition:", err);
            setIsListening(false);
            setError("Could not start voice input. Please try again.");
        }
    };

    const handleAnswerChange = (value) => {
        setAnswer(value);
    };

    // Submit and evaluate the current answer
    const submitAnswer = async () => {
        if (!currentQuestion) return;

        if (!answer.trim()) {
            setError("Please submit an answer first.");
            return;
        }

        if (evaluation || evaluating) return;

        try {
            setError("");
            setEvaluating(true);
            setEvaluation(null);

            // CHANGE 3: /api prefix added
            const response = await axios.post(
                `${API_BASE_URL}/api/evaluation/evaluate`,
                {
                    questionId: currentQuestion._id,
                    userAnswer: answer,
                    examinerMode,
                }
            );

            const evaluationData = response.data;

            setEvaluation(evaluationData);

            const newResult = {
                questionId: currentQuestion._id,
                question: currentQuestion.question,
                difficulty: currentQuestion.difficulty,
                type: currentQuestion.type,
                userAnswer: answer,
                idealAnswer: currentQuestion.idealAnswer,
                language: evaluationData.language || "English",
                score: Number(evaluationData.score) || 0,
                feedback: evaluationData.feedback || "",
                improvement: evaluationData.improvement || "",
                understandingLevel:
                    evaluationData.understandingLevel || "Not Available",
                understandingReason:
                    evaluationData.understandingReason || "",
                examinerMode,
                hintsUsed: hintLevel,
                matchedConcepts: evaluationData.matchedConcepts || [],
                missingConcepts: evaluationData.missingConcepts || [],
                incorrectConcepts: evaluationData.incorrectConcepts || [],
            };

            // Keep the existing result if this question was already answered.
            const updatedResults = [
                ...results.filter(
                    (item) => item.questionId !== currentQuestion._id
                ),
                newResult,
            ];

            setResults(updatedResults);

            localStorage.setItem(
                `vivaResults_${documentId}`,
                JSON.stringify(updatedResults)
            );
        } catch (err) {
            console.error("Answer evaluation error:", err);

            setError(
                err.response?.data?.message ||
                "Failed to evaluate answer."
            );
        } finally {
            setEvaluating(false);
        }
    };

    // Save the completed session to history and open the report.
    const handleFinish = () => {
        try {
            const savedResults = JSON.parse(
                localStorage.getItem(`vivaResults_${documentId}`) || "[]"
            );

            const validResults = Array.isArray(savedResults)
                ? savedResults
                : [];

            const totalScore = validResults.reduce(
                (sum, result) => sum + (Number(result.score) || 0),
                0
            );

            const averageScore = validResults.length
                ? Number((totalScore / validResults.length).toFixed(2))
                : 0;

            const sessionSettings = JSON.parse(
                localStorage.getItem(`vivaSettings_${documentId}`) || "{}"
            );

            // Use a new ID for each completed session.
            const sessionId = `ai-viva-${documentId}-${Date.now()}`;

            saveVivaSession({
                id: sessionId,
                sessionType: "AI Viva",
                documentId,
                fileName: documentId,
                score: averageScore,
                totalQuestions: questions.length,
                attemptedQuestions: validResults.length,
                questionType:
                    sessionSettings.questionType || "Mixed Questions",
                completedAt: new Date().toISOString(),
                results: validResults,
            });

            navigate(`/report/${documentId}`);
        } catch (err) {
            console.error("Failed to save viva history:", err);
            setError("Could not save session history. Please try again.");
        }
    };

    // Move to next question, or finish the viva.
    const handleNext = () => {
        if (currentIndex < questions.length - 1) {
            setCurrentIndex((previous) => previous + 1);
            setAnswer("");
            setEvaluation(null);
            setError("");
            resetHint();
        } else {
            handleFinish();
        }
    };

    const handleFinishClick = () => {
        handleFinish();
    };

    if (loading) {
        return (
            <div style={{ padding: "40px", textAlign: "center" }}>
                <h2>Loading Viva Questions...</h2>
            </div>
        );
    }

    if (error && questions.length === 0) {
        return (
            <div style={{ padding: "40px", textAlign: "center" }}>
                <h2>{error}</h2>
                <button onClick={() => navigate("/")}>Go Back</button>
            </div>
        );
    }

    if (!currentQuestion) {
        return (
            <div style={{ padding: "40px", textAlign: "center" }}>
                <h2>No question available.</h2>
                <button onClick={() => navigate("/")}>Go Back</button>
            </div>
        );
    }

    return (
        <div className="viva-container">
            <div className="viva-header">
                <div>
                    <h1>AI Viva Session</h1>
                    <p>Test your understanding using AI-powered evaluation.</p>
                </div>

                <div className="progress-info">
                    Question {currentIndex + 1} of {questions.length}
                </div>
            </div>

            <div
                className="examiner-mode-box"
                style={{
                    marginBottom: "20px",
                    padding: "20px",
                    border: "1px solid #ddd",
                    borderRadius: "10px",
                }}
            >
                <h3>Examiner Personality</h3>
                <p>Choose how the AI examiner should evaluate your answer.</p>

                <select
                    value={examinerMode}
                    onChange={(event) => setExaminerMode(event.target.value)}
                    disabled={evaluating}
                    style={{
                        padding: "10px",
                        minWidth: "220px",
                        borderRadius: "6px",
                    }}
                >
                    <option value="Friendly">Friendly</option>
                    <option value="Strict">Strict</option>
                    <option value="Confusing">Confusing</option>
                </select>

                <div style={{ marginTop: "10px" }}>
                    {examinerMode === "Friendly" && (
                        <small>Supportive and encouraging evaluation.</small>
                    )}
                    {examinerMode === "Strict" && (
                        <small>
                            Detailed and critical technical evaluation.
                        </small>
                    )}
                    {examinerMode === "Confusing" && (
                        <small>
                            Challenging examiner style focused on deeper
                            understanding.
                        </small>
                    )}
                </div>
            </div>

            <div className="progress-container">
                <div
                    className="progress-bar"
                    style={{
                        width: `${
                            ((currentIndex + 1) / questions.length) * 100
                        }%`,
                    }}
                />
            </div>

            {error && (
                <div
                    className="error-message"
                    style={{
                        marginBottom: "20px",
                        padding: "12px",
                        borderRadius: "8px",
                        background: "#fee2e2",
                        color: "#b91c1c",
                    }}
                >
                    {error}
                </div>
            )}

            <div className="question-card">
                <div className="question-top">
                    <span className="difficulty-badge">
                        {currentQuestion.difficulty}
                    </span>

                    <span className="type-badge">
                        {currentQuestion.type}
                    </span>
                </div>

                <h2>{currentQuestion.question}</h2>

                <div
                    className="hint-section"
                    style={{ marginTop: "20px", marginBottom: "20px" }}
                >
                    <button
                        type="button"
                        onClick={handleGetHint}
                        disabled={evaluating || hintLevel >= 3}
                        style={{
                            padding: "10px 18px",
                            borderRadius: "6px",
                            border: "1px solid #ccc",
                            cursor: hintLevel >= 3 ? "not-allowed" : "pointer",
                        }}
                    >
                        {hintLevel === 0 && "💡 Get Hint"}
                        {hintLevel === 1 && "💡 Get Stronger Hint"}
                        {hintLevel === 2 && "💡 Show Final Hint"}
                        {hintLevel >= 3 && "💡 Final Hint Shown"}
                    </button>

                    {currentHint && (
                        <div
                            className="hint-box"
                            style={{
                                marginTop: "12px",
                                padding: "15px",
                                borderRadius: "8px",
                                border: "1px solid #ddd",
                            }}
                        >
                            <strong>Hint Level {hintLevel}</strong>
                            <p>{currentHint}</p>
                        </div>
                    )}
                </div>

                {currentQuestion.type === "MCQ" &&
                    Array.isArray(currentQuestion.options) && (
                        <div className="options-container">
                            {currentQuestion.options.map((option, index) => (
                                <label className="option" key={index}>
                                    <input
                                        type="radio"
                                        name="answer"
                                        value={option}
                                        checked={answer === option}
                                        disabled={Boolean(evaluation) || evaluating}
                                        onChange={(event) =>
                                            handleAnswerChange(event.target.value)
                                        }
                                    />
                                    <span>{option}</span>
                                </label>
                            ))}
                        </div>
                    )}

                {currentQuestion.type !== "MCQ" && (
                    <div>
                        {speechSupported && (
                            <button
                                type="button"
                                onClick={startVoiceInput}
                                disabled={evaluating || isListening || Boolean(evaluation)}
                                style={{
                                    marginBottom: "12px",
                                    padding: "10px 18px",
                                    borderRadius: "6px",
                                    border: "1px solid #ccc",
                                    cursor: isListening ? "not-allowed" : "pointer",
                                }}
                            >
                                {isListening
                                    ? "🎙️ Listening..."
                                    : "🎤 Answer by Voice"}
                            </button>
                        )}

                        <textarea
                            className="answer-textarea"
                            placeholder={
                                isListening
                                    ? "Listening... speak your answer."
                                    : "Type your answer here..."
                            }
                            value={answer}
                            disabled={Boolean(evaluation) || evaluating}
                            onChange={(event) =>
                                handleAnswerChange(event.target.value)
                            }
                            rows={8}
                        />
                    </div>
                )}

                {!evaluation && (
                    <button
                        className="submit-answer-btn"
                        onClick={submitAnswer}
                        disabled={evaluating}
                    >
                        {evaluating ? "AI is evaluating..." : "Submit Answer"}
                    </button>
                )}
            </div>

            {evaluation && (
                <div className="evaluation-box">
                    <div className="evaluation-header">
                        <h2>AI Evaluation</h2>
                        <div className="score">
                            Score: {evaluation.score}/10
                        </div>
                    </div>

                    <div
                        className="evaluation-section"
                        style={{
                            marginBottom: "20px",
                            padding: "14px 18px",
                            borderRadius: "8px",
                            border: "1px solid #ddd",
                        }}
                    >
                        <strong>🌐 Detected Language: </strong>
                        <span>{evaluation.language || "English"}</span>
                    </div>

                    <div
                        className="understanding-check"
                        style={{
                            marginBottom: "25px",
                            padding: "20px",
                            borderRadius: "10px",
                            border: "1px solid #ddd",
                        }}
                    >
                        <h2>Understanding Check</h2>

                        <div style={{ marginTop: "12px" }}>
                            <strong>Understanding Level:</strong>
                            <p
                                style={{
                                    fontSize: "18px",
                                    fontWeight: "600",
                                    marginTop: "6px",
                                }}
                            >
                                {evaluation.understandingLevel || "Not Available"}
                            </p>
                        </div>

                        <div style={{ marginTop: "12px" }}>
                            <strong>Why?</strong>
                            <p>
                                {evaluation.understandingReason ||
                                    "No understanding analysis available."}
                            </p>
                        </div>
                    </div>

                    <div className="answer-comparison">
                        <div className="answer-box">
                            <h3>Your Answer</h3>
                            <div className="answer-content">
                                <p>{answer || "No answer submitted."}</p>
                            </div>
                        </div>

                        <div className="answer-box">
                            <h3>Ideal Answer</h3>
                            <div className="answer-content">
                                <p>{currentQuestion.idealAnswer}</p>
                            </div>
                        </div>
                    </div>

                    <div
                        className="evaluation-section"
                        style={{ marginTop: "25px" }}
                    >
                        <h3>Ideal-Answer Analysis</h3>

                        <div style={{ marginTop: "15px" }}>
                            <strong>✅ Matched Concepts</strong>
                            {evaluation.matchedConcepts?.length > 0 ? (
                                <ul>
                                    {evaluation.matchedConcepts.map(
                                        (concept, index) => (
                                            <li key={index}>{concept}</li>
                                        )
                                    )}
                                </ul>
                            ) : (
                                <p>No matched concepts.</p>
                            )}
                        </div>

                        <div style={{ marginTop: "15px" }}>
                            <strong>⚠️ Missing Concepts</strong>
                            {evaluation.missingConcepts?.length > 0 ? (
                                <ul>
                                    {evaluation.missingConcepts.map(
                                        (concept, index) => (
                                            <li key={index}>{concept}</li>
                                        )
                                    )}
                                </ul>
                            ) : (
                                <p>No important concepts are missing.</p>
                            )}
                        </div>

                        <div style={{ marginTop: "15px" }}>
                            <strong>❌ Incorrect Concepts</strong>
                            {evaluation.incorrectConcepts?.length > 0 ? (
                                <ul>
                                    {evaluation.incorrectConcepts.map(
                                        (concept, index) => (
                                            <li key={index}>{concept}</li>
                                        )
                                    )}
                                </ul>
                            ) : (
                                <p>No incorrect concepts found.</p>
                            )}
                        </div>
                    </div>

                    <div className="evaluation-section">
                        <h3>AI Feedback</h3>
                        <p>{evaluation.feedback}</p>
                    </div>

                    <div className="evaluation-section">
                        <h3>How to Improve</h3>
                        <p>{evaluation.improvement}</p>
                    </div>

                    <div className="evaluation-section">
                        <strong>Examiner Mode: </strong>
                        <span>{evaluation.examinerMode || examinerMode}</span>
                    </div>

                    <div className="evaluation-section">
                        <strong>Hints Used: </strong>
                        <span>{hintLevel}</span>
                    </div>

                    <div className="evaluation-actions">
                        {currentIndex < questions.length - 1 ? (
                            <button
                                className="next-question-btn"
                                onClick={handleNext}
                            >
                                Next Question →
                            </button>
                        ) : (
                            <button
                                className="finish-btn"
                                onClick={handleFinish}
                            >
                                Finish Viva
                            </button>
                        )}
                    </div>
                </div>
            )}

            <div className="viva-footer">
                <span>
                    Question {currentIndex + 1} / {questions.length}
                </span>
                <span>AI Powered Viva</span>
            </div>
        </div>
    );
}

export default Viva;