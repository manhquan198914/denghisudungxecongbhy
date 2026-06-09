import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createBookingRequest } from "@/lib/bookings.functions";
import { listActiveDepartments } from "@/lib/departments.functions";
import { Car, CheckCircle2, Copy, Loader2 } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Đặt xe công vụ - VietinBank Bắc Hưng Yên" },
      { name: "description", content: "Hệ thống đặt xe công vụ trực tuyến của VietinBank Chi nhánh Bắc Hưng Yên" },
    ],
  }),
  component: HomePage,
});

const schema = z.object({
  requester_name: z.string().trim().min(2, "Họ tên tối thiểu 2 ký tự").max(100),
  requester_phone: z.string().trim().regex(/^[0-9+\s().-]{8,20}$/, "Số điện thoại không hợp lệ"),
  department: z.string().min(1, "Chọn phòng ban"),
  start_time: z.string().min(1, "Chọn ngày giờ đi"),
  end_time: z.string().min(1, "Chọn ngày giờ về"),
  pickup_location: z.string().trim().min(1, "Nhập điểm đón").max(255),
  destination: z.string().trim().min(1, "Nhập điểm đến").max(255),
  purpose: z.string().trim().min(1, "Nhập mục đích").max(500),
  passengers: z.coerce.number().int().min(1, "Tối thiểu 1 người").max(60),
  notes: z.string().max(1000).optional(),
});
type FormData = z.infer<typeof schema>;

type Dept = { id: string; code: string | null; name: string };

