// Grid of seats: rows A, B, C… with seat numbers 1..seatsPerRow
export default function SeatMap({ rows, seatsPerRow, seats, selected, onToggle, disabled }) {
  const byKey = {};
  for (const s of seats) byKey[`${s.row}${s.number}`] = s;

  const rowLetters = Array.from({ length: rows }, (_, i) => String.fromCharCode(65 + i));
  const numbers = Array.from({ length: seatsPerRow }, (_, i) => i + 1);

  return (
    <div className="seatmap">
      <div className="stage">Stage</div>

      <div className="seat-scroll">
        <div className="seat-rows" style={{ "--cols": seatsPerRow }}>
          {rowLetters.map((r) => (
            <div className="seat-row" key={r}>
              <span className="row-label">{r}</span>
              {numbers.map((n) => {
                const seat = byKey[`${r}${n}`];
                if (!seat) return <span className="seat seat-missing" key={n} />;
                const isSelected = selected.includes(seat._id);
                const isBooked = seat.status === "booked";
                return (
                  <button
                    key={n}
                    type="button"
                    className={`seat ${isBooked ? "seat-booked" : isSelected ? "seat-selected" : "seat-free"}`}
                    disabled={isBooked || disabled}
                    onClick={() => onToggle(seat)}
                    aria-pressed={isSelected}
                    aria-label={`Seat ${r}${n}${isBooked ? ", booked" : isSelected ? ", selected" : ""}`}
                    title={`${r}${n}`}
                  >
                    {n}
                  </button>
                );
              })}
              <span className="row-label">{r}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="legend">
        <span><i className="seat seat-free" /> Available</span>
        <span><i className="seat seat-selected" /> Selected</span>
        <span><i className="seat seat-booked" /> Taken</span>
      </div>
    </div>
  );
}
