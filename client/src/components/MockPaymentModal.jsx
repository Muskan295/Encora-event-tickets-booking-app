import { useEffect, useRef, useState } from "react";
import { api, formatPrice } from "../api.js";
import Icon from "./Icon.jsx";

// The demo payment gateway popup. It plays the part Razorpay's checkout popup
// will play later: it "takes the payment" and hands back { orderId, paymentId,
// signature }, which our server verifies before confirming the booking.
// No real money moves, and it never asks for real card or UPI details.
const METHODS = [
  ["upi", "UPI", "Google Pay, PhonePe, Paytm…"],
  ["card", "Card", "Debit or credit card"],
  ["netbanking", "Netbanking", "All major banks"],
];

export default function MockPaymentModal({ order, title, onSuccess, onFailure, onClose }) {
  const ref = useRef(null);
  const [method, setMethod] = useState("upi");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.open && d.close();
  }, []);

  const pay = async (outcome) => {
    setBusy(true);
    try {
      const result = await api(`/payments/mock/${order.orderId}`, { method: "POST", body: { outcome, method } });
      onSuccess(result);
    } catch (e) {
      onFailure(e.message);
    }
  };

  const rupees = order.amount / 100;

  return (
    <dialog
      ref={ref}
      className="paymodal"
      aria-labelledby="paymodal-title"
      onCancel={(e) => { e.preventDefault(); if (!busy) onClose(); }}
    >
      <div className="paymodal-head">
        <div>
          <p className="paymodal-kicker">Demo payment</p>
          <h2 id="paymodal-title">{title}</h2>
        </div>
        <button type="button" className="icon-btn" aria-label="Close payment" disabled={busy} onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>

      <div className="paymodal-amount">
        <span className="muted small">Amount to pay</span>
        <strong className="num">{formatPrice(rupees)}</strong>
      </div>

      <div className="demo-banner" role="note">
        This is a test gateway. No real money moves, and you don't need to enter any card or UPI details.
      </div>

      <fieldset className="paymethods" disabled={busy}>
        <legend className="field-label">Pay with</legend>
        {METHODS.map(([value, label, sub]) => (
          <label key={value} className={`paymethod ${method === value ? "active" : ""}`}>
            <input type="radio" name="method" value={value} checked={method === value} onChange={() => setMethod(value)} />
            <span><strong>{label}</strong><span className="tiny muted">{sub}</span></span>
          </label>
        ))}
      </fieldset>

      <button type="button" className="btn btn-primary btn-lg btn-block" disabled={busy} onClick={() => pay("success")}>
        {busy ? "Processing…" : `Pay ${formatPrice(rupees)}`}
      </button>
      <button type="button" className="btn btn-ghost btn-block btn-sm" disabled={busy} onClick={() => pay("fail")}>
        Simulate a failed payment
      </button>
      <p className="tiny muted center">Order {order.orderId}</p>
    </dialog>
  );
}
