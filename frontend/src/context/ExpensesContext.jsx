import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../lib/api";

const ExpensesContext = createContext(null);

// Newest date first; ties are broken by creation time.
const byNewest = (a, b) =>
  b.date.localeCompare(a.date) || String(b.created_at).localeCompare(String(a.created_at));

export function ExpensesProvider({ children }) {
  const [expenses, setExpenses] = useState([]);
  const [budget, setBudgetState] = useState(0);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [slow, setSlow] = useState(false);
  const [editor, setEditor] = useState({ open: false, expense: null });

  const reload = useCallback(async () => {
    setStatus("loading");
    setError("");
    try {
      // The budget is optional, so a failure there must not block the expenses.
      const [list, budgetResult] = await Promise.all([api.listExpenses(), api.getBudget().catch(() => null)]);
      setExpenses([...list].sort(byNewest));
      setBudgetState(budgetResult?.monthlyBudget || 0);
      setStatus("ready");
    } catch (err) {
      setError(err.message);
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  // Tell the person when the free-tier server is still waking up.
  useEffect(() => {
    if (status !== "loading") return undefined;
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [status]);

  const addExpense = useCallback(async (payload) => {
    const created = await api.createExpense(payload);
    setExpenses((list) => [created, ...list].sort(byNewest));
  }, []);

  const updateExpense = useCallback(async (id, payload) => {
    const updated = await api.updateExpense(id, payload);
    setExpenses((list) => list.map((e) => (e.id === id ? updated : e)).sort(byNewest));
  }, []);

  const removeExpense = useCallback(async (id) => {
    await api.deleteExpense(id);
    setExpenses((list) => list.filter((e) => e.id !== id));
  }, []);

  const setBudget = useCallback(async (value) => {
    const saved = await api.setBudget(value);
    setBudgetState(saved.monthlyBudget);
  }, []);

  const openEditor = useCallback((expense = null) => setEditor({ open: true, expense }), []);
  const closeEditor = useCallback(() => setEditor({ open: false, expense: null }), []);

  const value = useMemo(
    () => ({
      expenses,
      budget,
      setBudget,
      status,
      error,
      slow,
      editor,
      reload,
      addExpense,
      updateExpense,
      removeExpense,
      openEditor,
      closeEditor,
    }),
    [expenses, budget, setBudget, status, error, slow, editor, reload, addExpense, updateExpense, removeExpense, openEditor, closeEditor]
  );

  return <ExpensesContext.Provider value={value}>{children}</ExpensesContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useExpenses() {
  return useContext(ExpensesContext);
}
