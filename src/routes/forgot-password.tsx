import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { createPasswordResetRequest } from "@/lib/users.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Mail, KeyRound } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({ meta: [{ title: "Quên mật khẩu - VietinBank BHY" }] }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const fn = useServerFn(createPasswordResetRequest);
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await fn({ data: { email: email.trim().toLowerCase(), notes } });
      setDone(true);
      toast.success("Đã gửi yêu cầu tới quản trị viên");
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
            <KeyRound className="h-7 w-7" />
          </div>
          <CardTitle>Quên mật khẩu</CardTitle>
          <p className="text-sm text-muted-foreground">Gửi yêu cầu để quản trị viên reset mật khẩu</p>
        </CardHeader>
        <CardContent>
          {done ? (
            <div className="space-y-3 text-center">
              <p className="text-sm">Yêu cầu của bạn đã được ghi nhận. Quản trị viên sẽ liên hệ với bạn để cấp mật khẩu mới.</p>
              <Link to="/auth" className="text-primary text-sm hover:underline">← Về trang đăng nhập</Link>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-3">
              <div>
                <Label>Email</Label>
                <div className="relative">
                  <Mail className="absolute left-2.5 top-2.5 w-4 h-4 text-muted-foreground" />
                  <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="pl-8" />
                </div>
              </div>
              <div>
                <Label>Ghi chú (tuỳ chọn)</Label>
                <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="Ví dụ: số điện thoại để admin liên hệ" />
              </div>
              <Button type="submit" disabled={loading} className="w-full">
                {loading ? "Đang gửi..." : "Gửi yêu cầu"}
              </Button>
              <div className="text-center">
                <Link to="/auth" className="text-xs text-muted-foreground hover:underline">← Về trang đăng nhập</Link>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
