import { useEffect, useState } from "react";
import { api, formatDate } from "../api.js";
import { Skeletons } from "../components/Ticket.jsx";
import usePageTitle from "../usePageTitle.js";

const TABS = [
  ["pending", "Waiting"],
  ["approved", "Approved"],
  ["rejected", "Rejected"],
];

export default function Admin() {
  usePageTitle("Admin");
  const [tab, setTab] = useState("pending");
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [notes, setNotes] = useState({});
  const [busyId, setBusyId] = useState(null);

  const load = (status = tab) => {
    setList(null);
    api(`/admin/organizer-requests?status=${status}`).then(setList).catch((e) => setError(e.message));
  };
  useEffect(() => { load(tab); }, [tab]);

  const review = async (u, action) => {
    if (action === "reject" && !notes[u._id]?.trim() &&
        !window.confirm("Reject without giving a reason? The applicant will see your note.")) return;
    setBusyId(u._id);
    setError("");
    try {
      await api(`/admin/organizer-requests/${u._id}`, { method: "PATCH", body: { action, note: notes[u._id] || "" } });
      setList((l) => l.filter((x) => x._id !== u._id));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <h1>Organizer applications</h1>
        <p className="muted">People who want to sell tickets on the site. Approve them to give organizer access.</p>
      </div>

      <div className="tabs">
        {TABS.map(([value, label]) => (
          <button key={value} className={tab === value ? "active" : ""} onClick={() => setTab(value)}>
            {label}
          </button>
        ))}
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {!list && !error && <div className="ticket-list"><Skeletons count={2} /></div>}
      {list?.length === 0 && (
        <div className="empty"><h3>{tab === "pending" ? "You're all caught up" : "Nothing here yet"}</h3><p>{tab === "pending" ? "New applications will appear here." : "Reviewed applications will appear here."}</p></div>
      )}

      <div className="ticket-list">
        {list?.map((u) => {
          const r = u.organizerRequest;
          return (
            <div className="card request" key={u._id}>
              <div className="request-top">
                <h3>{r.organization}</h3>
                <span className="muted small">{formatDate(r.requestedAt)}</span>
              </div>
              <div className="request-who">
                <strong>{u.name}</strong>
                <a href={`mailto:${u.email}`}>{u.email}</a>
                <a href={`tel:${r.phone}`}>{r.phone}</a>
              </div>
              <p className="request-msg">{r.message}</p>

              {tab === "pending" ? (
                <div className="request-actions">
                  <input
                    placeholder="Note to applicant, e.g. the reason if you reject"
                    value={notes[u._id] || ""}
                    onChange={(e) => setNotes({ ...notes, [u._id]: e.target.value })}
                    maxLength={500}
                  />
                  <button className="btn btn-danger btn-sm" disabled={busyId === u._id} onClick={() => review(u, "reject")}>
                    Reject
                  </button>
                  <button className="btn btn-dark btn-sm" disabled={busyId === u._id} onClick={() => review(u, "approve")}>
                    Approve
                  </button>
                </div>
              ) : (
                <p className="muted small">
                  {tab === "approved" ? "Approved" : "Rejected"} {r.reviewedAt && formatDate(r.reviewedAt)}
                  {r.reviewNote && <>. Note: {r.reviewNote}</>}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
