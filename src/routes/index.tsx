import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createBookingRequest, listActiveVehiclesPublic } from "@/lib/bookings.functions";
import { listActiveDepartments } from "@/lib/departments.functions";
import { Car, CheckCircle2, Copy, Loader2, Plus, Trash2 } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Đặt xe công vụ - VietinBank Bắc Hưng Yên" },
      { name: "description", content: "Hệ thống đặt xe công vụ trực tuyến của VietinBank Chi nhánh Bắc Hưng Yên" },
    ],
  }),
  component: HomePage,
});

const passengerSchema = z.object({
  full_name: z.string().trim().max(100).optional().or(z.literal("")),
  position: z.string().trim().max(100).optional().or(z.literal("")),
  phone: z.string().trim().regex(/^[0-9+\s().-]{8,20}$/, "Số điện thoại không hợp lệ").optional().or(z.literal("")),
});

const schema = z.object({
  requester_name: z.string().trim().min(2, "Họ tên tối thiểu 2 ký tự").max(100),
  requester_phone: z.string().trim().regex(/^[0-9+\s().-]{8,20}$/, "Số điện thoại không hợp lệ"),
  department: z.string().min(1, "Chọn phòng ban"),
  requester_email: z.string().trim().email("Email không hợp lệ").max(150),
  department_id: z.string().uuid().optional(),
  position: z.string().trim().max(100).optional().or(z.literal("")),
  trip_scope: z.enum(["in_province", "out_province"], { required_error: "Chọn loại chuyến đi" }),
  requested_vehicle_id: z.string().uuid().optional().or(z.literal("")),
  start_time: z.string().min(1, "Chọn ngày giờ đi"),
  end_time: z.string().min(1, "Chọn ngày giờ về"),
  pickup_location: z.string().trim().min(1, "Nhập điểm đón").max(255),
  destination: z.string().trim().min(1, "Nhập điểm đến").max(255),
  purpose: z.string().trim().min(1, "Nhập mục đích").max(500),
  passengers: z.coerce.number().int().min(1, "Tối thiểu 1 người").max(60),
  notes: z.string().max(1000).optional(),
  passenger_list: z.array(passengerSchema).optional(),
}).superRefine((data, ctx) => {
  const start = new Date(data.start_time);
  const end = new Date(data.end_time);
  if (!Number.isNaN(start.getTime()) && start <= new Date()) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["start_time"], message: "Thời gian đi phải ở trong tương lai" });
  }
  if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end <= start) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["end_time"], message: "Thời gian về phải sau thời gian đi" });
  }
  const namedPassengers = (data.passenger_list ?? []).filter((p) => (p.full_name ?? "").trim().length > 0);
  if (namedPassengers.length > 0 && namedPassengers.length !== data.passengers) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["passenger_list"],
      message: "Danh sách người sử dụng xe phải khớp với tổng số người tham gia",
    });
  }
});
type FormData = z.infer<typeof schema>;

type Dept = { id: string; code: string | null; name: string };
type Vehicle = { id: string; name: string; plate_number: string | null; seats: number };

const seatLabel = (n: number) => String(n).padStart(2, "0") + " chỗ";

