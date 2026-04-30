import { useAuth } from "@workspace/replit-auth-web";
import { Redirect, Link } from "wouter";
import { Store, ShieldCheck, Zap, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function Login() {
  const { isAuthenticated, isLoading, login } = useAuth();

  if (isLoading) {
    return <div className="min-h-screen flex items-center justify-center bg-background"><div className="animate-pulse w-8 h-8 rounded-full bg-primary/20"></div></div>;
  }

  if (isAuthenticated) {
    return <Redirect to="/" />;
  }

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      <div className="flex-1 flex flex-col justify-center px-4 sm:px-6 lg:flex-none lg:w-1/2 lg:px-20 xl:px-24 border-r bg-card">
        <div className="mx-auto w-full max-w-sm lg:w-96">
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

          <div className="mt-8">
            <Button className="w-full" size="lg" onClick={login}>
              Sign in
            </Button>
            
            <div className="mt-8 flex items-center justify-center">
              <Link href="/portal" className="text-sm text-muted-foreground hover:text-primary flex items-center gap-1 transition-colors">
                Customer checking balance? Click here <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="hidden lg:flex lg:flex-1 items-center justify-center bg-muted/30 p-12">
        <div className="max-w-lg space-y-8">
          <div className="space-y-2">
            <h2 className="text-3xl font-bold">Smart POS & Ledger</h2>
            <p className="text-xl text-muted-foreground">Built for modern retailers.</p>
          </div>
          
          <div className="grid gap-4">
            <Card>
              <CardContent className="flex items-start gap-4 p-6">
                <div className="bg-primary/10 p-3 rounded-full text-primary">
                  <Zap className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg">Fast Billing</h3>
                  <p className="text-muted-foreground text-sm">Ring up sales in seconds. Keep the queue moving.</p>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="flex items-start gap-4 p-6">
                <div className="bg-secondary/10 p-3 rounded-full text-secondary">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg">Digital Udhaar</h3>
                  <p className="text-muted-foreground text-sm">Never lose track of what customers owe you.</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
