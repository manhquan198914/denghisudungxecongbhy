import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { changeOwnPassword } from "@/lib/users.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Lock, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/change-password")({
  ssr: false,
  head: () => ({ meta: [{ title: "Đổi mật khẩu - VietinBank BHY" }] }),
  component: ChangePasswordPage,
});

function ChangePasswordPage() {
  const navigate = useNavigate();
  const changeFn = useServerFn(changeOwnPassword);
  const [loading, setLoading] = useState(false);
  const [forced, setForced] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) { navigate({ to: "/auth" }); return; }
      const { data: prof } = await supabase.from("profiles")
        .select("must_change_password").eq("id", data.session.user.id).maybeSingle();
      setForced(!!(prof as { must_change_password?: boolean } | null)?.must_change_password);
    });
  }, [navigate]);

  const validatePwd = (p: string): string | null => {
    if (p.length < 8) return "Tối thiểu 8 ký tự";
    if (!/[A-Z]/.test(p)) return "Phải có ký tự HOA";
    if (!/[a-z]/.test(p)) return "Phải có ký tự thường";
    if (!/[0-9]/.test(p)) return "Phải có số";
    if (!/[^A-Za-z0-9]/.test(p)) return "Phải có ký tự đặc biệt";
    return null;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validatePwd(next);
    if (err) { toast.error(err); return; }
    if (next !== confirm) { toast.error("Mật khẩu xác nhận không khớp"); return; }
    setLoading(true);
    try {
      await changeFn({ data: { current_password: current, new_password: next } });
      toast.success("Đổi mật khẩu thành công");
      navigate({ to: "/app" });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-sidebar p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <CardTitle>Đổi mật khẩu</CardTitle>
          {forced && <p className="text-sm text-warning-foreground bg-warning/15 px-3 py-2 rounded mt-2">Bạn cần đổi mật khẩu trước khi tiếp tục.</p>}
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-3">
            <div>
              <Label>Mật khẩu hiện tại</Label>
              <div className="relative">
                <Lock className="absolute left-2.5 top-2.5 w-4 h-4 text-muted-foreground" />
                <Input type="password" required value={current} onChange={(e) => setCurrent(e.target.value)} className="pl-8" />
              </div>
            </div>
            <div>
              <Label>Mật khẩu mới</Label>
              <Input type="password" required value={next} onChange={(e) => setNext(e.target.value)} />
            </div>
            <div>
              <Label>Xác nhận mật khẩu mới</Label>
              <Input type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </div>
            <div className="text-xs text-muted-foreground bg-muted/50 p-2 rounded">
              Yêu cầu: tối thiểu 8 ký tự, có chữ HOA, thường, số và ký tự đặc biệt.
            </div>
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? "Đang xử lý..." : "Đổi mật khẩu"}
            </Button>
            {!forced && (
              <div className="text-center text-xs">
                <Link to="/app" className="text-muted-foreground hover:underline">← Quay lại</Link>
              </div>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