function HomePage() {
  const submit = useServerFn(createBookingRequest);
  const fetchDepts = useServerFn(listActiveDepartments);
  const fetchVehicles = useServerFn(listActiveVehiclesPublic);
  const [submitted, setSubmitted] = useState<{ code: string } | null>(null);
  const [depts, setDepts] = useState<Dept[] | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[] | null>(null);
  const [deptsLoading, setDeptsLoading] = useState(true);

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      passengers: 1,
      passenger_list: [
        { full_name: "", position: "", phone: "" },
        { full_name: "", position: "", phone: "" },
        { full_name: "", position: "", phone: "" },
      ],
    },
  });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "passenger_list" });

  useEffect(() => {
    let mounted = true;
    Promise.all([fetchDepts(), fetchVehicles()])
      .then(([d, v]) => {
        if (!mounted) return;
        setDepts(d as Dept[]);
        setVehicles(v as Vehicle[]);
      })
      .catch(() => {
        if (!mounted) return;
        setDepts([]);
        setVehicles([]);
      })
      .finally(() => mounted && setDeptsLoading(false));
    return () => { mounted = false; };
  }, [fetchDepts, fetchVehicles]);

  const onSubmit = async (values: FormData) => {
    try {
      const selectedDept = depts?.find((d) => d.name === values.department);
      const cleanPassengers = (values.passenger_list ?? [])
        .map((p) => ({
          full_name: (p.full_name ?? "").trim(),
          position: (p.position ?? "").trim() || null,
          phone: (p.phone ?? "").trim() || null,
        }))
        .filter((p) => p.full_name.length > 0);
      const requestedVehicle = vehicles?.find((vehicle) => vehicle.id === values.requested_vehicle_id);
      if (requestedVehicle && values.passengers > requestedVehicle.seats) {
        form.setError("requested_vehicle_id", {
          message: `Xe đề xuất chỉ có ${requestedVehicle.seats} chỗ, không đủ cho ${values.passengers} người`,
        });
        return;
      }
      const res = await submit({
        data: {
          ...values,
          department_id: selectedDept?.id,
          position: values.position?.trim() || null,
          requested_vehicle_id: values.requested_vehicle_id || null,
          notes: values.notes ?? null,
          passenger_list: cleanPassengers,
        },
      });
      setSubmitted({ code: res.request_code ?? res.tracking_code });
      form.reset({
        passengers: 1,
        passenger_list: [
          { full_name: "", position: "", phone: "" },
          { full_name: "", position: "", phone: "" },
          { full_name: "", position: "", phone: "" },
        ],
      });
      toast.success("Yêu cầu đã được gửi");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Lỗi gửi yêu cầu");
    }
  };

  return (
    <div className="min-h-screen bg-background">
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
            <Link to="/tra-cuu" className="text-sm hover:underline">Tra cứu yêu cầu</Link>
            <Link to="/auth"><Button variant="secondary" size="sm">Đăng nhập</Button></Link>
          </nav>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {submitted ? (
          <Card className="mx-auto max-w-2xl border-success/40">
            <CardHeader className="text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-success" />
              <CardTitle className="text-xl">Yêu cầu đặt xe đã được tạo thành công</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-center">
              <p className="text-sm text-muted-foreground">Mã tra cứu của bạn:</p>
              <div className="flex items-center justify-center gap-2">
                <code className="rounded-md bg-secondary px-4 py-2 font-mono text-2xl font-bold tracking-wider">
                  {submitted.code}
                </code>
                <Button variant="outline" size="icon" onClick={() => { navigator.clipboard.writeText(submitted.code); toast.success("Đã sao chép"); }}>
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-sm text-muted-foreground">
                Bạn có thể in hoặc tải Giấy đề nghị sử dụng xe ngay bây giờ để ký duyệt — không cần chờ phê duyệt.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                <a href={`/document/${submitted.code}`} target="_blank" rel="noreferrer">
                  <Button variant="default">Xem giấy đề nghị</Button>
                </a>
                <a href={`/document/${submitted.code}?action=print`} target="_blank" rel="noreferrer">
                  <Button variant="outline">In giấy đề nghị</Button>
                </a>
                <a href={`/document/${submitted.code}?action=word`} target="_blank" rel="noreferrer">
                  <Button variant="outline">Tải Word (.docx)</Button>
                </a>
                <a href={`/document/${submitted.code}?action=pdf`} target="_blank" rel="noreferrer">
                  <Button variant="outline">Tải PDF</Button>
                </a>
                <Link to="/tra-cuu/$code" params={{ code: submitted.code }}>
                  <Button variant="secondary">Theo dõi yêu cầu</Button>
                </Link>
                <Button variant="ghost" onClick={() => setSubmitted(null)}>Quay lại / Đặt thêm</Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="mx-auto max-w-3xl">
            <CardHeader>
              <CardTitle className="text-2xl">Yêu cầu đặt xe công vụ</CardTitle>
              <p className="text-sm text-muted-foreground">
                Vui lòng điền đầy đủ thông tin. Yêu cầu sẽ được phê duyệt và phân xe.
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
                  <Label>Email người đề nghị *</Label>
                  <Input
                    type="email"
                    autoComplete="email"
                    {...form.register("requester_email")}
                    placeholder="nguyenvana@vietinbank.vn"
                  />
                  <p className="mt-1 text-xs text-destructive">{form.formState.errors.requester_email?.message}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Kết quả phê duyệt và thông tin chuyến đi sẽ được gửi tới địa chỉ này.
                  </p>
                </div>
                <div>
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
                        <SelectItem key={d.id} value={d.name}>{d.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="mt-1 text-xs text-destructive">{form.formState.errors.department?.message}</p>
                </div>
                <div>
                  <Label>Chức vụ</Label>
                  <Input {...form.register("position")} placeholder="VD: Trưởng phòng" />
                </div>

                <div>
                  <Label>Loại chuyến đi *</Label>
                  <Select
                    value={form.watch("trip_scope")}
                    onValueChange={(v) => form.setValue("trip_scope", v as "in_province" | "out_province", { shouldValidate: true })}
                  >
                    <SelectTrigger><SelectValue placeholder="Chọn loại chuyến đi" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="in_province">Trong tỉnh</SelectItem>
                      <SelectItem value="out_province">Ngoại tỉnh</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="mt-1 text-xs text-destructive">{form.formState.errors.trip_scope?.message}</p>
                </div>

                <div>
                  <Label>Xe đề xuất</Label>
                  <Select
                    value={form.watch("requested_vehicle_id") || ""}
                    onValueChange={(v) => form.setValue("requested_vehicle_id", v)}
                    disabled={!vehicles}
                  >
                    <SelectTrigger>
                      {!vehicles ? (
                        <span className="inline-flex items-center gap-2 text-muted-foreground">
                          <Loader2 className="h-4 w-4 animate-spin" /> Đang tải xe...
                        </span>
                      ) : (
                        <SelectValue placeholder="(Tuỳ chọn) — phân xe sẽ do người duyệt quyết định" />
                      )}
                    </SelectTrigger>
                    <SelectContent>
                      {(vehicles ?? []).map((v) => (
                        <SelectItem key={v.id} value={v.id}>
                          {seatLabel(v.seats)} - {v.name}{v.plate_number ? ` - ${v.plate_number}` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="mt-1 text-xs text-destructive">{form.formState.errors.requested_vehicle_id?.message}</p>
                </div>

                <div>
                  <Label>Ngày giờ đi * <span className="text-xs text-muted-foreground">(dd/mm/yyyy hh:mm)</span></Label>
                  <Input type="datetime-local" lang="vi-VN" {...form.register("start_time")} />
                  <p className="mt-1 text-xs text-destructive">{form.formState.errors.start_time?.message}</p>
                </div>
                <div>
                  <Label>Ngày giờ về * <span className="text-xs text-muted-foreground">(dd/mm/yyyy hh:mm)</span></Label>
                  <Input type="datetime-local" lang="vi-VN" {...form.register("end_time")} />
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

                <div className="md:col-span-2 border-t pt-4">
                  <div className="flex items-center justify-between">
                    <Label className="text-base">Danh sách người sử dụng xe</Label>
                    <Button type="button" size="sm" variant="outline" onClick={() => append({ full_name: "", position: "", phone: "" })}>
                      <Plus className="mr-1 h-4 w-4" /> Thêm người
                    </Button>
                  </div>
                  <div className="mt-3 space-y-2">
                    {fields.map((f, idx) => (
                      <div key={f.id} className="grid grid-cols-12 gap-2 items-start">
                        <div className="col-span-12 sm:col-span-5">
                          <Input placeholder={`Họ tên (người ${idx + 1})`} {...form.register(`passenger_list.${idx}.full_name`)} />
                        </div>
                        <div className="col-span-7 sm:col-span-3">
                          <Input placeholder="Chức vụ" {...form.register(`passenger_list.${idx}.position`)} />
                        </div>
                        <div className="col-span-4 sm:col-span-3">
                          <Input placeholder="Điện thoại" {...form.register(`passenger_list.${idx}.phone`)} />
                        </div>
                        <div className="col-span-1 sm:col-span-1 flex justify-end">
                          <Button type="button" size="icon" variant="ghost" onClick={() => remove(idx)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="mt-1 text-xs text-destructive">
                    {form.formState.errors.passenger_list?.root?.message}
                  </p>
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
