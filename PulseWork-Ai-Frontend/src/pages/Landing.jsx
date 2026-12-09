import { Link } from "react-router-dom";
import { Activity, Users, Wand2 } from "lucide-react";
import Logo from "@/components/Logo";
import Reveal from "@/components/Reveal";
import { images } from "@/data/images";
import { getSession } from "@/data/api";
import { btn, card, heading, label } from "@/theme";

const features = [
  { icon: Activity, image: images.burnout, title: "Burnout Prediction", text: "Detect late-night commit spikes and overload weeks early." },
  { icon: Users, image: images.insights, title: "Team Insights", text: "Track focus blocks, meeting load, and sprint velocity." },
  { icon: Wand2, image: images.secure, title: "Smart Recommendations", text: "Execute automated workload rebalancing in one command." },
];

const navLink = "font-display text-[13px] font-semibold text-on-surface-muted transition-colors duration-150 hover:text-primary";

function Landing() {
  const loggedIn = !!getSession();
  const start = loggedIn ? "/dashboard" : "/register";

  return (
    <div className="flex min-h-screen flex-col text-on-surface">

      {/* TOP BAR */}
      <header className="border-b border-outline bg-surface/90">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-6 py-4 sm:px-8">
          <nav aria-label="Primary" className="hidden items-center gap-8 sm:flex">
            <a href="#top" className="font-display text-[13px] font-semibold text-primary">home</a>
            <a href="#features" className={navLink}>features</a>
            <Link to="/dashboard" className={navLink}>dashboard</Link>
            <a href="#footer" className={navLink}>contact</a>
          </nav>
          <div className="sm:hidden"><Logo /></div>
          <div className="flex items-center gap-3">
            {!loggedIn && <Link to="/login" className={`${btn.base} ${btn.ghost} !px-3`}>login</Link>}
            <Link to={start} className={`${btn.base} ${btn.primary}`}>&gt; get_started</Link>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">

        {/* HERO */}
        <section className="py-16 lg:py-[72px]">
          <div className="mx-auto grid max-w-[1200px] items-center gap-8 px-6 sm:px-8 lg:grid-cols-12">
            <div className="flex flex-col items-start gap-6 lg:col-span-6">
              <span className={`${label} text-secondary`}>[ACTIVE] [SECURE] TELEMETRY_V2.4</span>
              <h1 className={`text-balance text-[30px] font-bold leading-9 tracking-tight lg:text-5xl lg:leading-[56px] ${heading}`}>
                Decode your team&apos;s pulse.<span className="cursor-blink ml-2 inline-block h-10 w-3 bg-primary align-middle" aria-hidden="true" />
              </h1>
              <p className="text-pretty text-base text-on-surface-muted">Real-time burnout telemetry and workload diagnostics for engineering teams.</p>

              <div className={`${card} w-full p-4 font-display text-[13px]`}>
                <div className="mb-2 flex items-center justify-between border-b border-outline pb-1">
                  <span className={`${label} text-on-surface-muted`}>pulsework_cli — bash</span>
                  <span className={`${label} text-primary`}>[LIVE]</span>
                </div>
                <div className="flex flex-col gap-1">
                  <p className="text-on-surface-muted"><span className="text-primary">$</span> pulsework --scan --org=core</p>
                  <p>&gt; analyzing team_health... <span className="text-primary">done</span></p>
                  <p className="text-secondary">burnout_risk: 12% <span className="text-primary">[LOW]</span></p>
                </div>
              </div>

              <Link to={start} className={`${btn.base} ${btn.primary}`}>&gt; get_started</Link>
            </div>

            <div className="lg:col-span-6">
              <div className="relative overflow-hidden rounded border border-primary/40 shadow-[0_0_20px_rgba(0,255,156,0.1)]">
                <img src={images.hero} alt="Developer working at night with multiple glowing monitors showing code" className="h-[300px] w-full object-cover sm:h-[460px]" />
                <div className="absolute inset-0 bg-surface/35 mix-blend-multiply" />
                <div className="absolute inset-0 bg-primary/5" />
              </div>
            </div>
          </div>
        </section>

        {/* FEATURES */}
        <section id="features" className="border-t border-outline bg-surface-subtle/40 py-16 lg:py-[72px]">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-6 sm:px-8">
            <Reveal className="flex flex-col gap-1">
              <span className={`${label} text-primary`}>[MODULES] SYSTEM_CAPABILITIES</span>
              <h2 className={`text-2xl font-bold tracking-tight md:text-[32px] md:leading-10 ${heading}`}>Operational clarity across every sprint.</h2>
            </Reveal>

            <div className="grid items-stretch gap-6 md:grid-cols-3">
              {features.map(({ icon: Icon, image, title, text }, i) => (
                <Reveal key={title} delay={i * 0.08} className="h-full">
                  <article className={`${card} flex h-full flex-col overflow-hidden transition-colors duration-150 hover:border-primary/60`}>
                    <div className="relative h-52 w-full overflow-hidden border-b border-outline bg-surface">
                      <img src={image} alt="" className="h-full w-full object-cover" />
                      <div className="absolute inset-0 bg-surface/40" />
                      <Icon size={22} className="absolute left-4 top-4 text-primary" />
                    </div>
                    <div className="flex flex-col gap-2 p-6">
                      <h3 className={`text-lg font-semibold ${heading}`}>{title}</h3>
                      <p className="text-pretty text-sm text-on-surface-muted">{text}</p>
                    </div>
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* BANNER */}
        <section className="border-t border-outline py-16 lg:py-[72px]">
          <div className="mx-auto max-w-[1200px] px-6 sm:px-8">
            <div className="relative h-[340px] overflow-hidden rounded border border-primary/40">
              <img src={images.secure} alt="" className="h-full w-full object-cover" />
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 bg-surface/65 p-8 text-center">
                <span className={`${label} text-primary`}>[SECURE] ZERO-TRUST TELEMETRY</span>
                <h2 className={`text-2xl font-bold tracking-tight md:text-[32px] md:leading-10 ${heading}`}>Deploy team diagnostics in minutes.</h2>
                <Link to={loggedIn ? "/terminal" : "/register"} className={`${btn.base} ${btn.primary}`}>&gt; launch_terminal</Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer id="footer" className="border-t border-outline bg-surface py-6">
        <nav aria-label="Footer" className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-8 gap-y-2 px-6 sm:px-8">
          <a href="#top" className={navLink}>home</a>
          <a href="#features" className={navLink}>features</a>
          <Link to="/dashboard" className={navLink}>dashboard</Link>
          <Link to="/terminal" className={navLink}>terminal</Link>
        </nav>
      </footer>
    </div>
  );
}
export default Landing;
