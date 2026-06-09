import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { listRoleAssignments, upsertRoleAssignment, deleteRoleAssignment } from "@/lib/admin.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Trash2, Plus, Mail } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/approvers")({ component: Page });

type Role = { id: string; email: string; role: string; full_name: string | null; phone: string | null; department: string | null; note: string | null };

function Page() {
  const listFn = useServerFn(listRoleAssignments);
  const upsertFn = useServerFn(upsertRoleAssignment);
  const delFn = useServerFn(deleteRoleAssignment);
  const [rows, setRows] = useState<Role[]>([]);
  const [form, setForm] = useState({ email: "", full_name: "", phone: "", note: "" });

  const refresh = async () => {
    try {
      const all = await listFn() as Role[];
      setRows(all.filter(r => r.role === "approver_level_1" || r.role === "approver"));
    } catch (e) { toast.error((e as Error).message); }
  };
  useEffect(() => { refresh(); }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await upsertFn({ data: { ...form, role: "approver_level_1", department: "Phòng Tổ Chức Tổng Hợp" } });
      toast.success("Đã thêm người phê duyệt");
      setForm({ email: "", full_name: "", phone: "", note: "" });
      refresh();
    } catch (e) { toast.error((e as Error).message); }
  };
  const del = async (id: string) => {
    if (!confirm("Xóa người phê duyệt này?")) return;
    try { await delFn({ data: { id } }); toast.success("Đã xóa"); refresh(); } catch (e) { toast.error((e as Error).message); }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Quản lý Người phê duyệt</h1>
      <p className="text-sm text-muted-foreground">Người phê duyệt (TP Tổ Chức Tổng Hợp) nhận email thông báo khi có yêu cầu đặt xe mới và có quyền duyệt/từ chối.</p>
      <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
        <Card>
          <CardHeader><CardTitle className="text-base">Thêm người phê duyệt</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-3">
              <div><Label>Email Gmail *</Label><Input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}/></div>
              <div><Label>Họ tên</Label><Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })}/></div>
              <div><Label>SĐT</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}/></div>
              <div><Label>Ghi chú</Label><Input placeholder="VD: Chính / Dự phòng" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })}/></div>
              <Button type="submit" className="w-full"><Plus className="w-4 h-4 mr-1"/>Thêm</Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Danh sách ({rows.length})</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Email</TableHead><TableHead>Họ tên</TableHead><TableHead>SĐT</TableHead><TableHead>Ghi chú</TableHead><TableHead className="w-[60px]"/></TableRow></TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono text-xs"><Mail className="w-3 h-3 inline mr-1 text-muted-foreground"/>{r.email}</TableCell>
                    <TableCell>{r.full_name ?? "-"}</TableCell>
                    <TableCell>{r.phone ?? "-"}</TableCell>
                    <TableCell><Badge variant="outline">{r.note ?? "-"}</Badge></TableCell>
                    <TableCell><Button size="icon" variant="ghost" onClick={() => del(r.id)}><Trash2 className="w-4 h-4 text-destructive"/></Button></TableCell>
                  </TableRow>
                ))}
                {!rows.length && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-6">Chưa có người phê duyệt</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
