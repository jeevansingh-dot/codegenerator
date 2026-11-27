import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";;

function PeerVivaRoom() {
  const { roomId } = useParams();
  const navigate = useNavigate();

  const [room, setRoom] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState([]);
  const [studentName, setStudentName] = useState("");
  const [role, setRole] = useState("");
  const [answer, setAnswer] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [changingQuestion, setChangingQuestion] = useState(false);
  const [comparisonLoading, setComparisonLoading] = useState("");
  const [savingEvaluation, setSavingEvaluation] = useState("");

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [manualScores, setManualScores] = useState({});
  const [manualFeedback, setManualFeedback] = useState({});

  const comparisonInFlight = useRef(new Set());

  const currentQuestionIndex = Number(room?.currentQuestion || 0);
  const currentQuestion = questions[currentQuestionIndex];

  const hostName = room?.hostStudent || "";
  const examinerName = room?.examinerStudent || "";

  const normalizeName = (name) =>
    String(name || "").trim().toLowerCase();

  const isHost =
    role === "host" &&
    normalizeName(studentName) === normalizeName(hostName);

  const isExaminer =
    role === "examiner" &&
    normalizeName(studentName) === normalizeName(examinerName);

  const isParticipant = isHost || isExaminer;

  // ---------------- HELPERS ----------------

  const getId = (value) => {
    if (!value) return "";

    if (typeof value === "object") {
      return String(value._id || value.id || "");
    }

    return String(value);
  };

  const getQuestionId = (item) => getId(item?.questionId);

  const getQuestionText = (question) =>
    question?.question || question?.text || "Question";

  const getAIResult = (item) => item?.aiEvaluation || {};

  const getAIscore = (item) => {
    const score = Number(getAIResult(item)?.score);
    return Number.isFinite(score) ? score : null;
  };

  const getComparison = (item) =>
    item?.comparison || item?.comparisonResult || null;

  const getOptionText = (option) => {
    if (option && typeof option === "object") {
      return String(
        option.text ?? option.label ?? option.value ?? ""
      );
    }

    return String(option ?? "");
  };

  const isMCQ = (question) =>
    Boolean(
      question &&
      (
        String(question.type || "").toLowerCase().includes("mcq") ||
        String(question.type || "").toLowerCase().includes("multiple choice") ||
        (Array.isArray(question.options) && question.options.length > 0)
      )
    );

  const getAnswerForStudent = useCallback(
    (questionId, name, sourceAnswers = answers) =>
      sourceAnswers.find(
        (item) =>
          getQuestionId(item) === String(questionId) &&
          normalizeName(item.studentName) === normalizeName(name)
      ),
    [answers]
  );

  const getComparisonForQuestion = useCallback(
    (questionId, sourceAnswers = answers) => {
      const matchingAnswers = sourceAnswers.filter(
        (item) => getQuestionId(item) === String(questionId)
      );

      for (const item of matchingAnswers) {
        const comparison = getComparison(item);
        if (comparison) return comparison;
      }

      return null;
    },
    [answers]
  );

  const getStudentLabel = (name) => {
    if (normalizeName(name) === normalizeName(hostName)) {
      return "Student A";
    }

    if (normalizeName(name) === normalizeName(examinerName)) {
      return "Student B";
    }

    return name || "Student";
  };

  // ---------------- FETCH DATA ----------------

  const fetchRoom = useCallback(async () => {
    const response = await axios.get(
      `${API_BASE_URL}/api/peer-viva/${roomId}`
    );

    const roomData =
      response.data?.room ||
      response.data?.data?.room ||
      response.data;

    setRoom(roomData);
    return roomData;
  }, [roomId]);

  const fetchQuestions = useCallback(async () => {
    const response = await axios.get(
      `${API_BASE_URL}/api/peer-viva/${roomId}/questions`
    );

    const data = response.data;

    const list = Array.isArray(data)
      ? data
      : data?.questions || data?.data?.questions || [];

    setQuestions(list);
    return list;
  }, [roomId]);

  const fetchAnswers = useCallback(async () => {
    const response = await axios.get(
      `${API_BASE_URL}/api/peer-viva/${roomId}/answers`
    );

    const data = response.data;

    const list = Array.isArray(data)
      ? data
      : data?.answers || data?.data?.answers || [];

    setAnswers(list);
    return list;
  }, [roomId]);

  const loadRoomData = useCallback(async () => {
    try {
      setError("");

      await Promise.all([
        fetchRoom(),
        fetchQuestions(),
        fetchAnswers(),
      ]);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Room data load nahi hua. Backend check karo."
      );
    } finally {
      setLoading(false);
    }
  }, [fetchRoom, fetchQuestions, fetchAnswers]);

  useEffect(() => {
    loadRoomData();

    const interval = setInterval(() => {
      fetchRoom().catch(() => {});
      fetchAnswers().catch(() => {});
    }, 3000);

    return () => clearInterval(interval);
  }, [loadRoomData, fetchRoom, fetchAnswers]);

  // Restore participant identity in this browser.
  useEffect(() => {
    if (!room) return;

    const savedName = sessionStorage.getItem(
      `peerVivaName_${roomId}`
    );

    if (!savedName) return;

    if (normalizeName(savedName) === normalizeName(room.hostStudent)) {
      setStudentName(savedName);
      setRole("host");
    } else if (
      room.examinerStudent &&
      normalizeName(savedName) === normalizeName(room.examinerStudent)
    ) {
      setStudentName(savedName);
      setRole("examiner");
    }
  }, [room, roomId]);

  // Reset unsent answer when the question changes.
  useEffect(() => {
    setAnswer("");
  }, [currentQuestionIndex, currentQuestion?._id]);

  // ---------------- CURRENT QUESTION ANSWERS ----------------

  const currentAnswerA = useMemo(() => {
    if (!currentQuestion || !hostName) return null;

    return getAnswerForStudent(currentQuestion._id, hostName);
  }, [currentQuestion, hostName, getAnswerForStudent]);

  const currentAnswerB = useMemo(() => {
    if (!currentQuestion || !examinerName) return null;

    return getAnswerForStudent(currentQuestion._id, examinerName);
  }, [currentQuestion, examinerName, getAnswerForStudent]);

  const currentComparison = useMemo(() => {
    if (!currentQuestion) return null;

    return getComparisonForQuestion(currentQuestion._id);
  }, [currentQuestion, getComparisonForQuestion, answers]);

  const currentAnswer = isHost ? currentAnswerA : currentAnswerB;

  const bothCurrentAnswersSubmitted = Boolean(
    currentAnswerA && currentAnswerB
  );

  const currentQuestionId = getId(currentQuestion?._id);

  const canAnswer =
    room?.status === "active" &&
    isParticipant &&
    Boolean(currentQuestion) &&
    !currentAnswer &&
    !submitting;

  // ---------------- VERIFY PARTICIPANT ----------------

  const identifyParticipant = () => {
    setError("");
    setMessage("");

    const enteredName = studentName.trim();

    if (!enteredName) {
      setError("Apna naam enter karo.");
      return;
    }

    if (normalizeName(enteredName) === normalizeName(hostName)) {
      setRole("host");
      setStudentName(enteredName);

      sessionStorage.setItem(
        `peerVivaName_${roomId}`,
        enteredName
      );

      setMessage("Student A ke roop mein verify ho gaye.");
      return;
    }

    if (
      examinerName &&
      normalizeName(enteredName) === normalizeName(examinerName)
    ) {
      setRole("examiner");
      setStudentName(enteredName);

      sessionStorage.setItem(
        `peerVivaName_${roomId}`,
        enteredName
      );

      setMessage("Student B ke roop mein verify ho gaye.");
      return;
    }

    setRole("");
    sessionStorage.removeItem(`peerVivaName_${roomId}`);

    setError(
      "Naam room ke Student A ya Student B se match nahi karta."
    );
  };

  // ---------------- SUBMIT ANSWER ----------------

  const submitAnswer = async (event) => {
    event.preventDefault();

    if (!answer.trim()) {
      setError("Pehle apna answer select ya enter karo.");
      return;
    }

    if (!currentQuestion || !isParticipant) {
      setError("Question ya verified participant available nahi hai.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");
      setMessage(
        "Answer submit ho raha hai aur AI evaluate kar raha hai..."
      );

      const response = await axios.post(
        `${API_BASE_URL}/api/peer-viva/${roomId}/answer`,
        {
          studentName,
          questionId: currentQuestion._id,
          answer: answer.trim(),
        }
      );

      setAnswer("");

      await Promise.all([fetchAnswers(), fetchRoom()]);

      if (response.data?.comparison) {
        setMessage(
          "Answer evaluate ho gaya. Peer comparison bhi complete hai."
        );
      } else {
        setMessage(
          response.data?.comparisonMessage ||
            "Answer submit ho gaya. Doosre student ke answer ka wait hai."
        );
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Answer submit nahi hua. Backend terminal check karo."
      );
    } finally {
      setSubmitting(false);
    }
  };

  // ---------------- CHANGE QUESTION ----------------

  const changeQuestion = async (nextIndex) => {
    if (nextIndex < 0 || nextIndex >= questions.length) return;

    try {
      setChangingQuestion(true);
      setError("");
      setMessage("");

      await axios.put(
        `${API_BASE_URL}/api/peer-viva/${roomId}/question`,
        { questionNumber: nextIndex }
      );

      await fetchRoom();
      setAnswer("");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Question change nahi ho paaya."
      );
    } finally {
      setChangingQuestion(false);
    }
  };

  // ---------------- AI COMPARISON ----------------

  const compareBothAnswers = async (
    questionId,
    showMessage = true
  ) => {
    const answerA = getAnswerForStudent(questionId, hostName);
    const answerB = getAnswerForStudent(questionId, examinerName);

    if (!answerA || !answerB) {
      if (showMessage) {
        setError(
          "Comparison se pehle dono students ke answers submit hone chahiye."
        );
      }
      return;
    }

    const id = String(questionId);

    if (comparisonInFlight.current.has(id)) return;

    try {
      comparisonInFlight.current.add(id);
      setComparisonLoading(id);
      setError("");

      const response = await axios.post(
        `${API_BASE_URL}/api/peer-viva/${roomId}/compare`,
        { questionId }
      );

      await fetchAnswers();

      if (showMessage) {
        setMessage(
          response.data?.message ||
            "Is question ka AI comparison complete ho gaya."
        );
      }
    } catch (err) {
      if (showMessage) {
        setError(
          err.response?.data?.message ||
            "AI comparison fail hua. Backend terminal check karo."
        );
      }

      console.error(
        "AI comparison failed:",
        err.response?.data || err.message
      );
    } finally {
      comparisonInFlight.current.delete(id);
      setComparisonLoading((previous) =>
        previous === id ? "" : previous
      );
    }
  };

  // Automatically compare each question when both answers exist.
  useEffect(() => {
    if (
      !room ||
      room.status !== "active" ||
      !questions.length ||
      !hostName ||
      !examinerName
    ) {
      return;
    }

    questions.forEach((question) => {
      const questionId = getId(question._id);
      if (!questionId) return;

      const answerA = getAnswerForStudent(questionId, hostName);
      const answerB = getAnswerForStudent(questionId, examinerName);
      const comparison = getComparisonForQuestion(questionId);

      if (
        !answerA ||
        !answerB ||
        comparison ||
        comparisonInFlight.current.has(questionId)
      ) {
        return;
      }

      compareBothAnswers(questionId, false);
    });
  }, [
    room,
    questions,
    answers,
    hostName,
    examinerName,
    getAnswerForStudent,
    getComparisonForQuestion,
  ]);

  // ---------------- MANUAL EVALUATION ----------------

  const saveManualEvaluation = async (item) => {
    if (!isExaminer) {
      setError(
        "Manual evaluation sirf Student B/examiner kar sakta hai."
      );
      return;
    }

    const key = String(item._id);
    const scoreValue = manualScores[key];
    const feedbackValue = manualFeedback[key] || "";

    if (
      scoreValue === undefined ||
      scoreValue === "" ||
      !Number.isFinite(Number(scoreValue)) ||
      Number(scoreValue) < 0 ||
      Number(scoreValue) > 10
    ) {
      setError("Score 0 se 10 ke beech enter karo.");
      return;
    }

    try {
      setSavingEvaluation(key);
      setError("");
      setMessage("");

      await axios.post(
        `${API_BASE_URL}/api/peer-viva/${roomId}/evaluate-manual`,
        {
          examinerStudent: studentName,
          studentName: item.studentName,
          questionId: getQuestionId(item),
          score: Number(scoreValue),
          feedback: feedbackValue,
        }
      );

      await fetchAnswers();
      setMessage("Manual peer evaluation save ho gayi.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Manual evaluation save nahi hui."
      );
    } finally {
      setSavingEvaluation("");
    }
  };

  // ---------------- COMPLETE ROOM ----------------

  const completeRoom = async () => {
    if (!isHost) {
      setError("Room complete karne ka option host ke paas hai.");
      return;
    }

    if (
      !window.confirm(
        "Kya tum Peer Viva complete karna chahte ho?"
      )
    ) {
      return;
    }

    try {
      setError("");
      setMessage("Final comparisons aur results refresh ho rahe hain...");

      const latestAnswers = await fetchAnswers();

      for (const question of questions) {
        const questionId = getId(question._id);

        const answerA = getAnswerForStudent(
          questionId,
          hostName,
          latestAnswers
        );

        const answerB = getAnswerForStudent(
          questionId,
          examinerName,
          latestAnswers
        );

        const comparison = getComparisonForQuestion(
          questionId,
          latestAnswers
        );

        if (answerA && answerB && !comparison) {
          try {
            await axios.post(
              `${API_BASE_URL}/api/peer-viva/${roomId}/compare`,
              { questionId }
            );
          } catch (err) {
            console.error(
              "Final comparison failed:",
              questionId,
              err.response?.data || err.message
            );
          }
        }
      }

      await axios.put(
        `${API_BASE_URL}/api/peer-viva/${roomId}/complete`
      );

      await loadRoomData();
      setMessage("Peer Viva complete ho gaya.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Room complete nahi ho paaya."
      );
    }
  };

  // ---------------- FINAL SUMMARY ----------------

  const resultSummary = useMemo(() => {
    return [hostName, examinerName]
      .filter(Boolean)
      .map((name) => {
        const studentAnswers = answers.filter(
          (item) => normalizeName(item.studentName) === normalizeName(name)
        );

        const scored = studentAnswers.filter(
          (item) => getAIscore(item) !== null
        );

        const peerScored = studentAnswers.filter(
          (item) =>
            item.peerEvaluation?.score !== undefined &&
            item.peerEvaluation?.score !== null &&
            Number.isFinite(Number(item.peerEvaluation.score))
        );

        const aiTotal = scored.reduce(
          (sum, item) => sum + getAIscore(item),
          0
        );

        const peerTotal = peerScored.reduce(
          (sum, item) => sum + Number(item.peerEvaluation.score),
          0
        );

        return {
          name,
          label: getStudentLabel(name),
          submitted: studentAnswers.length,
          aiAverage: scored.length
            ? (aiTotal / scored.length).toFixed(1)
            : "N/A",
          peerAverage: peerScored.length
            ? (peerTotal / peerScored.length).toFixed(1)
            : "N/A",
        };
      });
  }, [answers, hostName, examinerName]);

  // ---------------- LOADING ----------------

  if (loading) {
    return (
      <div className="pvr-page">
        <div className="pvr-container">
          <h2>Loading Peer Viva Room...</h2>
          <p>Room, questions aur answers load ho rahe hain.</p>
        </div>
        <RoomStyles />
      </div>
    );
  }

  if (!room) {
    return (
      <div className="pvr-page">
        <div className="pvr-container">
          <h2>Peer Viva Room nahi mila</h2>
          {error && <p className="pvr-error">{error}</p>}
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="pvr-btn"
          >
            Go Back
          </button>
        </div>
        <RoomStyles />
      </div>
    );
  }

  // ---------------- UI ----------------

  return (
    <div className="pvr-page">
      <div className="pvr-container">
        <header className="pvr-header">
          <div>
            <p className="pvr-eyebrow">AI PDF VIVA GENERATOR</p>
            <h1>Peer Viva Room</h1>
            <p className="pvr-subtitle">
              Student A vs Student B — Question-wise AI Evaluation
            </p>
          </div>

          <span className={`pvr-status ${room.status || "waiting"}`}>
            {room.status || "waiting"}
          </span>
        </header>

        {error && (
          <div className="pvr-alert pvr-error" role="alert">
            {error}
          </div>
        )}

        {message && (
          <div className="pvr-alert pvr-success" role="status">
            {message}
          </div>
        )}

        {/* ROOM DETAILS */}
        <section className="pvr-card">
          <h2>Room Details</h2>

          <div className="pvr-grid pvr-two">
            <div className="pvr-info">
              <span>Room ID</span>
              <strong>{room.roomId || room._id || roomId}</strong>
            </div>

            <div className="pvr-info">
              <span>Document</span>
              <strong>
                {room.documentId?.fileName || "Uploaded PDF"}
              </strong>
            </div>

            <div className="pvr-info">
              <span>Student A / Host</span>
              <strong>{hostName || "Not assigned"}</strong>
            </div>

            <div className="pvr-info">
              <span>Student B / Examiner</span>
              <strong>{examinerName || "Waiting for Student B"}</strong>
            </div>
          </div>
        </section>

        {/* IDENTITY */}
        <section className="pvr-card">
          <h2>Identify Yourself</h2>
          <p className="pvr-muted">
            Room create/join karte waqt diya gaya wahi naam use karo.
          </p>

          <div className="pvr-form-row">
            <input
              className="pvr-input"
              value={studentName}
              onChange={(event) => {
                setStudentName(event.target.value);
                setRole("");
              }}
              placeholder="Enter your student name"
            />

            <button
              type="button"
              className="pvr-btn"
              onClick={identifyParticipant}
            >
              Verify Name
            </button>
          </div>

          <p className="pvr-muted">
            Current identity:{" "}
            <strong>
              {isHost
                ? "Student A / Host"
                : isExaminer
                ? "Student B / Examiner"
                : "Not verified"}
            </strong>
          </p>

          {!isParticipant && (
            <p className="pvr-warning">
              Answer submit karne ke liye pehle naam verify karo.
            </p>
          )}
        </section>

        {/* CURRENT QUESTION */}
        <section className="pvr-card">
          <div className="pvr-section-heading">
            <div>
              <p className="pvr-eyebrow">CURRENT QUESTION ONLY</p>
              <h2>
                Question {questions.length ? currentQuestionIndex + 1 : 0}
                {" / "}
                {questions.length}
              </h2>
            </div>

            <span className="pvr-chip">
              {currentQuestion?.difficulty || "Viva"}
            </span>
          </div>

          {currentQuestion ? (
            <>
              <h3 className="pvr-question">
                {getQuestionText(currentQuestion)}
              </h3>

              {/* MCQ OPTIONS */}
              {isMCQ(currentQuestion) &&
                Array.isArray(currentQuestion.options) &&
                currentQuestion.options.length > 0 && (
                  <div className="pvr-options">
                    <p className="pvr-label">Select one answer</p>

                    {currentQuestion.options.map((option, index) => {
                      const optionText = getOptionText(option);
                      const optionLetter = String.fromCharCode(65 + index);
                      const optionValue = `${optionLetter}. ${optionText}`;

                      return (
                        <label
                          className={`pvr-option ${
                            answer === optionValue ? "pvr-option-selected" : ""
                          }`}
                          key={`${index}-${optionLetter}`}
                        >
                          <input
                            type="radio"
                            name={`answer-${currentQuestionId}`}
                            value={optionValue}
                            checked={answer === optionValue}
                            onChange={() => setAnswer(optionValue)}
                            disabled={!canAnswer}
                          />

                          <span>
                            <strong>{optionLetter}.</strong>{" "}
                            {optionText}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}

              {/* NON-MCQ TEXT ANSWER */}
              {!isMCQ(currentQuestion) && (
                <form onSubmit={submitAnswer}>
                  <label className="pvr-label" htmlFor="peer-answer">
                    Your Answer
                  </label>

                  <textarea
                    id="peer-answer"
                    className="pvr-textarea"
                    value={answer}
                    onChange={(event) => setAnswer(event.target.value)}
                    placeholder={
                      currentAnswer
                        ? "You have already answered this question."
                        : "Type your answer here..."
                    }
                    disabled={!canAnswer}
                    rows={5}
                  />

                  <button
                    type="submit"
                    className="pvr-btn pvr-primary"
                    disabled={!canAnswer || !answer.trim()}
                  >
                    {submitting
                      ? "Submitting and Evaluating..."
                      : "Submit Answer & Evaluate"}
                  </button>
                </form>
              )}

              {/* MCQ SUBMIT BUTTON */}
              {isMCQ(currentQuestion) && (
                <button
                  type="button"
                  className="pvr-btn pvr-primary"
                  onClick={submitAnswer}
                  disabled={!canAnswer || !answer.trim()}
                >
                  {submitting
                    ? "Submitting and Evaluating..."
                    : "Submit Selected Option"}
                </button>
              )}

              <div className="pvr-navigation">
                <button
                  type="button"
                  className="pvr-btn pvr-secondary"
                  disabled={
                    currentQuestionIndex === 0 || changingQuestion
                  }
                  onClick={() => changeQuestion(currentQuestionIndex - 1)}
                >
                  ← Previous
                </button>

                <button
                  type="button"
                  className="pvr-btn pvr-secondary"
                  disabled={
                    currentQuestionIndex >= questions.length - 1 ||
                    changingQuestion
                  }
                  onClick={() => changeQuestion(currentQuestionIndex + 1)}
                >
                  {changingQuestion ? "Loading..." : "Next →"}
                </button>
              </div>
            </>
          ) : (
            <p>No questions found for this room.</p>
          )}
        </section>

        {/* ANSWERS & AI EVALUATION */}
        {currentQuestion && (
          <section className="pvr-card">
            <div className="pvr-section-heading">
              <div>
                <p className="pvr-eyebrow">
                  QUESTION {currentQuestionIndex + 1} RESULTS
                </p>
                <h2>Answers & AI Evaluation</h2>
              </div>

              <span className={`pvr-chip ${
                currentComparison ? "pvr-chip-success" : ""
              }`}>
                {currentComparison
                  ? "Comparison Complete"
                  : bothCurrentAnswersSubmitted
                  ? comparisonLoading === currentQuestionId
                    ? "Comparing..."
                    : "Comparison Pending"
                  : "Waiting for Answers"}
              </span>
            </div>

            <div className="pvr-grid pvr-two">
              {/* STUDENT A */}
              <StudentAnswerCard
                label="STUDENT A"
                name={hostName || "Student A"}
                item={currentAnswerA}
                getAIscore={getAIscore}
                getAIResult={getAIResult}
                isExaminer={isExaminer}
                manualScores={manualScores}
                setManualScores={setManualScores}
                manualFeedback={manualFeedback}
                setManualFeedback={setManualFeedback}
                savingEvaluation={savingEvaluation}
                saveManualEvaluation={saveManualEvaluation}
              />

              {/* STUDENT B */}
              <StudentAnswerCard
                label="STUDENT B"
                name={examinerName || "Student B"}
                item={currentAnswerB}
                getAIscore={getAIscore}
                getAIResult={getAIResult}
                isExaminer={false}
                manualScores={manualScores}
                setManualScores={setManualScores}
                manualFeedback={manualFeedback}
                setManualFeedback={setManualFeedback}
                savingEvaluation={savingEvaluation}
                saveManualEvaluation={saveManualEvaluation}
              />
            </div>

            {/* AI COMPARISON */}
            <div className="pvr-ai-comparison">
              <h3>AI Comparison — Current Question</h3>

              {currentComparison ? (
                <>
                  <div className="pvr-winner">
                    <span>AI Result / Winner</span>
                    <strong>
                      {currentComparison.winner ||
                        currentComparison.winnerName ||
                        currentComparison.result ||
                        "Comparison completed"}
                    </strong>
                  </div>

                  {currentComparison.studentA && (
                    <p>
                      <strong>
                        {currentComparison.studentA.name || hostName} Score:
                      </strong>{" "}
                      {currentComparison.studentA.score ?? "N/A"} / 10
                    </p>
                  )}

                  {currentComparison.studentB && (
                    <p>
                      <strong>
                        {currentComparison.studentB.name || examinerName} Score:
                      </strong>{" "}
                      {currentComparison.studentB.score ?? "N/A"} / 10
                    </p>
                  )}

                  <p>
                    <strong>Comparison Reason:</strong>{" "}
                    {currentComparison.comparisonReason ||
                      currentComparison.reason ||
                      "AI comparison completed."}
                  </p>

                  {currentComparison.studentA?.feedback && (
                    <p>
                      <strong>Student A feedback:</strong>{" "}
                      {currentComparison.studentA.feedback}
                    </p>
                  )}

                  {currentComparison.studentB?.feedback && (
                    <p>
                      <strong>Student B feedback:</strong>{" "}
                      {currentComparison.studentB.feedback}
                    </p>
                  )}

                  {currentComparison.idealAnswer && (
                    <div className="pvr-answer-content">
                      <strong>Ideal Answer</strong>
                      <p>{currentComparison.idealAnswer}</p>
                    </div>
                  )}
                </>
              ) : (
                <p className="pvr-muted">
                  {bothCurrentAnswersSubmitted
                    ? comparisonLoading === currentQuestionId
                      ? "Dono answers mil gaye. AI comparison chal raha hai..."
                      : "Dono answers mil gaye. AI comparison ka wait hai."
                    : "Comparison tab chalega jab dono students answer submit kar denge."}
                </p>
              )}

              {bothCurrentAnswersSubmitted && !currentComparison && (
                <button
                  type="button"
                  className="pvr-btn pvr-primary"
                  disabled={comparisonLoading === currentQuestionId}
                  onClick={() =>
                    compareBothAnswers(currentQuestionId, true)
                  }
                >
                  {comparisonLoading === currentQuestionId
                    ? "Comparing Answers..."
                    : "Retry AI Comparison"}
                </button>
              )}
            </div>
          </section>
        )}

        {/* FINAL SUMMARY */}
        <section className="pvr-card">
          <p className="pvr-eyebrow">ALL QUESTIONS SUMMARY</p>
          <h2>Final Result Dashboard</h2>

          <div className="pvr-grid pvr-two">
            {resultSummary.map((student) => (
              <article className="pvr-result-card" key={student.name}>
                <span className="pvr-student-tag">{student.label}</span>
                <h3>{student.name}</h3>

                <div className="pvr-result-stat">
                  <span>Answers Submitted</span>
                  <strong>{student.submitted}</strong>
                </div>

                <div className="pvr-result-stat">
                  <span>AI Score Average</span>
                  <strong>{student.aiAverage} / 10</strong>
                </div>

                <div className="pvr-result-stat">
                  <span>Peer Score Average</span>
                  <strong>{student.peerAverage} / 10</strong>
                </div>
              </article>
            ))}
          </div>

          {room.status !== "completed" && isHost && (
            <button
              type="button"
              className="pvr-btn pvr-danger"
              onClick={completeRoom}
            >
              Complete Peer Viva Room
            </button>
          )}
        </section>
      </div>

      <RoomStyles />
    </div>
  );
}

// ---------------- STUDENT ANSWER CARD SUB-COMPONENT ----------------

function StudentAnswerCard({
  label,
  name,
  item,
  getAIscore,
  getAIResult,
  isExaminer,
  manualScores,
  setManualScores,
  manualFeedback,
  setManualFeedback,
  savingEvaluation,
  saveManualEvaluation,
}) {
  const aiScore = item ? getAIscore(item) : null;
  const aiResult = item ? getAIResult(item) : {};
  const itemId = item ? String(item._id) : "";

  return (
    <div className="pvr-answer-box">
      <div className="pvr-answer-box-header">
        <span className="pvr-student-tag">{label}</span>
        <strong>{name}</strong>
      </div>

      {item ? (
        <>
          <div className="pvr-answer-content">
            <strong>Submitted Answer</strong>
            <p>{item.answer}</p>
          </div>

          <div className="pvr-eval-box">
            <h4>AI Evaluation</h4>
            <p>
              <strong>Score:</strong> {aiScore !== null ? `${aiScore}/10` : "Pending"}
            </p>
            {aiResult.understandingLevel && (
              <p>
                <strong>Understanding:</strong> {aiResult.understandingLevel}
              </p>
            )}
            {aiResult.feedback && (
              <p>
                <strong>Feedback:</strong> {aiResult.feedback}
              </p>
            )}
            {aiResult.improvement && (
              <p>
                <strong>Improvement:</strong> {aiResult.improvement}
              </p>
            )}
          </div>

          {/* MANUAL PEER EVALUATION SECTION */}
          <div className="pvr-eval-box pvr-manual-box">
            <h4>Peer Review / Manual Evaluation</h4>

            {item.peerEvaluation?.score !== undefined &&
            item.peerEvaluation?.score !== null ? (
              <div>
                <p>
                  <strong>Score given by peer:</strong>{" "}
                  {item.peerEvaluation.score} / 10
                </p>
                {item.peerEvaluation.feedback && (
                  <p>
                    <strong>Feedback:</strong> {item.peerEvaluation.feedback}
                  </p>
                )}
                <small className="pvr-muted">
                  Evaluated by {item.peerEvaluation.evaluatedBy || "Examiner"}
                </small>
              </div>
            ) : isExaminer ? (
              <div className="pvr-manual-form">
                <label className="pvr-label">Score (0 - 10)</label>
                <input
                  type="number"
                  min="0"
                  max="10"
                  className="pvr-input"
                  value={manualScores[itemId] ?? ""}
                  onChange={(e) =>
                    setManualScores((prev) => ({
                      ...prev,
                      [itemId]: e.target.value,
                    }))
                  }
                  placeholder="Enter score"
                />

                <label className="pvr-label">Feedback</label>
                <textarea
                  className="pvr-textarea"
                  rows={2}
                  value={manualFeedback[itemId] ?? ""}
                  onChange={(e) =>
                    setManualFeedback((prev) => ({
                      ...prev,
                      [itemId]: e.target.value,
                    }))
                  }
                  placeholder="Optional review feedback..."
                />

                <button
                  type="button"
                  className="pvr-btn pvr-primary"
                  disabled={savingEvaluation === itemId}
                  onClick={() => saveManualEvaluation(item)}
                >
                  {savingEvaluation === itemId
                    ? "Saving..."
                    : "Save Peer Evaluation"}
                </button>
              </div>
            ) : (
              <p className="pvr-muted">
                Peer evaluation pending from Student B.
              </p>
            )}
          </div>
        </>
      ) : (
        <p className="pvr-muted">Answer submitted nahi hua hai.</p>
      )}
    </div>
  );
}

// ---------------- STYLES ----------------

function RoomStyles() {
  return (
    <style>{`
      * {
        box-sizing: border-box;
      }

      .pvr-page {
        min-height: 100vh;
        background: #f8fafc;
        padding: 30px 16px;
        font-family: Arial, sans-serif;
        color: #0f172a;
      }

      .pvr-container {
        max-width: 920px;
        margin: 0 auto;
        display: grid;
        gap: 20px;
      }

      .pvr-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        background: white;
        padding: 24px;
        border-radius: 16px;
        box-shadow: 0 4px 15px rgba(15, 23, 42, 0.05);
      }

      .pvr-header h1 {
        margin: 0 0 4px;
        font-size: 26px;
      }

      .pvr-eyebrow {
        margin: 0 0 4px;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 1px;
        color: #2563eb;
        text-transform: uppercase;
      }

      .pvr-subtitle {
        margin: 0;
        color: #64748b;
        font-size: 14px;
      }

      .pvr-status {
        padding: 6px 14px;
        border-radius: 20px;
        font-size: 13px;
        font-weight: 700;
        text-transform: uppercase;
        background: #fef3c7;
        color: #92400e;
      }

      .pvr-status.active {
        background: #dcfce7;
        color: #166534;
      }

      .pvr-status.completed {
        background: #e0e7ff;
        color: #3730a3;
      }

      .pvr-card {
        background: white;
        padding: 24px;
        border-radius: 16px;
        box-shadow: 0 4px 15px rgba(15, 23, 42, 0.05);
      }

      .pvr-card h2 {
        margin: 0 0 16px;
        font-size: 20px;
      }

      .pvr-grid {
        display: grid;
        gap: 15px;
      }

      .pvr-two {
        grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      }

      .pvr-info {
        background: #f8fafc;
        padding: 14px;
        border-radius: 10px;
        border: 1px solid #e2e8f0;
      }

      .pvr-info span {
        display: block;
        font-size: 12px;
        color: #64748b;
        margin-bottom: 4px;
      }

      .pvr-info strong {
        font-size: 15px;
        color: #0f172a;
      }

      .pvr-form-row {
        display: grid;
        grid-template-columns: 1fr auto;
        gap: 10px;
        margin-bottom: 12px;
      }

      .pvr-input, .pvr-textarea {
        width: 100%;
        padding: 12px 14px;
        border: 1px solid #cbd5e1;
        border-radius: 10px;
        font-size: 15px;
        outline: none;
      }

      .pvr-input:focus, .pvr-textarea:focus {
        border-color: #2563eb;
        box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
      }

      .pvr-textarea {
        margin-bottom: 15px;
      }

      .pvr-btn {
        padding: 12px 20px;
        border: none;
        border-radius: 10px;
        font-size: 15px;
        font-weight: 700;
        cursor: pointer;
        transition: background 0.2s;
        background: #e2e8f0;
        color: #334155;
      }

      .pvr-btn:hover {
        background: #cbd5e1;
      }

      .pvr-primary {
        background: #2563eb;
        color: white;
        width: 100%;
      }

      .pvr-primary:hover {
        background: #1d4ed8;
      }

      .pvr-secondary {
        background: #f1f5f9;
        border: 1px solid #cbd5e1;
      }

      .pvr-danger {
        background: #dc2626;
        color: white;
        width: 100%;
        margin-top: 15px;
      }

      .pvr-danger:hover {
        background: #b91c1c;
      }

      .pvr-btn:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }

      .pvr-section-heading {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        margin-bottom: 15px;
      }

      .pvr-chip {
        padding: 4px 12px;
        background: #e0e7ff;
        color: #3730a3;
        border-radius: 20px;
        font-size: 12px;
        font-weight: 700;
      }

      .pvr-chip-success {
        background: #dcfce7;
        color: #166534;
      }

      .pvr-question {
        margin: 0 0 16px;
        font-size: 18px;
        line-height: 1.5;
        color: #0f172a;
      }

      .pvr-options {
        display: grid;
        gap: 10px;
        margin-bottom: 18px;
      }

      .pvr-option {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px 16px;
        border: 1px solid #cbd5e1;
        border-radius: 10px;
        background: white;
        cursor: pointer;
        font-size: 15px;
      }

      .pvr-option-selected {
        border-color: #2563eb;
        background: #eff6ff;
        font-weight: 600;
      }

      .pvr-label {
        display: block;
        margin-bottom: 8px;
        font-weight: 700;
        font-size: 14px;
      }

      .pvr-navigation {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
        margin-top: 18px;
      }

      .pvr-answer-box {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 12px;
        padding: 16px;
      }

      .pvr-answer-box-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 12px;
      }

      .pvr-student-tag {
        display: inline-block;
        padding: 3px 10px;
        background: #2563eb;
        color: white;
        border-radius: 6px;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.5px;
      }

      .pvr-answer-content {
        margin-bottom: 12px;
        font-size: 14px;
        background: white;
        padding: 12px;
        border-radius: 8px;
        border: 1px solid #cbd5e1;
      }

      .pvr-answer-content strong {
        display: block;
        margin-bottom: 4px;
        color: #475569;
        font-size: 12px;
        text-transform: uppercase;
      }

      .pvr-eval-box {
        background: #f0fdf4;
        border: 1px solid #bbf7d0;
        border-radius: 10px;
        padding: 12px;
        margin-bottom: 12px;
        font-size: 14px;
        color: #166534;
      }

      .pvr-eval-box h4 {
        margin: 0 0 6px;
        font-size: 15px;
        color: #15803d;
      }

      .pvr-manual-box {
        background: #fdf4ff;
        border-color: #f5d0fe;
        color: #86198f;
      }

      .pvr-manual-box h4 {
        color: #701a75;
      }

      .pvr-manual-form {
        display: grid;
        gap: 8px;
      }

      .pvr-ai-comparison {
        margin-top: 20px;
        background: #eff6ff;
        border: 1px solid #bfdbfe;
        border-radius: 12px;
        padding: 16px;
        font-size: 14px;
        color: #1e3a8a;
      }

      .pvr-ai-comparison h3 {
        margin: 0 0 10px;
        color: #1d4ed8;
      }

      .pvr-winner {
        display: flex;
        justify-content: space-between;
        background: white;
        padding: 10px 14px;
        border-radius: 8px;
        margin-bottom: 10px;
        border: 1px solid #93c5fd;
      }

      .pvr-result-card {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 12px;
        padding: 16px;
      }

      .pvr-result-card h3 {
        margin: 6px 0 12px;
        font-size: 18px;
      }

      .pvr-result-stat {
        display: flex;
        justify-content: space-between;
        padding: 8px 0;
        border-bottom: 1px solid #e2e8f0;
        font-size: 14px;
      }

      .pvr-result-stat:last-child {
        border-bottom: none;
      }

      .pvr-alert {
        padding: 12px 16px;
        border-radius: 10px;
        font-size: 14px;
        margin-bottom: 15px;
      }

      .pvr-error {
        background: #fee2e2;
        color: #991b1b;
      }

      .pvr-success {
        background: #dcfce7;
        color: #166534;
      }

      .pvr-warning {
        color: #d97706;
        font-weight: 600;
        font-size: 13px;
        margin: 5px 0 0;
      }

      .pvr-muted {
        color: #64748b;
        font-size: 13px;
        margin: 0;
      }
    `}</style>
  );
}

export default PeerVivaRoom;