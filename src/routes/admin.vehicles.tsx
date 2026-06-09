import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { listVehicles, upsertVehicle, deleteVehicle } from "@/lib/admin.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Trash2, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/vehicles")({ component: VehiclePage });

const TYPES = [
  { v: "transfer", l: "Xe chuyên dùng (Điều chuyển tiền)" },
  { v: "sedan_4", l: "Xe 4 chỗ" },
  { v: "van_7", l: "Xe 7 chỗ" },
  { v: "van_16", l: "Xe 16 chỗ" },
];
const STATUSES = [
  { v: "available", l: "Sẵn sàng", c: "bg-success/15 text-success" },
  { v: "busy", l: "Đang dùng", c: "bg-warning/15 text-warning" },
  { v: "maintenance", l: "Bảo dưỡng", c: "bg-orange-100 text-orange-700" },
  { v: "inactive", l: "Ngừng dùng", c: "bg-muted" },
];

type Vehicle = {
  id: string; name: string; plate_number: string | null; vehicle_type: string; seats: number;
  status: string; active: boolean; note: string | null;
};

function VehiclePage() {
  const listFn = useServerFn(listVehicles);
  const upsertFn = useServerFn(upsertVehicle);
  const delFn = useServerFn(deleteVehicle);
  const [rows, setRows] = useState<Vehicle[]>([]);
  const empty = { id: undefined as string | undefined, name: "", plate_number: "", vehicle_type: "sedan_4" as const, seats: 4, status: "available" as const, active: true, note: "" };
  const [form, setForm] = useState<typeof empty>(empty);

  const refresh = async () => { try { setRows(await listFn() as Vehicle[]); } catch (e) { toast.error((e as Error).message); } };
  useEffect(() => { refresh(); }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await upsertFn({ data: { ...form, plate_number: form.plate_number || null, note: form.note || null } });
      toast.success(form.id ? "Đã cập nhật" : "Đã thêm xe"); setForm(empty); refresh();
    } catch (e) { toast.error((e as Error).message); }
  };
  const del = async (id: string) => {
    if (!confirm("Xóa xe này?")) return;
    try { await delFn({ data: { id } }); toast.success("Đã xóa"); refresh(); } catch (e) { toast.error((e as Error).message); }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Quản lý Xe</h1>
      <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
        <Card>
          <CardHeader><CardTitle className="text-base">{form.id ? "Cập nhật xe" : "Thêm xe"}</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-3">
              <div><Label>Tên xe *</Label><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div><Label>Biển số</Label><Input value={form.plate_number} onChange={(e) => setForm({ ...form, plate_number: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Loại xe *</Label>
                  <Select value={form.vehicle_type} onValueChange={(v) => setForm({ ...form, vehicle_type: v as typeof form.vehicle_type })}>
                    <SelectTrigger><SelectValue/></SelectTrigger>
                    <SelectContent>{TYPES.map(t => <SelectItem key={t.v} value={t.v}>{t.l}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div><Label>Số chỗ *</Label><Input type="number" min={1} max={60} value={form.seats} onChange={(e) => setForm({ ...form, seats: parseInt(e.target.value) || 1 })} /></div>
              </div>
              <div>
                <Label>Trạng thái</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as typeof form.status })}>
                  <SelectTrigger><SelectValue/></SelectTrigger>
                  <SelectContent>{STATUSES.map(s => <SelectItem key={s.v} value={s.v}>{s.l}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>Ghi chú</Label><Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
              <div className="flex gap-2">
                <Button type="submit" className="flex-1">{form.id ? <><Pencil className="w-4 h-4 mr-1"/>Cập nhật</> : <><Plus className="w-4 h-4 mr-1"/>Thêm</>}</Button>
                {form.id && <Button type="button" variant="outline" onClick={() => setForm(empty)}>Hủy</Button>}
              </div>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Danh sách xe ({rows.length})</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Tên</TableHead><TableHead>Biển số</TableHead><TableHead>Loại</TableHead><TableHead>Số chỗ</TableHead><TableHead>Trạng thái</TableHead><TableHead className="w-[100px]"/></TableRow></TableHeader>
              <TableBody>
                {rows.map((v) => {
                  const status = STATUSES.find(s => s.v === v.status);
                  const type = TYPES.find(t => t.v === v.vehicle_type);
                  return (
                    <TableRow key={v.id}>
                      <TableCell className="font-medium">{v.name}</TableCell>
                      <TableCell>{v.plate_number ?? "-"}</TableCell>
                      <TableCell className="text-xs">{type?.l ?? v.vehicle_type}</TableCell>
                      <TableCell>{v.seats}</TableCell>
                      <TableCell><Badge variant="outline" className={status?.c}>{status?.l ?? v.status}</Badge></TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button size="icon" variant="ghost" onClick={() => setForm({ id: v.id, name: v.name, plate_number: v.plate_number ?? "", vehicle_type: v.vehicle_type as typeof empty.vehicle_type, seats: v.seats, status: v.status as typeof empty.status, active: v.active, note: v.note ?? "" })}><Pencil className="w-4 h-4"/></Button>
                          <Button size="icon" variant="ghost" onClick={() => del(v.id)}><Trash2 className="w-4 h-4 text-destructive"/></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
