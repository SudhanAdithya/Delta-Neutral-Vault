import React, { useEffect, useState } from "react";

export default function TransactionStatus({ notifications }) {
  const [visible, setVisible] = useState([]);

  useEffect(() => {
    if (notifications.length === 0) return;
    const latest = notifications[notifications.length - 1];
    const id = Date.now();
    setVisible((prev) => [...prev, { ...latest, id }]);

    // Auto-dismiss after 6 seconds
    const timer = setTimeout(() => {
      setVisible((prev) => prev.filter((n) => n.id !== id));
    }, 6000);

    return () => clearTimeout(timer);
  }, [notifications.length]);

  const icons = {
    success: "✅",
    error: "❌",
    pending: "⏳",
  };

  return (
    <div className="toast-container" id="toast-container">
      {visible.map((n) => (
        <div key={n.id} className={`toast ${n.status}`}>
          <span className="toast-icon">{icons[n.status] || "ℹ️"}</span>
          <div>
            <div className="toast-title">
              {n.status === "success"
                ? "Transaction Complete"
                : n.status === "error"
                ? "Transaction Failed"
                : "Processing..."}
            </div>
            <div className="toast-message">{n.message}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
