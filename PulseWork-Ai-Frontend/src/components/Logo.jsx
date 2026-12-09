import { Link } from "react-router-dom";
import { heading } from "@/theme";

// Logo with the small pulsing green dot
function Logo() {
  return (
    <Link to="/" className={`inline-flex items-center gap-2 text-lg font-bold text-on-surface ${heading}`}>
      <span className="relative flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
      </span>
      <span>pulsework<span className="text-primary">_ai</span></span>
    </Link>
  );
}
export default Logo;
