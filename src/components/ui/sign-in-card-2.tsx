import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion, useReducedMotion } from "framer-motion";
import { AlertCircle, ArrowRight, Cloud, Eye, EyeOff, LoaderCircle, LockKeyhole, Pause, Play, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form.tsx";
import cirrusLogo from "@/assets/cirrus-group-logo.png";
import "./sign-in-card-2.css";

const schema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});
type FormValues = z.infer<typeof schema>;

export function SignInCard({ onSignIn }: { onSignIn: (username: string, password: string) => Promise<void> }) {
  const [showPassword, setShowPassword] = useState(false);
  const [motionPaused, setMotionPaused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reducedMotion = useReducedMotion();
  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { username: "", password: "" } });

  async function submit(values: FormValues) {
    setError(null);
    try {
      await onSignIn(values.username, values.password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed. Please try again.");
    }
  }

  return (
    <main className={`signin-page${motionPaused ? " signin-motion-paused" : ""}`}>
      <div className="signin-shell">
        <header className="signin-header">
          <div className="signin-brand"><img src={cirrusLogo} alt="Cirrus Group" /><span>MARINE OPERATIONS</span></div>
          <div className="signin-header-actions"><span className="signin-header-label">ENTERPRISE MANAGEMENT SYSTEM</span>{!reducedMotion && <button className="signin-motion-toggle" type="button" onClick={() => setMotionPaused(!motionPaused)} aria-pressed={motionPaused} aria-label={motionPaused ? "Play decorative animations" : "Pause decorative animations"}>{motionPaused ? <Play size={14} /> : <Pause size={14} />}</button>}</div>
        </header>

        <div className="signin-content">
          <section className="signin-story" aria-label="Cirrus EMS">
            <div className="signin-marine-image" aria-hidden="true" />
            <div className="signin-story-content">
              <div className="signin-eyebrow"><span /> THE CIRRUS WORKSPACE</div>
              <div className="signin-story-heading"><p className="signin-story-kicker">PEOPLE · PROJECTS · OPERATIONS</p><h2>Keeping marine<br /><em>work moving.</em></h2><p className="signin-story-copy">From the office to the water, stay connected to the work that matters.</p></div>
              <div className="signin-story-footer"><span>CIRRUS MARINE GROUP</span><span>EMS / 01</span></div>
            </div>
          </section>

          <section className="signin-form-area" aria-labelledby="signin-heading">
            <motion.div className="signin-card-frame" initial={reducedMotion ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, ease: "easeOut" }}>
              <div className="signin-card">
                <div className="signin-card-top"><span className="signin-card-mark"><Cloud size={22} /></span><span className="signin-card-index">CIRRUS / EMS</span></div>
                <div className="signin-intro"><p>WELCOME BACK</p><h1 id="signin-heading">Sign in to Cirrus<span>.</span></h1><div>Enter your details to access your workspace.</div></div>

                {error && <div className="signin-error" role="alert"><AlertCircle size={18} aria-hidden="true" /><span>{error}</span></div>}
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(submit)} className="signin-form">
                    <FormField control={form.control} name="username" render={({ field }) => (
                      <FormItem><FormLabel className="signin-label">Username</FormLabel><div className="signin-input-wrap"><UserRound aria-hidden="true" size={17} /><FormControl><Input className="signin-input" autoComplete="username" placeholder="Enter your username" {...field} /></FormControl></div><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="password" render={({ field }) => (
                      <FormItem><FormLabel className="signin-label">Password</FormLabel><div className="signin-input-wrap"><LockKeyhole aria-hidden="true" size={17} /><FormControl><Input className="signin-input signin-password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Enter your password" {...field} /></FormControl><button className="signin-reveal" type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div><FormMessage /></FormItem>
                    )} />
                    <Button className="signin-submit" type="submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? <>Signing in… <LoaderCircle className="signin-spinner" size={17} aria-hidden="true" /></> : <>Sign in <ArrowRight size={17} aria-hidden="true" /></>}</Button>
                  </form>
                </Form>
                <div className="signin-card-footer"><span className="signin-status-dot" /> Cirrus Marine Group <span className="signin-footer-divider" /> EMS workspace</div>
              </div>
            </motion.div>
            <p className="signin-support">Need help signing in? Contact your administrator.</p>
          </section>
        </div>
        <footer className="signin-page-footer"><span>© Cirrus Marine Group</span><span>ENTERPRISE MANAGEMENT SYSTEM</span></footer>
      </div>
    </main>
  );
}
