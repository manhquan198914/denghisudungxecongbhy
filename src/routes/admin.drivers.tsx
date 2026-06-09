import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { listDrivers, upsertDriver, deleteDriver } from "@/lib/admin.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Trash2, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/drivers")({ component: DriversPage });

const STATUSES = [
  { v: "available", l: "Sẵn sàng", c: "bg-success/15 text-success" },
  { v: "busy", l: "Đang trực", c: "bg-warning/15 text-warning" },
  { v: "on_leave", l: "Nghỉ phép", c: "bg-orange-100 text-orange-700" },
  { v: "inactive", l: "Ngừng dùng", c: "bg-muted" },
];

type Driver = {
  id: string; full_name: string; email: string | null; phone: string | null;
  license_no: string | null; active: boolean; status: string; user_id: string | null; notes: string | null;
};

function DriversPage() {
  const listFn = useServerFn(listDrivers);
  const upsertFn = useServerFn(upsertDriver);
  const delFn = useServerFn(deleteDriver);
  const [rows, setRows] = useState<Driver[]>([]);
  const empty = { id: undefined as string | undefined, full_name: "", email: "", phone: "", license_no: "", active: true, status: "available" as const, notes: "" };
  const [form, setForm] = useState<typeof empty>(empty);

  const refresh = async () => { try { setRows(await listFn() as Driver[]); } catch (e) { toast.error((e as Error).message); } };
  useEffect(() => { refresh(); }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await upsertFn({ data: { ...form, email: form.email || null, phone: form.phone || null, license_no: form.license_no || null, notes: form.notes || null } });
      toast.success(form.id ? "Đã cập nhật" : "Đã thêm lái xe"); setForm(empty); refresh();
    } catch (e) { toast.error((e as Error).message); }
  };
  const del = async (id: string) => {
    if (!confirm("Xóa lái xe này?")) return;
    try { await delFn({ data: { id } }); toast.success("Đã xóa"); refresh(); } catch (e) { toast.error((e as Error).message); }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Quản lý Lái xe</h1>
      <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
        <Card>
          <CardHeader><CardTitle className="text-base">{form.id ? "Cập nhật lái xe" : "Thêm lái xe"}</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-3">
              <div><Label>Họ tên *</Label><Input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })}/></div>
              <div><Label>Email Google (để liên kết tài khoản)</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}/></div>
              <div className="grid grid-cols-2 gap-2">
                <div><Label>SĐT</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}/></div>
                <div><Label>Số GPLX</Label><Input value={form.license_no} onChange={(e) => setForm({ ...form, license_no: e.target.value })}/></div>
              </div>
              <div>
                <Label>Trạng thái</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as typeof form.status })}>
                  <SelectTrigger><SelectValue/></SelectTrigger>
                  <SelectContent>{STATUSES.map(s => <SelectItem key={s.v} value={s.v}>{s.l}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>Ghi chú</Label><Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })}/></div>
              <div className="flex items-center gap-2"><Switch checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })}/><Label>Đang hoạt động</Label></div>
              <div className="flex gap-2">
                <Button type="submit" className="flex-1">{form.id ? <><Pencil className="w-4 h-4 mr-1"/>Cập nhật</> : <><Plus className="w-4 h-4 mr-1"/>Thêm</>}</Button>
                {form.id && <Button type="button" variant="outline" onClick={() => setForm(empty)}>Hủy</Button>}
              </div>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Danh sách lái xe ({rows.length})</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Họ tên</TableHead><TableHead>Email</TableHead><TableHead>SĐT</TableHead><TableHead>GPLX</TableHead><TableHead>Trạng thái</TableHead><TableHead className="w-[100px]"/></TableRow></TableHeader>
              <TableBody>
                {rows.map((d) => {
                  const st = STATUSES.find(s => s.v === d.status);
                  return (
                    <TableRow key={d.id}>
                      <TableCell className="font-medium">{d.full_name}</TableCell>
                      <TableCell className="font-mono text-xs">{d.email ?? "-"}{d.user_id && <Badge variant="outline" className="ml-1 text-[10px]">đã liên kết</Badge>}</TableCell>
                      <TableCell>{d.phone ?? "-"}</TableCell>
                      <TableCell>{d.license_no ?? "-"}</TableCell>
                      <TableCell><Badge variant="outline" className={st?.c}>{st?.l ?? d.status}</Badge></TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button size="icon" variant="ghost" onClick={() => setForm({ id: d.id, full_name: d.full_name, email: d.email ?? "", phone: d.phone ?? "", license_no: d.license_no ?? "", active: d.active, status: d.status as typeof empty.status, notes: d.notes ?? "" })}><Pencil className="w-4 h-4"/></Button>
                          <Button size="icon" variant="ghost" onClick={() => del(d.id)}><Trash2 className="w-4 h-4 text-destructive"/></Button>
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
