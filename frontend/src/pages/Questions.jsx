import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";

function Questions() {

    const { documentId } = useParams();

    const navigate = useNavigate();

    const [questions, setQuestions] = useState([]);

    const [vivaLanguage, setVivaLanguage] =
        useState("Auto Detect");

    const [loading, setLoading] =
        useState(true);

    const [error, setError] =
        useState("");


    // =====================================================
    // FETCH QUESTIONS
    // =====================================================

    useEffect(() => {

        const fetchQuestions = async () => {

            try {

                setLoading(true);

                setError("");


                console.log(
                    "Fetching questions for:",
                    documentId
                );


                const response =
                    await axios.get(
                        `http://localhost:5000/api/questions/${documentId}`
                    );


                console.log(
                    "Questions API Response:",
                    response.data
                );


                // =================================================
                // NEW RESPONSE FORMAT
                //
                // {
                //    vivaLanguage: "Hinglish",
                //    questions: [...]
                // }
                // =================================================

                if (
                    response.data &&
                    Array.isArray(
                        response.data.questions
                    )
                ) {

                    setQuestions(
                        response.data.questions
                    );


                    setVivaLanguage(
                        response.data.vivaLanguage ||
                        "Auto Detect"
                    );


                    console.log(
                        "Viva Language:",
                        response.data.vivaLanguage
                    );

                }


                // =================================================
                // OLD RESPONSE FORMAT
                //
                // [...]
                // =================================================

                else if (
                    Array.isArray(
                        response.data
                    )
                ) {

                    setQuestions(
                        response.data
                    );

                    setVivaLanguage(
                        "Auto Detect"
                    );

                }


                // =================================================
                // INVALID RESPONSE
                // =================================================

                else {

                    console.error(
                        "Invalid questions response:",
                        response.data
                    );

                    setQuestions([]);

                    setError(
                        "Questions data is not available."
                    );

                }

            } catch (error) {

                console.error(
                    "Fetch Questions Error:",
                    error
                );


                console.error(
                    "Backend Response:",
                    error.response?.data
                );


                setQuestions([]);


                setError(

                    error
                        .response
                        ?.data
                        ?.message ||

                    "Failed to load questions."

                );

            } finally {

                setLoading(false);

            }

        };


        if (documentId) {

            fetchQuestions();

        }

    }, [documentId]);


    // =====================================================
    // START VIVA
    // =====================================================

    const startViva = () => {

        navigate(
            `/viva/${documentId}`
        );

    };


    // =====================================================
    // LOADING
    // =====================================================

    if (loading) {

        return (

            <div
                className="questions-page"
            >

                <div
                    className="questions-container"
                >

                    <h2>
                        Generating Questions...
                    </h2>

                    <p>
                        Please wait while your AI viva
                        questions are loading.
                    </p>

                </div>

            </div>

        );

    }


    // =====================================================
    // ERROR
    // =====================================================

    if (error) {

        return (

            <div
                className="questions-page"
            >

                <div
                    className="questions-container"
                >

                    <h2>
                        Something went wrong
                    </h2>

                    <p>
                        {error}
                    </p>


                    <button
                        onClick={() =>
                            navigate("/upload")
                        }
                    >
                        Upload Again
                    </button>

                </div>

            </div>

        );

    }


    // =====================================================
    // NO QUESTIONS
    // =====================================================

    if (
        !Array.isArray(questions) ||
        questions.length === 0
    ) {

        return (

            <div
                className="questions-page"
            >

                <div
                    className="questions-container"
                >

                    <h2>
                        No Questions Found
                    </h2>

                    <p>
                        No viva questions were generated
                        for this document.
                    </p>


                    <button
                        onClick={() =>
                            navigate("/upload")
                        }
                    >
                        Upload New PDF
                    </button>

                </div>

            </div>

        );

    }


    // =====================================================
    // MAIN UI
    // =====================================================

    return (

        <div
            className="questions-page"
        >

            <div
                className="questions-container"
            >

                {/* =================================================
                    HEADER
                ================================================= */}

                <div
                    className="questions-header"
                >

                    <h1>
                        AI Viva Questions
                    </h1>


                    <p>
                        Your personalized viva questions
                        are ready.
                    </p>


                    {/* =============================================
                        LANGUAGE
                    ============================================= */}

                    <div
                        style={{
                            marginTop: "15px",
                            marginBottom: "20px",
                            padding: "12px 16px",
                            borderRadius: "8px",
                            border: "1px solid #ddd"
                        }}
                    >

                        <strong>
                            🌐 Viva Language:
                        </strong>

                        <span>
                            {" "}
                            {vivaLanguage}
                        </span>

                    </div>

                </div>


                {/* =================================================
                    QUESTIONS
                ================================================= */}

                <div
                    className="questions-list"
                >

                    {questions.map(
                        (question, index) => (

                            <div
                                className="question-card"
                                key={
                                    question._id ||
                                    index
                                }
                            >

                                {/* =================================
                                    QUESTION NUMBER
                                ================================= */}

                                <div
                                    className="question-number"
                                >

                                    Question{" "}
                                    {index + 1}

                                </div>


                                {/* =================================
                                    DIFFICULTY
                                ================================= */}

                                <div
                                    style={{
                                        marginBottom:
                                            "10px"
                                    }}
                                >

                                    <span>
                                        <strong>
                                            Difficulty:
                                        </strong>

                                        {" "}

                                        {question.difficulty ||
                                            "N/A"}

                                    </span>


                                    {"  "}


                                    <span>
                                        <strong>
                                            Type:
                                        </strong>

                                        {" "}

                                        {question.type ||
                                            "N/A"}

                                    </span>

                                </div>


                                {/* =================================
                                    QUESTION TEXT
                                ================================= */}

                                <h3>
                                    {question.question}
                                </h3>


                                {/* =================================
                                    MCQ OPTIONS
                                ================================= */}

                                {Array.isArray(
                                    question.options
                                ) &&
                                question.options.length >
                                    0 && (

                                    <div
                                        className="options"
                                    >

                                        {question.options.map(
                                            (
                                                option,
                                                optionIndex
                                            ) => (

                                                <div
                                                    className="option"
                                                    key={
                                                        optionIndex
                                                    }
                                                >

                                                    <strong>
                                                        {String.fromCharCode(
                                                            65 +
                                                            optionIndex
                                                        )}
                                                        .
                                                    </strong>

                                                    {" "}

                                                    {option}

                                                </div>

                                            )
                                        )}

                                    </div>

                                )}


                                {/* =================================
                                    IDEAL ANSWER
                                ================================= */}

                                <div
                                    style={{
                                        marginTop:
                                            "15px"
                                    }}
                                >

                                    <strong>
                                        Ideal Answer:
                                    </strong>

                                    <p>
                                        {question.idealAnswer ||
                                            "Not available"}
                                    </p>

                                </div>


                                {/* =================================
                                    HINT
                                ================================= */}

                                {question.hint && (

                                    <div
                                        style={{
                                            marginTop:
                                                "10px"
                                        }}
                                    >

                                        <strong>
                                            💡 Hint:
                                        </strong>

                                        <p>
                                            {question.hint}
                                        </p>

                                    </div>

                                )}

                            </div>

                        )
                    )}

                </div>


                {/* =================================================
                    START VIVA
                ================================================= */}

                <div
                    style={{
                        marginTop: "25px",
                        textAlign: "center"
                    }}
                >

                    <button
                        onClick={startViva}
                        style={{
                            padding:
                                "12px 25px",
                            border: "none",
                            borderRadius:
                                "8px",
                            cursor:
                                "pointer",
                            fontSize:
                                "16px",
                            fontWeight:
                                "600"
                        }}
                    >

                        🎤 Start Viva

                    </button>

                </div>

            </div>

        </div>

    );

}

export default Questions;