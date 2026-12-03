// Label + input + error message. Used by all forms.
function FormField({ label, htmlFor, error, children }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="font-display text-xs font-medium uppercase tracking-wider text-on-surface-muted">{label}</label>
      {children}
      <p className="min-h-5 font-display text-xs text-status-red">{error}</p>
    </div>
  );
}
export default FormField;
