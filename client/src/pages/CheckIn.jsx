import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, bookingCode, formatTime } from "../api.js";
import Icon from "../components/Icon.jsx";
import usePageTitle from "../usePageTitle.js";

// Organizers scan tickets here. Works with a phone camera (where the browser
// supports it) or any barcode scanner / app that types the code into the box.
export default function CheckIn() {
  usePageTitle("Scan tickets");
  const [token, setToken] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [camError, setCamError] = useState("");
  const video = useRef(null);
  const inputRef = useRef(null);
  const canScan = typeof window !== "undefined" && "BarcodeDetector" in window && navigator.mediaDevices?.getUserMedia;

  const check = async (value) => {
    const t = value.trim();
    if (!t || busy) return;
    setBusy(true);
    try {
      setResult(await api("/bookings/check-in", { method: "POST", body: { token: t } }));
    } catch (e) {
      setResult({ result: e.data?.result || "invalid", ...(e.data || {}), msg: e.message });
    } finally {
      setBusy(false);
      setToken("");
      inputRef.current?.focus();
    }
  };

  useEffect(() => {
    if (!scanning) return;
    let stream, timer, stopped = false;
    const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } })
      .then((s) => {
        stream = s;
        if (stopped) return s.getTracks().forEach((t) => t.stop());
        video.current.srcObject = s;
        video.current.play();
        let last = "";
        timer = setInterval(async () => {
          const codes = await detector.detect(video.current).catch(() => []);
          const v = codes[0]?.rawValue;
          if (v && v !== last) { last = v; check(v); }
        }, 400);
      })
      .catch(() => { setCamError("Camera access was blocked. Type or paste the code instead."); setScanning(false); });
    return () => { stopped = true; clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanning]);

  const tone = result?.result === "ok" ? "ok" : result?.result === "used" ? "used" : "bad";

  return (
    <div className="page narrow">
      <Link to="/organizer" className="back"><Icon name="back" /> Dashboard</Link>
      <div className="page-head">
        <h1>Check in guests</h1>
        <p className="muted">Scan the QR code on each ticket. Every ticket can only be let in once.</p>
      </div>

      <div className="card">
        {canScan && (
          <div className="scanner">
            {scanning ? (
              <>
                <video ref={video} muted playsInline />
                <button className="btn btn-ghost btn-sm" onClick={() => setScanning(false)}>Stop camera</button>
              </>
            ) : (
              <button className="btn btn-dark btn-block" onClick={() => { setCamError(""); setScanning(true); }}>
                Scan with camera
              </button>
            )}
          </div>
        )}
        {camError && <div className="alert alert-warn">{camError}</div>}
        <form onSubmit={(e) => { e.preventDefault(); check(token); }}>
          <label>
            Ticket code
            <input ref={inputRef} value={token} onChange={(e) => setToken(e.target.value)} placeholder="TKT-…" autoFocus spellCheck={false} />
          </label>
          <button className="btn btn-primary btn-block" disabled={busy || !token.trim()}>{busy ? "Checking…" : "Check ticket"}</button>
        </form>
      </div>

      {result && (
        <div className={`scan-result ${tone}`} role="status" aria-live="assertive">
          <h2>{tone === "ok" ? "Let them in" : tone === "used" ? "Already used" : "Not valid"}</h2>
          <p>
            {tone === "used" && result.checkedInAt ? `This ticket was scanned at ${formatTime(result.checkedInAt)}.` : result.msg}
          </p>
          {result.bookingId && (
            <dl className="details">
              <dt>Event</dt><dd>{result.event}</dd>
              {result.attendee && <><dt>Name</dt><dd>{result.attendee}</dd></>}
              <dt>Admits</dt><dd>{result.seats?.length ? `Seats ${result.seats.join(", ")}` : `${result.quantity} × General admission`}</dd>
              <dt>Booking</dt><dd>{bookingCode(result.bookingId)}</dd>
            </dl>
          )}
        </div>
      )}
    </div>
  );
}