function HomePage() {
  const submit = useServerFn(createBookingRequest);
  const fetchDepts = useServerFn(listActiveDepartments);
  const [submitted, setSubmitted] = useState<{ code: string } | null>(null);
  const [depts, setDepts] = useState<Dept[] | null>(null);
  const [deptsLoading, setDeptsLoading] = useState(true);
  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { passengers: 1 },
  });

  useEffect(() => {
    let mounted = true;
    fetchDepts()
      .then((rows) => { if (mounted) setDepts(rows as Dept[]); })
      .catch(() => { if (mounted) setDepts([]); })
      .finally(() => { if (mounted) setDeptsLoading(false); });
    return () => { mounted = false; };
  }, [fetchDepts]);

  const onSubmit = async (values: FormData) => {
    try {
      const res = await submit({ data: { ...values, notes: values.notes ?? null } });
      setSubmitted({ code: res.tracking_code });
      form.reset({ passengers: 1 });
      toast.success("Yêu cầu đã được gửi");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Lỗi gửi yêu cầu");
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-sidebar text-sidebar-foreground">
        <div className="container mx-auto flex items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
              <Car className="h-5 w-5" />
            </div>
            <div>
              <div className="text-lg font-bold leading-tight">VietinBank Bắc Hưng Yên</div>
              <div className="text-xs opacity-80">Hệ thống Đặt xe Công vụ</div>
            </div>
          </div>
          <nav className="flex items-center gap-2">
            <Link to="/tra-cuu" className="text-sm hover:underline">
              Tra cứu yêu cầu
            </Link>
            <Link to="/auth">
              <Button variant="secondary" size="sm">
                Đăng nhập
              </Button>
            </Link>
          </nav>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {submitted ? (
          <Card className="mx-auto max-w-xl border-success/40">
            <CardHeader className="text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-success" />
              <CardTitle>Yêu cầu đã được gửi</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-center">
              <p className="text-sm text-muted-foreground">Mã tra cứu của bạn:</p>
              <div className="flex items-center justify-center gap-2">
                <code className="rounded-md bg-secondary px-4 py-2 font-mono text-2xl font-bold tracking-wider">
                  {submitted.code}
                </code>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => {
                    navigator.clipboard.writeText(submitted.code);
                    toast.success("Đã sao chép");
                  }}
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Vui lòng lưu lại mã này để theo dõi trạng thái duyệt yêu cầu.
              </p>
              <div className="flex justify-center gap-2 pt-2">
                <Link to="/tra-cuu/$code" params={{ code: submitted.code }}>
                  <Button variant="default">Theo dõi yêu cầu</Button>
                </Link>
                <Button variant="outline" onClick={() => setSubmitted(null)}>
                  Đặt thêm
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="mx-auto max-w-3xl">
            <CardHeader>
              <CardTitle className="text-2xl">Yêu cầu đặt xe công vụ</CardTitle>
              <p className="text-sm text-muted-foreground">
                Vui lòng điền đầy đủ thông tin. Yêu cầu sẽ được TP Tổ chức Tổng hợp duyệt và phân xe.
              </p>
            </CardHeader>
            <CardContent>
              <form onSubmit={form.handleSubmit(onSubmit)} className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <Label>Họ tên *</Label>
                  <Input {...form.register("requester_name")} placeholder="Nguyễn Văn A" />
                  <p className="mt-1 text-xs text-destructive">{form.formState.errors.requester_name?.message}</p>
                </div>
                <div>
                  <Label>Điện thoại *</Label>
                  <Input {...form.register("requester_phone")} placeholder="0912xxxxxx" />
                  <p className="mt-1 text-xs text-destructive">{form.formState.errors.requester_phone?.message}</p>
                </div>
                <div className="md:col-span-2">
                  <Label>Phòng ban *</Label>
                  <Select
                    value={form.watch("department")}
                    onValueChange={(v) => form.setValue("department", v, { shouldValidate: true })}
                    disabled={deptsLoading || !depts || depts.length === 0}
                  >
                    <SelectTrigger>
                      {deptsLoading ? (
                        <span className="inline-flex items-center gap-2 text-muted-foreground">
                          <Loader2 className="h-4 w-4 animate-spin" /> Đang tải phòng ban...
                        </span>
                      ) : !depts || depts.length === 0 ? (
                        <span className="text-muted-foreground">Không có phòng ban khả dụng</span>
                      ) : (
                        <SelectValue placeholder="Chọn phòng ban" />
                      )}
                    </SelectTrigger>
                    <SelectContent>
                      {(depts ?? []).map((d) => (
                        <SelectItem key={d.id} value={d.name}>
                          {d.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="mt-1 text-xs text-destructive">{form.formState.errors.department?.message}</p>
                </div>
                <div>
                  <Label>Ngày giờ đi *</Label>
                  <Input type="datetime-local" {...form.register("start_time")} />
                  <p className="mt-1 text-xs text-destructive">{form.formState.errors.start_time?.message}</p>
                </div>
                <div>
                  <Label>Ngày giờ về *</Label>
                  <Input type="datetime-local" {...form.register("end_time")} />
                  <p className="mt-1 text-xs text-destructive">{form.formState.errors.end_time?.message}</p>
                </div>
                <div>
                  <Label>Điểm đón *</Label>
                  <Input {...form.register("pickup_location")} placeholder="VietinBank CN Bắc Hưng Yên" />
                  <p className="mt-1 text-xs text-destructive">{form.formState.errors.pickup_location?.message}</p>
                </div>
                <div>
                  <Label>Điểm đến *</Label>
                  <Input {...form.register("destination")} placeholder="UBND huyện Mỹ Hào" />
                  <p className="mt-1 text-xs text-destructive">{form.formState.errors.destination?.message}</p>
                </div>
                <div className="md:col-span-2">
                  <Label>Mục đích công tác *</Label>
                  <Input {...form.register("purpose")} placeholder="Họp giao ban..." />
                  <p className="mt-1 text-xs text-destructive">{form.formState.errors.purpose?.message}</p>
                </div>
                <div>
                  <Label>Số người tham gia *</Label>
                  <Input type="number" min={1} {...form.register("passengers")} />
                  <p className="mt-1 text-xs text-destructive">{form.formState.errors.passengers?.message}</p>
                </div>
                <div className="md:col-span-2">
                  <Label>Ghi chú</Label>
                  <Textarea rows={3} {...form.register("notes")} placeholder="Thông tin bổ sung..." />
                </div>
                <div className="md:col-span-2">
                  <Button type="submit" size="lg" className="w-full" disabled={form.formState.isSubmitting}>
                    {form.formState.isSubmitting ? "Đang gửi..." : "Gửi yêu cầu đặt xe"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}
      </main>

      <footer className="border-t bg-card mt-12">
        <div className="container mx-auto px-4 py-6 text-center text-sm text-muted-foreground">
          © {new Date().getFullYear()} VietinBank Chi nhánh Bắc Hưng Yên — Hệ thống Đặt xe Công vụ
        </div>
      </footer>
    </div>
  );
}
