
import { useMemo, useState } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import "./PeerVivaFinalDashboard.css";

function formatScore(value) {
  if (value === null || value === undefined || value === "") return "—";
  const score = Number(value);
  return Number.isFinite(score) ? score.toFixed(1) : "—";
}

function getQuestionText(question) {
  if (typeof question === "string") return question;
  return question?.question || question?.questionText || question?.text ||
    "Question details unavailable";
}

function getAnswerText(answer) {
  if (typeof answer === "string") return answer;
  const value = answer?.answer ?? answer?.submittedAnswer ?? answer?.response;
  return value === null || value === undefined || value === ""
    ? "No answer available"
    : String(value);
}

function getComparison(answer) {
  return answer?.comparison || answer?.comparisonResult || null;
}

function getId(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return String(value._id || value.id || "");
  return String(value);
}

function getParticipantName(value, fallback = "") {
  if (typeof value === "string" && value.trim()) return value.trim();
  return value?.name || value?.studentName || value?.username || fallback;
}

function getAnswerStudentName(answer) {
  return answer?.studentName ||
    answer?.student?.name ||
    answer?.student?.studentName ||
    answer?.participantName ||
    answer?.userName ||
    answer?.participant?.name ||
    answer?.user?.name ||
    "";
}

function getAnswerRole(answer) {
  return String(
    answer?.participantRole || answer?.role || answer?.studentRole || ""
  ).toLowerCase().replace(/[\s-]/g, "_");
}

function getScore(comparison, key) {
  const value = comparison?.[key]?.score;
  if (value === undefined || value === null || value === "") return null;
  const score = Number(value);
  return Number.isFinite(score) ? score : null;
}

function hasValidComparison(comparison) {
  return getScore(comparison, "studentA") !== null &&
    getScore(comparison, "studentB") !== null;
}

function getDetailText(value) {
  if (Array.isArray(value)) return value.filter(Boolean).join(", ") || "Not available";
  if (value === null || value === undefined || value === "") return "Not available";
  return String(value);
}

function getAnswerQuestionId(answer) {
  return getId(
    answer?.questionId?._id ||
    answer?.questionId ||
    answer?.question?._id ||
    answer?.question
  );
}

function getQuestionId(question) {
  return getId(question?._id || question?.id);
}

