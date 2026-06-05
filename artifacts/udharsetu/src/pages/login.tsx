import { useState, useEffect, useRef } from "react";
import { Redirect, Link } from "wouter";
import { Store, ShieldCheck, Zap, ArrowRight, Eye, EyeOff } from "lucide-react";

function WaveCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;
    let t = 0;

    const resize = () => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const WAVES = [
      { amp: 55, freq: 0.006, speed: 1.2, yRatio: 0.55, color: "#1e6fa8", alpha: 0.45 },
      { amp: 40, freq: 0.009, speed: 1.8, yRatio: 0.65, color: "#1e8fc8", alpha: 0.35 },
      { amp: 30, freq: 0.013, speed: 1.5, yRatio: 0.75, color: "#2aafd8", alpha: 0.25 },
      { amp: 60, freq: 0.005, speed: 0.9, yRatio: 0.45, color: "#0d5f8a", alpha: 0.30 },
    ];

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;

      // Background gradient
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, "#04293a");
      grad.addColorStop(1, "#064663");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      WAVES.forEach((wave) => {
        const baseY = h * wave.yRatio;
        ctx.beginPath();
        ctx.moveTo(0, baseY);
        for (let x = 0; x <= w; x += 3) {
          const y =
            baseY +
            Math.sin(x * wave.freq + (t * wave.speed) / 60) * wave.amp +
            Math.sin(x * wave.freq * 0.4 + (t * wave.speed) / 90) * wave.amp * 0.4;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.globalAlpha = wave.alpha;
        ctx.fillStyle = wave.color;
        ctx.fill();
      });

      ctx.globalAlpha = 1;
      t++;
      animId = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        display: "block",
      }}
    />
  );
}
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@workspace/replit-auth-web";

export default function Login() {
  const { isAuthenticated, isLoading } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);



  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-pulse w-8 h-8 rounded-full bg-primary/20"></div>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Redirect to="/" />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });
      if (res.ok) {
        // Reload so useAuth re-fetches user
        window.location.href = "/";
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data?.error ?? "Invalid email or password");
      }
    } catch {
      setError("Network error — please try again");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      <div
        className="flex-1 flex flex-col justify-center px-4 sm:px-6 lg:flex-none lg:w-1/2 lg:px-20 xl:px-24 border-r relative"
        style={{ minHeight: "100vh" }}
      >
        <WaveCanvas />
        {/* Frosted-glass card so the form is readable over the waves */}
        <div className="relative z-10 mx-auto w-full max-w-sm lg:w-96 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md rounded-2xl shadow-xl p-8">
          <div>
            <div className="flex items-center gap-2 mb-8">
              <div className="bg-primary p-2 rounded-lg text-primary-foreground">
                <Store className="w-6 h-6" />
              </div>
              <h2 className="text-2xl font-bold text-primary">UdharSetu</h2>
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl mb-2">
              Sign in to your shop
            </h1>
            <p className="text-muted-foreground">
              Manage billing, inventory, and udhaar in one place.
            </p>
          </div>

          <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ramandeep@udharsetu.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="pr-10"
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowPassword((v) => !v)}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <p className="text-sm text-destructive">{error}</p>
            )}

            <Button type="submit" className="w-full" size="lg" disabled={submitting}>
              {submitting ? "Signing in…" : "Sign in"}
            </Button>

            <div className="mt-4 flex items-center justify-center">
              <Link href="/portal" className="text-sm text-muted-foreground hover:text-primary flex items-center gap-1 transition-colors">
                Customer checking balance? Click here <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </form>
        </div>
      </div>

      <div
        className="hidden lg:flex lg:flex-1 items-center justify-center p-12 relative overflow-hidden"
        style={{
          backgroundImage: "url('/BG.jpeg')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        {/* Dark overlay so text stays readable */}
        <div className="absolute inset-0 bg-black/45" />
        <div className="max-w-lg space-y-8 relative z-10">
          <div className="space-y-2">
            <h2 className="text-4xl font-bold text-white">PS CEMENT STORE</h2>
            <h2 className="text-3xl font-bold text-white">Smart POS & Ledger</h2>
            <p className="text-xl text-white/70">Built for modern retailers.</p>
          </div>
          
          <div className="grid gap-4">
            <Card className="bg-white/10 border-white/20 backdrop-blur-sm text-white">
              <CardContent className="flex items-start gap-4 p-6">
                <div className="bg-primary/20 p-3 rounded-full text-primary-foreground">
                  <Zap className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg text-white">Fast Billing</h3>
                  <p className="text-white/70 text-sm">Ring up sales in seconds. Keep the queue moving.</p>
                </div>
              </CardContent>
            </Card>
            
            <Card className="bg-white/10 border-white/20 backdrop-blur-sm text-white">
              <CardContent className="flex items-start gap-4 p-6">
                <div className="bg-secondary/20 p-3 rounded-full text-primary-foreground">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg text-white">Digital Udhaar</h3>
                  <p className="text-white/70 text-sm">Never lose track of what customers owe you.</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
