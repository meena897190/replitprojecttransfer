import { useState } from "react";
import { useLocation } from "wouter";
import { useLogin, useSignup } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/lib/auth";

function messageFrom(error: unknown) {
  return error instanceof Error ? error.message.replace(/^HTTP \d+[^:]*: /, "") : "Request failed, try again";
}

export default function AuthPage() {
  const [, navigate] = useLocation();
  const { setAuth } = useAuth();
  const [signup, setSignup] = useState({ name: "", email: "", password: "" });
  const [login, setLogin] = useState({ email: "", password: "" });
  const [error, setError] = useState("");

  const signupMutation = useSignup({
    mutation: {
      onSuccess: (data) => {
        setAuth(data.token, data.refreshToken, data.user);
        navigate("/dashboard");
      },
      onError: (err) => setError(messageFrom(err)),
    },
  });

  const loginMutation = useLogin({
    mutation: {
      onSuccess: (data) => {
        setAuth(data.token, data.refreshToken, data.user);
        navigate("/dashboard");
      },
      onError: (err) => setError(messageFrom(err)),
    },
  });

  return (
    <div className="min-h-screen bg-white text-slate-950">
      <div className="mx-auto grid min-h-screen max-w-6xl items-center gap-10 px-6 py-10 lg:grid-cols-[1fr_440px]">
        <section className="space-y-6">
          <div className="inline-flex rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700">
            Blank-start multi-tenant hospital SaaS
          </div>
          <div className="space-y-4">
            <h1 className="text-4xl font-semibold tracking-tight md:text-6xl">Quantum Help Desk Systems</h1>
            <p className="max-w-2xl text-lg leading-8 text-slate-600">
              Sign up as Super Admin, create hospitals manually, assign staff, and manage isolated hospital operations without default records or demo data.
            </p>
          </div>
          <div className="grid gap-3 text-sm text-slate-600 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 p-4">Every hospital has isolated patients, doctors, billing, inventory, and chats.</div>
            <div className="rounded-2xl border border-slate-200 p-4">Analytics use only real database data and show empty states when blank.</div>
          </div>
        </section>

        <Card className="border-slate-200 shadow-xl shadow-slate-200/60">
          <CardHeader>
            <CardTitle>Access your workspace</CardTitle>
            <CardDescription>The first account must be created manually as Super Admin.</CardDescription>
          </CardHeader>
          <CardContent>
            {error && <Alert className="mb-4 border-red-200 bg-red-50 text-red-900"><AlertDescription>{error}</AlertDescription></Alert>}
            <Tabs defaultValue="signup">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="signup">Super Admin signup</TabsTrigger>
                <TabsTrigger value="login">Sign in</TabsTrigger>
              </TabsList>
              <TabsContent value="signup">
                <form className="space-y-4 pt-4" onSubmit={(event) => { event.preventDefault(); setError(""); signupMutation.mutate({ data: { ...signup, role: "super_admin" } }); }}>
                  <div className="space-y-2"><Label>Name</Label><Input value={signup.name} onChange={(e) => setSignup({ ...signup, name: e.target.value })} required /></div>
                  <div className="space-y-2"><Label>Email</Label><Input type="email" value={signup.email} onChange={(e) => setSignup({ ...signup, email: e.target.value })} required /></div>
                  <div className="space-y-2"><Label>Password</Label><Input type="password" value={signup.password} onChange={(e) => setSignup({ ...signup, password: e.target.value })} required minLength={8} /></div>
                  <Button className="w-full" disabled={signupMutation.isPending}>{signupMutation.isPending ? "Creating account" : "Create Super Admin"}</Button>
                </form>
              </TabsContent>
              <TabsContent value="login">
                <form className="space-y-4 pt-4" onSubmit={(event) => { event.preventDefault(); setError(""); loginMutation.mutate({ data: login }); }}>
                  <div className="space-y-2"><Label>Email</Label><Input type="email" value={login.email} onChange={(e) => setLogin({ ...login, email: e.target.value })} required /></div>
                  <div className="space-y-2"><Label>Password</Label><Input type="password" value={login.password} onChange={(e) => setLogin({ ...login, password: e.target.value })} required /></div>
                  <Button className="w-full" disabled={loginMutation.isPending}>{loginMutation.isPending ? "Signing in" : "Sign in"}</Button>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