function PeerVivaFinalDashboard({
  room,
  questions = [],
  answers = [],
  onBack,
}) {
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedQuestion, setSelectedQuestion] = useState(0);
  const [downloading, setDownloading] = useState(false);

  const report = useMemo(() => {
    const questionMap = new Map();
    const questionList = Array.isArray(questions) ? questions : [];
    const answerList = Array.isArray(answers) ? answers : [];

    questionList.forEach((question, index) => {
      const id = getQuestionId(question) || `question-${index}`;
      questionMap.set(id, {
        id,
        question,
        answers: [],
        comparison: null,
      });
    });

    answerList.forEach((answer) => {
      const questionId = getAnswerQuestionId(answer);
      if (!questionId) return;

      let entry = questionMap.get(questionId);

      if (!entry) {
        entry = {
          id: questionId,
          question: answer?.question && typeof answer.question === "object"
            ? answer.question
            : {
                question: answer?.questionText ||
                  (typeof answer?.question === "string"
                    ? answer.question
                    : "Question details unavailable"),
              },
          answers: [],
          comparison: null,
        };
        questionMap.set(questionId, entry);
      }

      entry.answers.push(answer);

      const savedComparison = getComparison(answer);

      if (
        savedComparison &&
        (!entry.comparison ||
          (hasValidComparison(savedComparison) &&
            !hasValidComparison(entry.comparison)))
      ) {
        entry.comparison = savedComparison;
      }
    });

    const questionReports = Array.from(questionMap.values());

    const firstComparison = questionReports.find((item) =>
      item.comparison?.studentA || item.comparison?.studentB
    )?.comparison;

    const studentAName =
      getParticipantName(firstComparison?.studentA?.name) ||
      getParticipantName(room?.hostStudent, "Student A");

    const studentBName =
      getParticipantName(firstComparison?.studentB?.name) ||
      getParticipantName(room?.examinerStudent, "Student B");

    const students = [
      {
        key: "studentA",
        name: studentAName,
        total: 0,
        evaluated: 0,
        wins: 0,
        ties: 0,
        losses: 0,
        average: 0,
      },
      {
        key: "studentB",
        name: studentBName,
        total: 0,
        evaluated: 0,
        wins: 0,
        ties: 0,
        losses: 0,
        average: 0,
      },
    ];

    let evaluatedQuestions = 0;
    let pendingComparisons = 0;

    questionReports.forEach((item) => {
      const comparison = item.comparison;

      if (!hasValidComparison(comparison)) {
        pendingComparisons++;
        return;
      }

      const scoreA = getScore(comparison, "studentA");
      const scoreB = getScore(comparison, "studentB");

      students[0].total += scoreA;
      students[1].total += scoreB;
      students[0].evaluated++;
      students[1].evaluated++;
      evaluatedQuestions++;

      if (scoreA > scoreB) {
        students[0].wins++;
        students[1].losses++;
      } else if (scoreB > scoreA) {
        students[1].wins++;
        students[0].losses++;
      } else {
        students[0].ties++;
        students[1].ties++;
      }
    });

    students.forEach((student) => {
      student.average = student.evaluated
        ? student.total / student.evaluated
        : 0;
    });

    let winner = "Pending";

    if (
      questionReports.length > 0 &&
      evaluatedQuestions > 0 &&
      pendingComparisons === 0
    ) {
      if (students[0].total > students[1].total) {
        winner = students[0].name;
      } else if (students[1].total > students[0].total) {
        winner = students[1].name;
      } else {
        winner = "Tie";
      }
    }

    return {
      questionReports,
      students,
      evaluatedQuestions,
      pendingComparisons,
      winner,
    };
  }, [room, questions, answers]);

  const currentReport = report.questionReports[selectedQuestion] || null;
  const comparison = currentReport?.comparison;

  function findStudentAnswer(questionReport, studentName, studentKey) {
    if (!questionReport) return null;

    const answerList = questionReport.answers || [];
    const normalizedName = String(studentName || "").trim().toLowerCase();

    const nameMatches = answerList.filter((answer) => {
      const name = getAnswerStudentName(answer).trim().toLowerCase();
      return name && normalizedName && name === normalizedName;
    });

    if (nameMatches.length === 1) return nameMatches[0];

    const roles = studentKey === "studentA"
      ? ["host", "studenta", "student_a"]
      : ["examiner", "studentb", "student_b"];

    const roleMatches = answerList.filter((answer) =>
      roles.includes(getAnswerRole(answer))
    );

    return roleMatches.length === 1 ? roleMatches[0] : null;
  }

  function scoreClass(scoreA, scoreB, studentKey) {
    if (scoreA === null || scoreB === null) return "";
    if (scoreA === scoreB) return "pvd-score-tie";
    const studentAWins = scoreA > scoreB;
    return (studentKey === "studentA") === studentAWins
      ? "pvd-score-winner"
      : "pvd-score-loser";
  }

  async function downloadResultPDF() {
    if (downloading) return;

    if (report.evaluatedQuestions === 0) {
      window.alert(
        "Abhi koi completed AI comparison available nahi hai. " +
        "PDF mein pending report generate ki jaayegi."
      );
    }

    setDownloading(true);

    try {
      const pdf = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: "a4",
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const studentA = report.students[0];
      const studentB = report.students[1];

      const roomId = String(
        room?.roomId || room?._id || room?.id || "N/A"
      );

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(20);
      pdf.text("Peer Viva Final Result Report", 14, 20);

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);
      pdf.text(`Room ID: ${roomId}`, 14, 29);
      pdf.text(`Generated: ${new Date().toLocaleString()}`, 14, 35);

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(14);

      const winnerText = report.winner === "Pending"
        ? "Result: Evaluation Pending"
        : report.winner === "Tie"
          ? "Result: Tie"
          : `Winner: ${report.winner}`;

      pdf.text(winnerText, 14, 46);

      autoTable(pdf, {
        startY: 53,
        head: [[
          "Student",
          "Total Score",
          "Average",
          "Wins",
          "Ties",
          "Evaluated",
        ]],
        body: report.students.map((student) => [
          student.name,
          `${formatScore(student.total)} / ${student.evaluated * 10}`,
          student.evaluated
            ? `${formatScore(student.average)} / 10`
            : "Pending",
          student.wins,
          student.ties,
          student.evaluated,
        ]),
        theme: "grid",
        styles: {
          font: "helvetica",
          fontSize: 9,
          cellPadding: 4,
          overflow: "linebreak",
        },
        headStyles: { fillColor: [67, 56, 202] },
      });

      autoTable(pdf, {
        startY: (pdf.lastAutoTable?.finalY || 53) + 10,
        head: [["No.", "Question", studentA.name, studentB.name, "Status"]],
        body: report.questionReports.map((item, index) => {
          const result = item.comparison;
          return [
            `Q${index + 1}`,
            getQuestionText(item.question),
            getScore(result, "studentA") ?? "Pending",
            getScore(result, "studentB") ?? "Pending",
            hasValidComparison(result)
              ? result?.winner || "Compared"
              : "Not compared",
          ];
        }),
        theme: "striped",
        styles: {
          font: "helvetica",
          fontSize: 8,
          cellPadding: 3,
          overflow: "linebreak",
          valign: "top",
        },
        columnStyles: {
          0: { cellWidth: 13 },
          1: { cellWidth: 120 },
          2: { cellWidth: 28 },
          3: { cellWidth: 28 },
          4: { cellWidth: 50 },
        },
        headStyles: { fillColor: [67, 56, 202] },
      });

      report.questionReports.forEach((item, index) => {
        pdf.addPage();
        let y = 18;

        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(15);
        pdf.text(`Question ${index + 1} - Detailed Analysis`, 14, y);
        y += 10;

        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(10);

        const questionLines = pdf.splitTextToSize(
          getQuestionText(item.question),
          pageWidth - 28
        );

        pdf.text(questionLines, 14, y);
        y += questionLines.length * 5 + 7;

        function ensureSpace(height = 15) {
          if (y + height > pageHeight - 18) {
            pdf.addPage();
            y = 18;
          }
        }

        function addText(label, value) {
          const textValue =
            value === null || value === undefined || value === ""
              ? "Not available"
              : String(value);

          const valueLines = pdf.splitTextToSize(
            textValue,
            pageWidth - 28
          );

          ensureSpace(valueLines.length * 5 + 12);

          pdf.setFont("helvetica", "bold");
          pdf.text(`${label}:`, 14, y);
          y += 5;

          pdf.setFont("helvetica", "normal");
          pdf.text(valueLines, 14, y);
          y += valueLines.length * 5 + 5;
        }

        const result = item.comparison;

        if (!hasValidComparison(result)) {
          addText("Comparison Status", "AI comparison is pending.");

          item.answers.forEach((answer, answerIndex) => {
            addText(
              `Submitted Answer ${answerIndex + 1}`,
              getAnswerText(answer)
            );
          });

          return;
        }

        report.students.forEach((student) => {
          ensureSpace(25);

          const details = result[student.key] || {};
          const answer = findStudentAnswer(
            item,
            student.name,
            student.key
          );

          pdf.setFont("helvetica", "bold");
          pdf.setFontSize(12);
          pdf.text(student.name, 14, y);
          y += 8;

          pdf.setFont("helvetica", "normal");
          pdf.setFontSize(10);

          addText("Score", `${formatScore(details.score)} / 10`);
          addText("AI Feedback", details.feedback);
          addText("Strengths", getDetailText(details.strengths));
          addText(
            "Missing Concepts",
            getDetailText(details.missingConcepts)
          );
          addText(
            "Incorrect Concepts",
            getDetailText(details.incorrectConcepts)
          );
          addText(
            "Submitted Answer",
            answer
              ? getAnswerText(answer)
              : "Answer record could not be matched to this student."
          );

          y += 3;
        });

        addText("AI Comparison", result.comparisonReason);
        addText("Ideal Answer", result.idealAnswer);
      });

      const totalPages = pdf.internal.getNumberOfPages();

      for (let page = 1; page <= totalPages; page++) {
        pdf.setPage(page);
        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(8);
        pdf.text(
          `Page ${page} of ${totalPages}`,
          pageWidth - 14,
          pageHeight - 8,
          { align: "right" }
        );
      }

      pdf.save("Peer-Viva-Final-Result.pdf");
    } catch (error) {
      console.error("PDF download failed:", error);
      window.alert(
        `PDF download failed: ${error?.message || "Unknown error"}. ` +
        "Browser console check karo."
      );
    } finally {
      setDownloading(false);
    }
  }

  const downloadButtonStyle = {
    display: "inline-flex",
    visibility: "visible",
    opacity: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    cursor: downloading ? "wait" : "pointer",
    padding: "12px 18px",
    border: "1px solid #4338ca",
    borderRadius: "10px",
    background: "#4338ca",
    color: "#ffffff",
    fontSize: "14px",
    fontWeight: 700,
    minHeight: "44px",
    position: "relative",
    zIndex: 5,
  };

  return (
    <main className="pvd-dashboard">
      <header className="pvd-header">
        <div>
          <p className="pvd-eyebrow">AI PDF VIVA GENERATOR</p>
          <h1>Peer Viva Results</h1>
          <p className="pvd-subtitle">
            Final performance report and question-wise comparison
          </p>
        </div>

        <div
          className="pvd-header-actions"
          style={{
            display: "flex",
            visibility: "visible",
            opacity: 1,
            alignItems: "center",
            justifyContent: "flex-end",
            flexWrap: "wrap",
            gap: "10px",
            position: "relative",
            zIndex: 5,
          }}
        >
          <button
            type="button"
            className="pvd-download-button"
            style={downloadButtonStyle}
            onClick={downloadResultPDF}
            disabled={downloading}
          >
            {downloading ? "Generating PDF..." : "⬇ Download Result PDF"}
          </button>

          {onBack && (
            <button
              type="button"
              className="pvd-secondary-button"
              onClick={onBack}
            >
              ← Back to Viva Room
            </button>
          )}
        </div>
      </header>

      <section className="pvd-winner-banner">
        <div className="pvd-trophy">🏆</div>
        <div>
          <p className="pvd-eyebrow">FINAL RESULT</p>
          <h2>
            {report.winner === "Pending"
              ? "Evaluation Pending"
              : report.winner === "Tie"
                ? "It's a Tie!"
                : `${report.winner} Wins!`}
          </h2>
          <p>
            {report.winner === "Pending"
              ? "Some question comparisons are not available yet."
              : report.winner === "Tie"
                ? "Both students achieved the same total score."
                : "Congratulations on the highest total score!"}
          </p>
        </div>
      </section>

      <nav className="pvd-tabs">
        <button
          type="button"
          className={activeTab === "overview" ? "active" : ""}
          onClick={() => setActiveTab("overview")}
        >
          Overview
        </button>
        <button
          type="button"
          className={activeTab === "questions" ? "active" : ""}
          onClick={() => setActiveTab("questions")}
        >
          Question Analysis
        </button>
      </nav>

      {activeTab === "overview" && (
        <>
          <section className="pvd-stat-grid">
            <article className="pvd-stat-card">
              <span>Total Questions</span>
              <strong>{report.questionReports.length}</strong>
            </article>
            <article className="pvd-stat-card">
              <span>Evaluated</span>
              <strong>{report.evaluatedQuestions}</strong>
            </article>
            <article className="pvd-stat-card">
              <span>Pending</span>
              <strong>{report.pendingComparisons}</strong>
            </article>
          </section>

          <section className="pvd-student-grid">
            {report.students.map((student) => {
              const maxScore = student.evaluated * 10;
              const percentage = maxScore
                ? Math.max(0, Math.min(100, (student.total / maxScore) * 100))
                : 0;

              return (
                <article className="pvd-student-card" key={student.key}>
                  <div className="pvd-student-top">
                    <div className="pvd-avatar">
                      {student.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3>{student.name}</h3>
                      <p>Peer Viva Participant</p>
                    </div>
                  </div>

                  <div className="pvd-total-score">
                    <span>Total Score</span>
                    <strong>
                      {formatScore(student.total)}
                      <small> / {maxScore}</small>
                    </strong>
                  </div>

                  <div className="pvd-progress-track">
                    <div
                      className="pvd-progress-fill"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>

                  <div className="pvd-average">
                    <span>Average per question</span>
                    <strong>
                      {student.evaluated
                        ? `${formatScore(student.average)} / 10`
                        : "Pending"}
                    </strong>
                  </div>

                  <div className="pvd-mini-stats">
                    <div><strong>{student.wins}</strong><span>Won</span></div>
                    <div><strong>{student.ties}</strong><span>Tied</span></div>
                    <div>
                      <strong>{student.evaluated}</strong>
                      <span>Evaluated</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>

          <section className="pvd-panel">
            <h2>Overall Score Comparison</h2>
            {report.students.map((student) => {
              const maxTotal = Math.max(
                report.students[0].total,
                report.students[1].total,
                1
              );

              return (
                <div className="pvd-comparison-row" key={student.key}>
                  <div className="pvd-comparison-label">
                    <span>{student.name}</span>
                    <strong>{formatScore(student.total)}</strong>
                  </div>
                  <div className="pvd-progress-track">
                    <div
                      className="pvd-progress-fill"
                      style={{
                        width: `${Math.max(0, (student.total / maxTotal) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </section>
        </>
      )}

      {activeTab === "questions" && (
        <section className="pvd-analysis-layout">
          <aside className="pvd-question-list">
            <h2>Questions</h2>
            {report.questionReports.map((item, index) => (
              <button
                type="button"
                key={item.id || index}
                className={
                  selectedQuestion === index
                    ? "pvd-question-item selected"
                    : "pvd-question-item"
                }
                onClick={() => setSelectedQuestion(index)}
              >
                <span>Question {index + 1}</span>
                <small>
                  {hasValidComparison(item.comparison) ? "Evaluated" : "Pending"}
                </small>
              </button>
            ))}
          </aside>

          <div className="pvd-question-details">
            {currentReport ? (
              <>
                <p className="pvd-eyebrow">
                  QUESTION {selectedQuestion + 1}
                </p>
                <h2>{getQuestionText(currentReport.question)}</h2>

                {hasValidComparison(comparison) ? (
                  <>
                    <div className="pvd-score-grid">
                      {report.students.map((student) => {
                        const score = getScore(comparison, student.key);
                        const otherKey = student.key === "studentA"
                          ? "studentB"
                          : "studentA";
                        const otherScore = getScore(comparison, otherKey);

                        return (
                          <article className="pvd-question-score" key={student.key}>
                            <span>{student.name}</span>
                            <strong className={scoreClass(score, otherScore, student.key)}>
                              {formatScore(score)} / 10
                            </strong>
                          </article>
                        );
                      })}
                    </div>

                    {comparison.comparisonReason && (
                      <div className="pvd-feedback-block">
                        <h3>AI Comparison</h3>
                        <p>{comparison.comparisonReason}</p>
                      </div>
                    )}

                    {report.students.map((student) => {
                      const details = comparison[student.key] || {};
                      const answer = findStudentAnswer(
                        currentReport,
                        student.name,
                        student.key
                      );

                      return (
                        <div className="pvd-feedback-block" key={student.key}>
                          <h3>{student.name}</h3>
                          <p className="pvd-answer-label">Submitted Answer</p>
                          <p>{getAnswerText(answer)}</p>

                          {details.feedback && (
                            <>
                              <p className="pvd-answer-label">AI Feedback</p>
                              <p>{details.feedback}</p>
                            </>
                          )}

                          {["strengths", "missingConcepts", "incorrectConcepts"].map(
                            (field) => {
                              const values = details[field];
                              if (!Array.isArray(values) || !values.length) return null;

                              const label = field === "missingConcepts"
                                ? "Missing Concepts"
                                : field === "incorrectConcepts"
                                  ? "Incorrect Concepts"
                                  : "Strengths";

                              return (
                                <div key={field}>
                                  <p className="pvd-answer-label">{label}</p>
                                  <ul>
                                    {values.map((value, index) => (
                                      <li key={index}>{value}</li>
                                    ))}
                                  </ul>
                                </div>
                              );
                            }
                          )}
                        </div>
                      );
                    })}

                    {comparison.idealAnswer && (
                      <div className="pvd-ideal-answer">
                        <h3>Ideal Answer</h3>
                        <p>{comparison.idealAnswer}</p>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="pvd-pending">
                    <h3>Comparison not available yet</h3>
                    <p>
                      A complete comparison for both students is not available
                      for this question yet.
                    </p>
                    {currentReport.answers.map((answer, index) => (
                      <div key={answer._id || index}>
                        <strong>
                          {getAnswerStudentName(answer) || `Participant ${index + 1}`}
                        </strong>
                        <p>{getAnswerText(answer)}</p>
                        {answer?.evaluation?.feedback && (
                          <p>{answer.evaluation.feedback}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <p>No question results available.</p>
            )}
          </div>
        </section>
      )}
    </main>
  );
}

export default PeerVivaFinalDashboard;