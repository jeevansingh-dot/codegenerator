import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import jsPDF from "jspdf";

function Report() {
    const { documentId } = useParams();
    const navigate = useNavigate();

    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(true);

    // ==========================================
    // LOAD VIVA RESULTS
    // ==========================================

    useEffect(() => {
        const storedResults = localStorage.getItem(
            `vivaResults_${documentId}`
        );

        if (storedResults) {
            try {
                const parsedResults = JSON.parse(storedResults);

                setResults(
                    Array.isArray(parsedResults)
                        ? parsedResults
                        : []
                );
            } catch (error) {
                console.error(
                    "Failed to parse results:",
                    error
                );

                setResults([]);
            }
        }

        setLoading(false);
    }, [documentId]);


    // ==========================================
    // CALCULATE REPORT METRICS
    // ==========================================

    const metrics = useMemo(() => {
        const totalQuestions = results.length;

        const totalScore = results.reduce(
            (total, result) =>
                total + Number(result.score || 0),
            0
        );

        const maximumScore =
            totalQuestions * 10;

        const averageScore =
            totalQuestions > 0
                ? totalScore / totalQuestions
                : 0;

        const percentage =
            maximumScore > 0
                ? (totalScore / maximumScore) * 100
                : 0;


        // ==========================================
        // DIFFICULTY STATS
        // ==========================================

        const getDifficultyStats = (
            difficulty
        ) => {
            const filtered = results.filter(
                (result) =>
                    result.difficulty?.toLowerCase() ===
                    difficulty.toLowerCase()
            );

            if (filtered.length === 0) {
                return {
                    count: 0,
                    score: 0,
                    average: 0
                };
            }

            const score = filtered.reduce(
                (sum, result) =>
                    sum + Number(result.score || 0),
                0
            );

            return {
                count: filtered.length,
                score,
                average:
                    score / filtered.length
            };
        };


        // ==========================================
        // UNDERSTANDING COUNTS
        // ==========================================

        const understandingCounts = {
            Excellent: 0,
            Good: 0,
            Average: 0,
            Weak: 0
        };

        results.forEach((result) => {
            const level =
                result.understandingLevel;

            if (
                level &&
                understandingCounts[level] !==
                    undefined
            ) {
                understandingCounts[level]++;
            }
        });


        // ==========================================
        // HINT STATS
        // ==========================================

        const totalHintsUsed =
            results.reduce(
                (total, result) =>
                    total +
                    Number(result.hintsUsed || 0),
                0
            );

        const questionsWithHints =
            results.filter(
                (result) =>
                    Number(result.hintsUsed || 0) > 0
            ).length;


        // ==========================================
        // EXAMINER MODES
        // ==========================================

        const examinerModes = {};

        results.forEach((result) => {
            const mode =
                result.examinerMode ||
                "Friendly";

            examinerModes[mode] =
                (examinerModes[mode] || 0) + 1;
        });


        // ==========================================
        // STRONG / WEAK AREAS
        // ==========================================

        const strongResults =
            results.filter(
                (result) =>
                    Number(result.score || 0) >= 8
            );

        const weakResults =
            results.filter(
                (result) =>
                    Number(result.score || 0) < 6
            );


        // ==========================================
        // PERFORMANCE
        // ==========================================

        let performance =
            "Needs Improvement";

        let performanceMessage =
            "Focus on the concepts where your answers were weaker.";

        if (percentage >= 80) {
            performance =
                "Excellent Performance";

            performanceMessage =
                "You demonstrated strong understanding across the Viva.";

        } else if (percentage >= 60) {
            performance =
                "Good Performance";

            performanceMessage =
                "You have a good understanding, but some areas can be improved.";

        } else if (percentage >= 40) {
            performance =
                "Average Performance";

            performanceMessage =
                "You understand some concepts, but more practice is recommended.";
        }


        // ==========================================
        // SEMANTIC DIFF COUNTS
        // ==========================================

        const totalMatchedConcepts =
            results.reduce(
                (total, result) =>
                    total +
                    (
                        Array.isArray(
                            result.matchedConcepts
                        )
                            ? result.matchedConcepts.length
                            : 0
                    ),
                0
            );

        const totalMissingConcepts =
            results.reduce(
                (total, result) =>
                    total +
                    (
                        Array.isArray(
                            result.missingConcepts
                        )
                            ? result.missingConcepts.length
                            : 0
                    ),
                0
            );

        const totalIncorrectConcepts =
            results.reduce(
                (total, result) =>
                    total +
                    (
                        Array.isArray(
                            result.incorrectConcepts
                        )
                            ? result.incorrectConcepts.length
                            : 0
                    ),
                0
            );


        return {
            totalQuestions,
            totalScore,
            maximumScore,
            averageScore,
            percentage,

            performance,
            performanceMessage,

            easyStats:
                getDifficultyStats("easy"),

            mediumStats:
                getDifficultyStats("medium"),

            hardStats:
                getDifficultyStats("hard"),

            strongResults,
            weakResults,

            understandingCounts,

            totalHintsUsed,
            questionsWithHints,

            examinerModes,

            totalMatchedConcepts,
            totalMissingConcepts,
            totalIncorrectConcepts
        };
    }, [results]);


    // ==========================================
    // DOWNLOAD PDF REPORT
    // ==========================================

    const downloadPDF = () => {
        try {
            const doc = new jsPDF();

            const pageWidth =
                doc.internal.pageSize.getWidth();

            const pageHeight =
                doc.internal.pageSize.getHeight();

            const margin = 15;

            const contentWidth =
                pageWidth - margin * 2;

            let y = 20;


            // ==========================================
            // HELPER FUNCTIONS
            // ==========================================

            const checkPageBreak = (
                requiredSpace = 20
            ) => {
                if (
                    y + requiredSpace >
                    pageHeight - 15
                ) {
                    doc.addPage();
                    y = 20;
                }
            };


            const addText = (
                text,
                fontSize = 10,
                spacing = 6
            ) => {
                doc.setFontSize(fontSize);

                const lines =
                    doc.splitTextToSize(
                        String(text || "N/A"),
                        contentWidth
                    );

                checkPageBreak(
                    lines.length * 5 +
                    spacing
                );

                doc.text(
                    lines,
                    margin,
                    y
                );

                y +=
                    lines.length * 5 +
                    spacing;
            };


            const addSectionTitle = (
                title
            ) => {
                checkPageBreak(20);

                doc.setFontSize(15);
                doc.setFont("helvetica", "bold");

                doc.text(
                    title,
                    margin,
                    y
                );

                y += 8;

                doc.setFont("helvetica", "normal");
            };


            // ==========================================
            // PDF HEADER
            // ==========================================

            doc.setFont("helvetica", "bold");
            doc.setFontSize(22);

            doc.text(
                "AI Viva Assessment Report",
                margin,
                y
            );

            y += 10;

            doc.setFont("helvetica", "normal");
            doc.setFontSize(11);

            doc.text(
                "AI-powered Viva performance analysis",
                margin,
                y
            );

            y += 15;


            // ==========================================
            // OVERALL SUMMARY
            // ==========================================

            addSectionTitle(
                "Overall Summary"
            );

            addText(
                `Total Questions: ${metrics.totalQuestions}`
            );

            addText(
                `Total Score: ${metrics.totalScore}/${metrics.maximumScore}`
            );

            addText(
                `Average Score: ${metrics.averageScore.toFixed(1)}/10`
            );

            addText(
                `Percentage: ${metrics.percentage.toFixed(1)}%`
            );

            addText(
                `Performance: ${metrics.performance}`
            );

            addText(
                `Summary: ${metrics.performanceMessage}`,
                10,
                10
            );


            // ==========================================
            // UNDERSTANDING CHECK
            // ==========================================

            addSectionTitle(
                "Understanding Check"
            );

            addText(
                `Excellent: ${metrics.understandingCounts.Excellent} question(s)`
            );

            addText(
                `Good: ${metrics.understandingCounts.Good} question(s)`
            );

            addText(
                `Average: ${metrics.understandingCounts.Average} question(s)`
            );

            addText(
                `Weak: ${metrics.understandingCounts.Weak} question(s)`,
                10,
                10
            );


            // ==========================================
            // DIFFICULTY PERFORMANCE
            // ==========================================

            addSectionTitle(
                "Difficulty-wise Performance"
            );

            addText(
                `Easy: ${
                    metrics.easyStats.count > 0
                        ? `${metrics.easyStats.average.toFixed(1)}/10`
                        : "N/A"
                } (${metrics.easyStats.count} question(s))`
            );

            addText(
                `Medium: ${
                    metrics.mediumStats.count > 0
                        ? `${metrics.mediumStats.average.toFixed(1)}/10`
                        : "N/A"
                } (${metrics.mediumStats.count} question(s))`
            );

            addText(
                `Hard: ${
                    metrics.hardStats.count > 0
                        ? `${metrics.hardStats.average.toFixed(1)}/10`
                        : "N/A"
                } (${metrics.hardStats.count} question(s))`,
                10,
                10
            );


            // ==========================================
            // AI IDEAL ANSWER ANALYSIS
            // ==========================================

            addSectionTitle(
                "AI Ideal-Answer Analysis"
            );

            addText(
                `Matched Concepts: ${metrics.totalMatchedConcepts}`
            );

            addText(
                `Missing Concepts: ${metrics.totalMissingConcepts}`
            );

            addText(
                `Incorrect Concepts: ${metrics.totalIncorrectConcepts}`,
                10,
                10
            );


            // ==========================================
            // SESSION ANALYSIS
            // ==========================================

            addSectionTitle(
                "Session Analysis"
            );

            addText(
                `Total Hints Used: ${metrics.totalHintsUsed}`
            );

            addText(
                `Questions Using Hints: ${metrics.questionsWithHints}`
            );

            Object.keys(
                metrics.examinerModes
            ).forEach((mode) => {
                addText(
                    `${mode}: ${metrics.examinerModes[mode]} question(s)`
                );
            });


            // ==========================================
            // STRONG AREAS
            // ==========================================

            addSectionTitle(
                "Strong Areas"
            );

            if (
                metrics.strongResults.length === 0
            ) {
                addText(
                    "No high-scoring answers yet."
                );
            } else {
                metrics.strongResults.forEach(
                    (result, index) => {
                        addText(
                            `${index + 1}. ${result.score}/10 - ${result.question}`,
                            10,
                            7
                        );
                    }
                );
            }


            // ==========================================
            // AREAS TO IMPROVE
            // ==========================================

            addSectionTitle(
                "Areas to Improve"
            );

            if (
                metrics.weakResults.length === 0
            ) {
                addText(
                    "No major weak areas detected."
                );
            } else {
                metrics.weakResults.forEach(
                    (result, index) => {
                        addText(
                            `${index + 1}. ${result.score}/10 - ${result.question}`,
                            10,
                            7
                        );
                    }
                );
            }


            // ==========================================
            // QUESTION-WISE PERFORMANCE
            // ==========================================

            addSectionTitle(
                "Question-wise Performance"
            );

            results.forEach(
                (result, index) => {

                    checkPageBreak(35);

                    doc.setFont(
                        "helvetica",
                        "bold"
                    );

                    doc.setFontSize(13);

                    doc.text(
                        `Question ${index + 1}`,
                        margin,
                        y
                    );

                    y += 7;

                    doc.setFont(
                        "helvetica",
                        "normal"
                    );


                    // Question
                    addText(
                        `Question: ${result.question || "N/A"}`,
                        10,
                        6
                    );


                    // Score
                    addText(
                        `Score: ${result.score || 0}/10`,
                        10,
                        6
                    );


                    // Difficulty
                    addText(
                        `Difficulty: ${
                            result.difficulty ||
                            "Medium"
                        }`,
                        10,
                        6
                    );


                    // Type
                    addText(
                        `Type: ${
                            result.type ||
                            "Viva"
                        }`,
                        10,
                        6
                    );


                    // Examiner Mode
                    addText(
                        `Examiner Mode: ${
                            result.examinerMode ||
                            "Friendly"
                        }`,
                        10,
                        6
                    );


                    // Hints
                    addText(
                        `Hints Used: ${
                            result.hintsUsed ||
                            0
                        }`,
                        10,
                        6
                    );


                    // Understanding
                    addText(
                        `Understanding Level: ${
                            result.understandingLevel ||
                            "N/A"
                        }`,
                        10,
                        6
                    );


                    if (
                        result.understandingReason
                    ) {
                        addText(
                            `Understanding Reason: ${result.understandingReason}`,
                            10,
                            6
                        );
                    }


                    // User Answer
                    addText(
                        `Your Answer: ${
                            result.userAnswer ||
                            "No answer submitted."
                        }`,
                        10,
                        7
                    );


                    // Ideal Answer
                    addText(
                        `Ideal Answer: ${
                            result.idealAnswer ||
                            "N/A"
                        }`,
                        10,
                        7
                    );


                    // Matched Concepts
                    addText(
                        "Matched Concepts:",
                        10,
                        4
                    );

                    if (
                        Array.isArray(
                            result.matchedConcepts
                        ) &&
                        result.matchedConcepts.length >
                            0
                    ) {
                        result.matchedConcepts.forEach(
                            (concept) => {
                                addText(
                                    `- ${concept}`,
                                    10,
                                    4
                                );
                            }
                        );
                    } else {
                        addText(
                            "None",
                            10,
                            5
                        );
                    }


                    // Missing Concepts
                    addText(
                        "Missing Concepts:",
                        10,
                        4
                    );

                    if (
                        Array.isArray(
                            result.missingConcepts
                        ) &&
                        result.missingConcepts.length >
                            0
                    ) {
                        result.missingConcepts.forEach(
                            (concept) => {
                                addText(
                                    `- ${concept}`,
                                    10,
                                    4
                                );
                            }
                        );
                    } else {
                        addText(
                            "None",
                            10,
                            5
                        );
                    }


                    // Incorrect Concepts
                    addText(
                        "Incorrect Concepts:",
                        10,
                        4
                    );

                    if (
                        Array.isArray(
                            result.incorrectConcepts
                        ) &&
                        result.incorrectConcepts.length >
                            0
                    ) {
                        result.incorrectConcepts.forEach(
                            (concept) => {
                                addText(
                                    `- ${concept}`,
                                    10,
                                    4
                                );
                            }
                        );
                    } else {
                        addText(
                            "None",
                            10,
                            5
                        );
                    }


                    // AI Feedback
                    if (result.feedback) {
                        addText(
                            `AI Feedback: ${result.feedback}`,
                            10,
                            7
                        );
                    }


                    // Improvement
                    if (result.improvement) {
                        addText(
                            `How to Improve: ${result.improvement}`,
                            10,
                            10
                        );
                    }


                    // Separator
                    checkPageBreak(10);

                    doc.setDrawColor(
                        180,
                        180,
                        180
                    );

                    doc.line(
                        margin,
                        y,
                        pageWidth - margin,
                        y
                    );

                    y += 10;
                }
            );


            // ==========================================
            // FINAL SUMMARY
            // ==========================================

            addSectionTitle(
                "Final Summary"
            );

            addText(
                `You completed ${metrics.totalQuestions} questions.`
            );

            addText(
                `Your final score is ${metrics.totalScore}/${metrics.maximumScore}.`
            );

            addText(
                `Overall percentage: ${metrics.percentage.toFixed(1)}%.`
            );

            addText(
                metrics.performanceMessage,
                10,
                10
            );


            // ==========================================
            // FOOTER ON ALL PAGES
            // ==========================================

            const totalPages =
                doc.internal.getNumberOfPages();

            for (
                let page = 1;
                page <= totalPages;
                page++
            ) {
                doc.setPage(page);

                doc.setFontSize(8);
                doc.setFont(
                    "helvetica",
                    "normal"
                );

                doc.text(
                    `AI Viva Assessment Report - Page ${page} of ${totalPages}`,
                    margin,
                    pageHeight - 8
                );
            }


            // ==========================================
            // SAVE PDF
            // ==========================================

            doc.save(
                "AI-Viva-Assessment-Report.pdf"
            );

        } catch (error) {
            console.error(
                "PDF generation failed:",
                error
            );

            alert(
                "Failed to generate PDF report."
            );
        }
    };


    // ==========================================
    // START NEW VIVA
    // ==========================================

    const handleStartNewViva = () => {
        localStorage.removeItem(
            `vivaResults_${documentId}`
        );

        navigate("/");
    };


    // ==========================================
    // LOADING
    // ==========================================

    if (loading) {
        return (
            <div
                className="status"
                style={{
                    padding: "50px",
                    textAlign: "center"
                }}
            >
                <h2>
                    Loading Report...
                </h2>
            </div>
        );
    }


    // ==========================================
    // NO RESULTS
    // ==========================================

    if (results.length === 0) {
        return (
            <div
                className="status"
                style={{
                    padding: "50px",
                    textAlign: "center"
                }}
            >
                <h2>
                    No Viva Results Found
                </h2>

                <p>
                    Please complete the Viva first.
                </p>

                <button
                    onClick={() =>
                        navigate(
                            `/questions/${documentId}`
                        )
                    }
                >
                    Back to Questions
                </button>
            </div>
        );
    }


    // ==========================================
    // MAIN REPORT
    // ==========================================

    return (
        <div className="report-page">

            <div className="report-container">


                {/* ==================================
                    HEADER
                ================================== */}

                <div className="report-header">

                    <h1>
                        Viva Final Report
                    </h1>

                    <p>
                        AI-powered performance analysis
                    </p>

                    <div style={{ marginTop: "15px", display: "flex", gap: "10px" }}>
                        <button onClick={downloadPDF} className="btn-primary">
                            Download PDF Report
                        </button>

                        <button onClick={handleStartNewViva} className="btn-secondary">
                            Start New Viva
                        </button>
                    </div>

                </div>


                {/* ==================================
                    OVERALL SUMMARY
                ================================== */}

                <div className="report-summary">

                    <div className="report-stat">
                        <h3>
                            Total Questions
                        </h3>

                        <strong>
                            {metrics.totalQuestions}
                        </strong>
                    </div>


                    <div className="report-stat">
                        <h3>
                            Total Score
                        </h3>

                        <strong>
                            {metrics.totalScore} /{" "}
                            {metrics.maximumScore}
                        </strong>
                    </div>


                    <div className="report-stat">
                        <h3>
                            Average
                        </h3>

                        <strong>
                            {metrics.averageScore.toFixed(
                                1
                            )}
                            /10
                        </strong>
                    </div>


                    <div className="report-stat">
                        <h3>
                            Percentage
                        </h3>

                        <strong>
                            {metrics.percentage.toFixed(
                                1
                            )}
                            %
                        </strong>
                    </div>

                </div>


                {/* ==================================
                    PERFORMANCE
                ================================== */}

                <div className="performance-box">

                    <h2>
                        {metrics.performance}
                    </h2>

                    <p>
                        {metrics.performanceMessage}
                    </p>

                </div>


                {/* ==================================
                    UNDERSTANDING CHECK
                ================================== */}

                <div className="difficulty-section">

                    <h2>
                        Understanding Check
                    </h2>

                    <div className="difficulty-grid">

                        <div className="difficulty-card">
                            <h3>
                                Excellent
                            </h3>

                            <strong>
                                {
                                    metrics
                                        .understandingCounts
                                        .Excellent
                                }
                            </strong>

                            <p>
                                Questions
                            </p>
                        </div>


                        <div className="difficulty-card">
                            <h3>
                                Good
                            </h3>

                            <strong>
                                {
                                    metrics
                                        .understandingCounts
                                        .Good
                                }
                            </strong>

                            <p>
                                Questions
                            </p>
                        </div>


                        <div className="difficulty-card">
                            <h3>
                                Average
                            </h3>

                            <strong>
                                {
                                    metrics
                                        .understandingCounts
                                        .Average
                                }
                            </strong>

                            <p>
                                Questions
                            </p>
                        </div>


                        <div className="difficulty-card">
                            <h3>
                                Weak
                            </h3>

                            <strong>
                                {
                                    metrics
                                        .understandingCounts
                                        .Weak
                                }
                            </strong>

                            <p>
                                Questions
                            </p>
                        </div>

                    </div>

                </div>


                {/* ==================================
                    QUESTION-WISE BREAKDOWN
                ================================== */}

                <div className="questions-breakdown-section" style={{ marginTop: "30px" }}>

                    <h2>
                        Question-wise Breakdown
                    </h2>

                    {results.map((result, index) => (
                        <div
                            key={index}
                            className="question-card"
                            style={{
                                border: "1px solid #ddd",
                                padding: "15px",
                                borderRadius: "8px",
                                marginBottom: "15px",
                                background: "#fafafa"
                            }}
                        >
                            <h3>
                                Q{index + 1}: {result.question}
                            </h3>

                            <p>
                                <strong>Score:</strong> {result.score || 0}/10 |{" "}
                                <strong>Difficulty:</strong> {result.difficulty || "Medium"} |{" "}
                                <strong>Understanding:</strong> {result.understandingLevel || "N/A"}
                            </p>

                            <p>
                                <strong>Your Answer:</strong> {result.userAnswer || "No answer submitted."}
                            </p>

                            <p>
                                <strong>Ideal Answer:</strong> {result.idealAnswer || "N/A"}
                            </p>

                            {result.feedback && (
                                <p>
                                    <strong>AI Feedback:</strong> {result.feedback}
                                </p>
                            )}

                            {result.improvement && (
                                <p>
                                    <strong>How to Improve:</strong> {result.improvement}
                                </p>
                            )}
                        </div>
                    ))}

                </div>

            </div>

        </div>
    );
}

export default Report;