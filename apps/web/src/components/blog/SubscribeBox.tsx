import { useState } from "react";
import { subscribeEmail } from "@/lib/supabase";

interface SubscribeBoxProps {
  variant?: "banner" | "compact";
}

export default function SubscribeBox({
  variant = "banner",
}: SubscribeBoxProps) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<
    "idle" | "loading" | "success" | "error"
  >("idle");
  const [message, setMessage] = useState("");

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!email || !email.includes("@")) return;
    setStatus("loading");
    try {
      const result = await subscribeEmail(email);
      setStatus(result.success ? "success" : "error");
      setMessage(result.message);
      if (result.success) setEmail("");
    } catch {
      setStatus("error");
      setMessage("Unable to subscribe at this moment. Please try again.");
    }
  }

  return (
    <section
      className={`subscribe-box subscribe-${variant}`}
      aria-label="Subscribe to writing updates"
    >
      <div className="subscribe-content">
        <div className="subscribe-badge">
          <span className="subscribe-dot" aria-hidden="true"></span>
          <span>Newsletter</span>
        </div>
        <h3 className="subscribe-title">Get the next post in your inbox.</h3>
        <p className="subscribe-desc">
          I write when there is something genuinely useful to explain: an implementation detail, a database failure mode, or an architectural trade-off worth documenting. Zero spam.
        </p>
      </div>
      {status === "success" ? (
        <div className="subscribe-success" role="status">
          <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" style={{ width: 16, height: 16, stroke: "currentColor", fill: "none", strokeWidth: 2 }}>
            <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>{message || "Thank you! Welcome to the list."}</span>
        </div>
      ) : (
        <form className="subscribe-form" onSubmit={handleSubmit}>
          <div className="subscribe-input-wrap">
            <label className="sr-only" htmlFor={`subscription-${variant}`}>
              Email address
            </label>
            <input
              id={`subscription-${variant}`}
              type="email"
              className="subscribe-input"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              required
              disabled={status === "loading"}
              autoComplete="email"
            />
            <button
              type="submit"
              className="subscribe-btn"
              disabled={status === "loading"}
            >
              {status === "loading" ? "Joining..." : "Subscribe"}
            </button>
          </div>
          {status === "error" && (
            <p className="subscribe-error" role="alert">
              {message}
            </p>
          )}
        </form>
      )}
    </section>
  );
}
