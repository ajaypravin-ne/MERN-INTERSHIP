import { forwardRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

// Input with a left icon. type="password" automatically gets a show/hide eye.
const IconInput = forwardRef(function IconInput({ icon: Icon, type = "text", error, ...props }, ref) {
  const [show, setShow] = useState(false);
  const isPassword = type === "password";

  return (
    <div className="relative">
      {Icon && <Icon size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />}
      <input
        ref={ref}
        type={isPassword && show ? "text" : type}
        className={`w-full rounded border bg-surface py-3 pr-11 text-sm text-on-surface outline-none transition-colors duration-150 placeholder:text-muted focus:ring-2 ${Icon ? "pl-11" : "pl-4"} ${
          error ? "border-status-red focus:ring-status-red/20" : "border-outline focus:border-primary focus:ring-primary/20"
        }`}
        {...props}
      />
      {isPassword && (
        <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}
          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted hover:text-primary">
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      )}
    </div>
  );
});
export default IconInput;
