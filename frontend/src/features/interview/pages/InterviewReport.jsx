// import React from 'react'

// export default function InterviewReport() {
//   return (
//     <div>InterviewReport</div>
//   )
// }

import React, { useEffect, useRef, useState } from "react";
import "../style/InterviewReport.scss";
import { useInterview } from "../hooks/useInterview.js";
import { Link, useParams } from "react-router";
import { sendInterviewAssistantMessage } from "../services/interview.api.js";

const NAV_ITEMS = [
  {
    id: "technical",
    label: "Technical Questions",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polyline points="16 18 22 12 16 6" />
        <polyline points="8 6 2 12 8 18" />
      </svg>
    ),
  },
  {
    id: "behavioral",
    label: "Behavioral Questions",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    ),
  },
  {
    id: "roadmap",
    label: "Road Map",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polygon points="3 11 22 2 13 21 11 13 3 11" />
      </svg>
    ),
  },
];

// ── Sub-components ────────────────────────────────────────────────────────────
const QuestionCard = ({ item, index }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="q-card">
      <div className="q-card__header" onClick={() => setOpen((o) => !o)}>
        <span className="q-card__index">Q{index + 1}</span>
        <p className="q-card__question">{item.question}</p>
        <span
          className={`q-card__chevron ${open ? "q-card__chevron--open" : ""}`}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </span>
      </div>
      {open && (
        <div className="q-card__body">
          <div className="q-card__section">
            <span className="q-card__tag q-card__tag--intention">
              Intention
            </span>
            <p>{item.intention}</p>
          </div>
          <div className="q-card__section">
            <span className="q-card__tag q-card__tag--answer">
              Model Answer
            </span>
            <p>{item.answer}</p>
          </div>
        </div>
      )}
    </div>
  );
};

const RoadMapDay = ({ day }) => (
  <div className="roadmap-day">
    <div className="roadmap-day__header">
      <span className="roadmap-day__badge">Day {day.day}</span>
      <h3 className="roadmap-day__focus">{day.focus}</h3>
    </div>
    <ul className="roadmap-day__tasks">
      {day.tasks.map((task, i) => (
        <li key={i}>
          <span className="roadmap-day__bullet" />
          {task}
        </li>
      ))}
    </ul>
  </div>
);

const ReportSummaryContent = ({ report, scoreColor }) => (
  <>
    <div className="match-score">
      <p className="match-score__label">Match Score</p>
      <div className={`match-score__ring ${scoreColor}`}>
        <span className="match-score__value">{report.matchScore}</span>
        <span className="match-score__pct">%</span>
      </div>
      <p className="match-score__sub">Strong match for this role</p>
    </div>

    <div className="sidebar-divider" />

    <div className="skill-gaps">
      <p className="skill-gaps__label">Skill Gaps</p>
      <div className="skill-gaps__list">
        {report.skillGaps.map((gap, i) => (
          <span key={i} className={`skill-tag skill-tag--${gap.severity}`}>
            {gap.skill}
          </span>
        ))}
      </div>
    </div>
  </>
);

