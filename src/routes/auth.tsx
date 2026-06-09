import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Car, Mail, Lock } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "Đăng nhập - VietinBank BHY" }] }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [googleLoading, setGoogleLoading] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return;
      // Check must_change_password
      const { data: prof } = await supabase.from("profiles")
        .select("must_change_password").eq("id", data.session.user.id).maybeSingle();
      if ((prof as { must_change_password?: boolean } | null)?.must_change_password) {
        navigate({ to: "/change-password" });
      } else {
        navigate({ to: "/app" });
      }
    });
  }, [navigate]);

  const signInGoogle = async () => {
    setGoogleLoading(true);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin + "/app",
    });
    if (result.error) {
      toast.error("Đăng nhập Google thất bại");
      setGoogleLoading(false);
      return;
    }
    if (!result.redirected) navigate({ to: "/app" });
  };

  const signInEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error || !data.session) {
      toast.error(error?.message ?? "Email hoặc mật khẩu không đúng");
      setEmailLoading(false);
      return;
    }
    const { data: prof } = await supabase.from("profiles")
      .select("must_change_password").eq("id", data.session.user.id).maybeSingle();
    if ((prof as { must_change_password?: boolean } | null)?.must_change_password) {
      toast.info("Vui lòng đổi mật khẩu lần đầu");
      navigate({ to: "/change-password" });
    } else {
      navigate({ to: "/app" });
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-sidebar p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Car className="h-7 w-7" />
          </div>
          <CardTitle>Đăng nhập hệ thống</CardTitle>
          <p className="text-sm text-muted-foreground">VietinBank Chi nhánh Bắc Hưng Yên</p>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="google" className="w-full">
            <TabsList className="grid grid-cols-2 w-full">
              <TabsTrigger value="google">Google</TabsTrigger>
              <TabsTrigger value="email">Email / Mật khẩu</TabsTrigger>
            </TabsList>

            <TabsContent value="google" className="space-y-4 pt-4">
              <Button onClick={signInGoogle} disabled={googleLoading} className="w-full" size="lg" variant="outline">
                <svg className="mr-2 h-5 w-5" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"/>
                </svg>
                {googleLoading ? "Đang chuyển hướng..." : "Đăng nhập với Google"}
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                Dành cho TP Tổ chức Tổng hợp, Lái xe và Quản trị viên.
              </p>
            </TabsContent>

            <TabsContent value="email" className="space-y-3 pt-4">
              <form onSubmit={signInEmail} className="space-y-3">
                <div>
                  <Label htmlFor="email">Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-2.5 top-2.5 w-4 h-4 text-muted-foreground" />
                    <Input id="email" type="email" required value={email}
                      onChange={(e) => setEmail(e.target.value)} className="pl-8"
                      placeholder="email@vietinbank.vn" />
                  </div>
                </div>
                <div>
                  <Label htmlFor="password">Mật khẩu</Label>
                  <div className="relative">
                    <Lock className="absolute left-2.5 top-2.5 w-4 h-4 text-muted-foreground" />
                    <Input id="password" type="password" required value={password}
                      onChange={(e) => setPassword(e.target.value)} className="pl-8" />
                  </div>
                </div>
                <Button type="submit" disabled={emailLoading} className="w-full" size="lg">
                  {emailLoading ? "Đang đăng nhập..." : "Đăng nhập"}
                </Button>
                <div className="text-center">
                  <Link to="/forgot-password" className="text-xs text-primary hover:underline">
                    Quên mật khẩu?
                  </Link>
                </div>
              </form>
            </TabsContent>
          </Tabs>

          <p className="text-center text-xs text-muted-foreground mt-4">
            Người đặt xe không cần đăng nhập.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
