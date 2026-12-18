import { useExpenses } from "../context/ExpensesContext";

// Shows loading and error states, and renders its children once data is ready.
export default function DataGate({ children }) {
  const { status, error, slow, reload } = useExpenses();

  if (status === "loading") {
    return (
      <div className="state" role="status">
        <span className="spinner" aria-hidden="true" />
        <p className="state-title">Loading expenses</p>
        {slow && <p className="muted">The server is starting up. This can take up to a minute.</p>}
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="state" role="alert">
        <p className="state-title">Expenses could not be loaded</p>
        <p className="muted">{error}</p>
        <button type="button" className="btn btn-primary" onClick={reload}>
          Try again
        </button>
      </div>
    );
  }

  return children;
}
