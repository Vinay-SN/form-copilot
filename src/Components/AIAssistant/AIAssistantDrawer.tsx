import React, { useState } from "react";
import styles from "./AIAssistantDrawer.module.scss";

export const AIAssistantDrawer: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [chatHistory, setChatHistory] = useState<
    Array<{ sender: "user" | "agent"; text: string }>
  >([
    {
      sender: "agent",
      text: "Hi! Have questions about filling out this form? Ask me anything!",
    },
  ]);

  const handleAsk = async () => {
    if (!query.trim() || loading) return;

    const userText = query;
    setQuery("");

    setChatHistory((prev) => [
      ...prev,
      { sender: "user", text: userText },
      { sender: "agent", text: "" },
    ]);
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: 'POST',
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ question: userText })
      });
      if (!response.ok) {
        const isClientError = response.status >= 400 && response.status < 500;
        const isOurUnavailableMessage = response.status === 503;
        const showServerMessage = isClientError || isOurUnavailableMessage;
        const message = showServerMessage
          ? await response.text()
          : "Sorry, something went wrong. Please try again later.";
        setChatHistory((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = {
            sender: "agent",
            text: message,
          };
          return updated;
        });
        return;
      }
      if (!response.body) {
        throw new Error("No response body");
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let accumulatedText = "";

      let result = await reader.read();
      while (!result.done) {
        accumulatedText += decoder.decode(result.value, { stream: true });
        setChatHistory((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = {
            sender: "agent",
            text: accumulatedText,
          };
          return updated;
        });
        result = await reader.read();
      }
    } catch (error) {
      console.error("Chat API error:", error);
      setChatHistory((prev) => {
        const updated = [...prev];
        updated[updated.length - 1] = {
          sender: "agent",
          text: "Sorry, I encountered a network error connecting to the assistant. Please check your connection.",
        };
        return updated;
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.wrapper}>
      {!isOpen ? (
        <button onClick={() => setIsOpen(true)} className={styles.toggleButton}>
          💬 Ask Form Copilot
        </button>
      ) : (
        <div className={styles.chatWindow}>
          <div className={styles.chatHeader}>
            <span>Form Assistant</span>
            <button
              onClick={() => setIsOpen(false)}
              className={styles.closeButton}
            >
              ✕
            </button>
          </div>

          <div className={styles.messageList}>
            {chatHistory.map((msg, idx) => (
              <div
                key={idx}
                className={`${styles.message} ${msg.sender === "user" ? styles.user : styles.agent}`}
              >
                {msg.text}
              </div>
            ))}
            {loading && (
              <div className={styles.loadingText}>Copilot is thinking...</div>
            )}
          </div>

          <div className={styles.inputContainer}>
            <input
              type="text"
              placeholder="e.g., What is SS Number?"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAsk()}
              className={styles.inputField}
            />
            <button onClick={handleAsk} className={styles.sendButton}>
              Send
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