// ── Main Component ────────────────────────────────────────────────────────────
const InterviewReport = () => {
  const { interviewId } = useParams();
  const [activeNav, setActiveNav] = useState("technical");
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatPending, setChatPending] = useState(false);
  const [chatError, setChatError] = useState("");
  const chatEndRef = useRef(null);
  const chatInputRef = useRef(null);
  const activeInterviewIdRef = useRef(interviewId);
  const { report, loading, handleGenerateResumePdf } = useInterview();

  useEffect(() => {
    activeInterviewIdRef.current = interviewId;
    setAssistantOpen(false);
    setChatMessages([]);
    setChatInput("");
    setChatPending(false);
    setChatError("");
  }, [interviewId]);

  useEffect(() => {
    if (assistantOpen) {
      chatInputRef.current?.focus();
    }
  }, [assistantOpen]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, chatPending]);

  useEffect(() => {
    if (!assistantOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setAssistantOpen(false);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [assistantOpen]);

  const handleSendMessage = async (event) => {
    event.preventDefault();
    const question = chatInput.trim();
    if (!question || chatPending) return;

    const requestInterviewId = interviewId;
    const nextMessages = [...chatMessages, { role: "user", content: question }];
    setChatMessages(nextMessages);
    setChatInput("");
    setChatError("");
    setChatPending(true);

    try {
      const { answer } = await sendInterviewAssistantMessage(
        requestInterviewId,
        nextMessages.slice(-11),
      );
      if (activeInterviewIdRef.current !== requestInterviewId) return;
      setChatMessages((currentMessages) => [
        ...currentMessages,
        { role: "assistant", content: answer },
      ]);
    } catch (error) {
      if (activeInterviewIdRef.current !== requestInterviewId) return;
      setChatError(
        error.response?.data?.message ||
          "Unable to get an answer right now. Please try again.",
      );
    } finally {
      if (activeInterviewIdRef.current === requestInterviewId) {
        setChatPending(false);
      }
    }
  };

  if (loading || !report) {
    return (
      <main
        className="loading-screen report-loading-screen"
        role="status"
        aria-label="Loading interview plan"
        aria-live="polite"
      >
        <div className="report-loader" aria-hidden="true">
          <span className="report-loader__orbit report-loader__orbit--outer" />
          <span className="report-loader__orbit report-loader__orbit--inner" />
          <span className="report-loader__core" />
        </div>
      </main>
    );
  }

  const scoreColor =
    report.matchScore >= 80
      ? "score--high"
      : report.matchScore >= 60
        ? "score--mid"
        : "score--low";

  return (
    <div className="interview-page">
      <div className="interview-layout">
        {/* ── Left Nav ── */}
        <nav className="interview-nav">
          <div className="nav-content">
            <Link
              className="report-back-link"
              to="/home"
              aria-label="Back to Interview Home"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polyline points="15 18 9 12 15 6" />
                <line x1="9" y1="12" x2="21" y2="12" />
              </svg>
              <span>Back</span>
            </Link>
            <p className="interview-nav__label">Sections</p>
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                className={`interview-nav__item ${activeNav === item.id ? "interview-nav__item--active" : ""}`}
                onClick={() => setActiveNav(item.id)}
              >
                <span className="interview-nav__icon">{item.icon}</span>
                {item.label}
              </button>
            ))}
          </div>
          <button
            onClick={() => {
              handleGenerateResumePdf(interviewId);
            }}
            className="button primary-button"
          >
            <svg
              height={"0.8rem"}
              style={{ marginRight: "0.8rem" }}
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d="M10.6144 17.7956 11.492 15.7854C12.2731 13.9966 13.6789 12.5726 15.4325 11.7942L17.8482 10.7219C18.6162 10.381 18.6162 9.26368 17.8482 8.92277L15.5079 7.88394C13.7092 7.08552 12.2782 5.60881 11.5105 3.75894L10.6215 1.61673C10.2916.821765 9.19319.821767 8.8633 1.61673L7.97427 3.75892C7.20657 5.60881 5.77553 7.08552 3.97685 7.88394L1.63658 8.92277C.868537 9.26368.868536 10.381 1.63658 10.7219L4.0523 11.7942C5.80589 12.5726 7.21171 13.9966 7.99275 15.7854L8.8704 17.7956C9.20776 18.5682 10.277 18.5682 10.6144 17.7956ZM19.4014 22.6899 19.6482 22.1242C20.0882 21.1156 20.8807 20.3125 21.8695 19.8732L22.6299 19.5353C23.0412 19.3526 23.0412 18.7549 22.6299 18.5722L21.9121 18.2532C20.8978 17.8026 20.0911 16.9698 19.6586 15.9269L19.4052 15.3156C19.2285 14.8896 18.6395 14.8896 18.4628 15.3156L18.2094 15.9269C17.777 16.9698 16.9703 17.8026 15.956 18.2532L15.2381 18.5722C14.8269 18.7549 14.8269 19.3526 15.2381 19.5353L15.9985 19.8732C16.9874 20.3125 17.7798 21.1156 18.2198 22.1242L18.4667 22.6899C18.6473 23.104 19.2207 23.104 19.4014 22.6899Z"></path>
            </svg>
            Download Resume
          </button>
        </nav>

        <div className="interview-divider" />

        {/* ── Center Content ── */}
        <main
          className={`interview-content${assistantOpen ? " interview-content--assistant-open" : ""}`}
        >
          {activeNav === "technical" && (
            <section>
              <div className="content-header">
                <h2>Technical Questions</h2>
                <span className="content-header__count">
                  {report.technicalQuestions.length} questions
                </span>
              </div>
              <div className="q-list">
                {report.technicalQuestions.map((q, i) => (
                  <QuestionCard key={i} item={q} index={i} />
                ))}
              </div>
            </section>
          )}

          {activeNav === "behavioral" && (
            <section>
              <div className="content-header">
                <h2>Behavioral Questions</h2>
                <span className="content-header__count">
                  {report.behavioralQuestions.length} questions
                </span>
              </div>
              <div className="q-list">
                {report.behavioralQuestions.map((q, i) => (
                  <QuestionCard key={i} item={q} index={i} />
                ))}
              </div>
            </section>
          )}

          {activeNav === "roadmap" && (
            <section>
              <div className="content-header">
                <h2>Preparation Road Map</h2>
                <span className="content-header__count">
                  {report.preparationPlan.length}-day plan
                </span>
              </div>
              <div className="roadmap-list">
                {report.preparationPlan.map((day) => (
                  <RoadMapDay key={day.day} day={day} />
                ))}
              </div>
            </section>
          )}

          {assistantOpen && (
            <div className="report-summary--center">
              <ReportSummaryContent report={report} scoreColor={scoreColor} />
            </div>
          )}
        </main>

        {!assistantOpen && <div className="interview-divider" />}

        {/* ── Right Sidebar ── */}
        {!assistantOpen && (
          <aside className="interview-sidebar">
            <ReportSummaryContent report={report} scoreColor={scoreColor} />
          </aside>
        )}
      </div>

      {assistantOpen && (
        <div
          className="assistant-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setAssistantOpen(false);
          }}
        >
          <section
            className="assistant-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="assistant-title"
          >
            <header className="assistant-panel__header">
              <div>
                <span className="assistant-panel__eyebrow">Interview prep</span>
                <h2 id="assistant-title">AI Assistant</h2>
                <p>Ask a follow-up about your report or preparation.</p>
              </div>
              <button
                type="button"
                className="assistant-panel__close"
                aria-label="Close AI assistant"
                onClick={() => setAssistantOpen(false)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m18 6-12 12M6 6l12 12" />
                </svg>
              </button>
            </header>

            <div className="assistant-panel__messages" aria-live="polite">
              {chatMessages.length === 0 && (
                <div className="assistant-panel__welcome">
                  <span className="assistant-panel__sparkle" aria-hidden="true">
                    <svg viewBox="0 0 24 24">
                      <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
                      <path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" />
                    </svg>
                  </span>
                  <h3>How can I help you prepare?</h3>
                  <p>
                    I can explain your skill gaps, discuss interview questions,
                    or help you plan your next steps using this report.
                  </p>
                </div>
              )}
              {chatMessages.map((message, index) => (
                <div
                  key={`${message.role}-${index}`}
                  className={`assistant-message assistant-message--${message.role}`}
                >
                  {message.content}
                </div>
              ))}
              {chatPending && (
                <div className="assistant-message assistant-message--assistant assistant-message--typing" role="status">
                  <span />
                  <span />
                  <span />
                  <span className="visually-hidden">Assistant is thinking</span>
                </div>
              )}
              {chatError && (
                <p className="assistant-panel__error" role="alert">{chatError}</p>
              )}
              <div ref={chatEndRef} />
            </div>

            <form className="assistant-panel__composer" onSubmit={handleSendMessage}>
              <label className="visually-hidden" htmlFor="assistant-question">
                Ask the AI assistant
              </label>
              <textarea
                id="assistant-question"
                ref={chatInputRef}
                value={chatInput}
                onChange={(event) => setChatInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form.requestSubmit();
                  }
                }}
                maxLength={2000}
                placeholder="Ask a question..."
                rows={2}
                disabled={chatPending}
              />
              <button
                type="submit"
                aria-label="Send message"
                disabled={chatPending || !chatInput.trim()}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M22 2 11 13" />
                  <path d="m22 2-7 20-4-9-9-4Z" />
                </svg>
              </button>
              <span className="assistant-panel__hint">
                Answers are AI-generated; verify important details.
              </span>
            </form>
          </section>
        </div>
      )}

      <button
        type="button"
        className={`assistant-launcher${assistantOpen ? " assistant-launcher--open" : ""}`}
        aria-label={assistantOpen ? "Close AI assistant" : "Open AI assistant"}
        aria-expanded={assistantOpen}
        onClick={() => setAssistantOpen((open) => !open)}
      >
        {assistantOpen ? (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m18 6-12 12M6 6l12 12" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 8.7 4a8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z" />
          </svg>
        )}
        <span>Ask AI</span>
      </button>
    </div>
  );
};

export default InterviewReport;
