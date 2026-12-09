import { useEffect, useState } from "react";
import { apiRequest } from "./api";

// Loads the employee list plus the dashboard summary in one go.
export function useInsights(enabled = true) {
  const [state, setState] = useState({ employees: [], summary: null, loading: enabled, error: "" });

  useEffect(() => {
    if (!enabled) return undefined;

    let active = true;
    Promise.all([apiRequest("/employees"), apiRequest("/employees/summary")])
      .then(([{ employees }, summary]) => {
        if (active) setState({ employees, summary, loading: false, error: "" });
      })
      .catch((error) => {
        if (active) setState({ employees: [], summary: null, loading: false, error: error.message });
      });
    return () => { active = false; };
  }, [enabled]);

  if (!enabled) {
    return { employees: [], summary: null, loading: false, error: "" };
  }

  return state;
}

export const initials = (name = "") => name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
export const clock = (iso) => new Date(iso).toLocaleTimeString("en-GB", { hour12: false });
