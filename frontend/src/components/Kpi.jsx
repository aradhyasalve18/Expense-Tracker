export default function Kpi({ label, value, note }) {
  return (
    <div className="card kpi">
      <p className="kpi-label">{label}</p>
      <p className="kpi-value num">{value}</p>
      {note && <p className="kpi-note">{note}</p>}
    </div>
  );
}
