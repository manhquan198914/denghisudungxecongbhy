import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  listRoleAssignments, upsertRoleAssignment, deleteRoleAssignment,
  listActiveUsers, updateUserProfile, listDepartments,
} from "@/lib/admin.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Trash2, Plus, UserX, UserCheck } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/users")({ component: UsersPage });

const ROLES = [
  { v: "super_admin", l: "Super Admin", c: "bg-destructive text-destructive-foreground" },
  { v: "admin", l: "Admin", c: "bg-destructive/15 text-destructive border-destructive/40" },
  { v: "approver", l: "Phê duyệt", c: "bg-primary/15 text-primary border-primary/40" },
  { v: "driver", l: "Lái xe", c: "bg-warning/15 text-warning-foreground" },
  { v: "report_user", l: "Người xem báo cáo", c: "bg-blue-100 text-blue-700" },
  { v: "viewer", l: "Người xem", c: "bg-muted" },
];

type Role = { id: string; email: string; role: string; full_name: string | null; phone: string | null; department: string | null; note: string | null };
type ActiveUser = { id: string; email: string | null; full_name: string | null; phone: string | null; status: string; department_id: string | null; created_at: string; roles: string[] };
type Dept = { id: string; name: string };

function UsersPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Quản lý Người dùng & Phân quyền</h1>
      <Tabs defaultValue="roles">
        <TabsList>
          <TabsTrigger value="roles">Phân quyền theo email</TabsTrigger>
          <TabsTrigger value="active">Người dùng đang hoạt động</TabsTrigger>
        </TabsList>
        <TabsContent value="roles" className="mt-4"><RolesTab/></TabsContent>
        <TabsContent value="active" className="mt-4"><ActiveTab/></TabsContent>
      </Tabs>
    </div>
  );
}

function RolesTab() {
  const listFn = useServerFn(listRoleAssignments);
  const upsertFn = useServerFn(upsertRoleAssignment);
  const delFn = useServerFn(deleteRoleAssignment);
  const [rows, setRows] = useState<Role[]>([]);
  const [form, setForm] = useState({ email: "", role: "approver", full_name: "", phone: "", department: "", note: "" });

  const refresh = async () => { try { setRows(await listFn() as Role[]); } catch (e) { toast.error((e as Error).message); } };
  useEffect(() => { refresh(); }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await upsertFn({ data: form });
      toast.success("Đã lưu phân quyền");
      setForm({ email: "", role: "approver", full_name: "", phone: "", department: "", note: "" });
      refresh();
    } catch (e) { toast.error((e as Error).message); }
  };
  const del = async (id: string) => {
    if (!confirm("Xóa phân quyền? Vai trò sẽ bị thu hồi nếu user đã đăng nhập.")) return;
    try { await delFn({ data: { id } }); toast.success("Đã xóa"); refresh(); } catch (e) { toast.error((e as Error).message); }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
      <Card>
        <CardHeader><CardTitle className="text-base">Gán quyền theo email</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-3">
            <div><Label>Email Gmail *</Label><Input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}/></div>
            <div>
              <Label>Vai trò *</Label>
              <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                <SelectTrigger><SelectValue/></SelectTrigger>
                <SelectContent>{ROLES.map(r => <SelectItem key={r.v} value={r.v}>{r.l}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Họ tên</Label><Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })}/></div>
              <div><Label>SĐT</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}/></div>
            </div>
            <div><Label>Phòng ban</Label><Input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}/></div>
            <div><Label>Ghi chú</Label><Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })}/></div>
            <Button type="submit" className="w-full"><Plus className="w-4 h-4 mr-1"/>Lưu</Button>
            <p className="text-xs text-muted-foreground">Quyền sẽ tự động được cấp khi người dùng đăng nhập Google bằng email này.</p>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Danh sách phân quyền ({rows.length})</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Email</TableHead><TableHead>Vai trò</TableHead><TableHead>Họ tên</TableHead><TableHead>Phòng ban</TableHead><TableHead className="w-[60px]"/></TableRow></TableHeader>
            <TableBody>
              {rows.map((r) => {
                const role = ROLES.find(x => x.v === r.role);
                return (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono text-xs">{r.email}</TableCell>
                    <TableCell><Badge variant="outline" className={role?.c}>{role?.l ?? r.role}</Badge></TableCell>
                    <TableCell>{r.full_name ?? "-"}</TableCell>
                    <TableCell className="text-xs">{r.department ?? "-"}</TableCell>
                    <TableCell><Button size="icon" variant="ghost" onClick={() => del(r.id)}><Trash2 className="w-4 h-4 text-destructive"/></Button></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function ActiveTab() {
  const listFn = useServerFn(listActiveUsers);
  const updateFn = useServerFn(updateUserProfile);
  const deptFn = useServerFn(listDepartments);
  const [rows, setRows] = useState<ActiveUser[]>([]);
  const [depts, setDepts] = useState<Dept[]>([]);

  const refresh = async () => {
    try {
      const [u, d] = await Promise.all([listFn(), deptFn()]);
      setRows(u as ActiveUser[]);
      setDepts(d as Dept[]);
    } catch (e) { toast.error((e as Error).message); }
  };
  useEffect(() => { refresh(); }, []);

  const toggleStatus = async (u: ActiveUser) => {
    const next = u.status === "active" ? "inactive" : "active";
    if (next === "inactive" && !confirm("Vô hiệu hóa tài khoản này và thu hồi mọi vai trò?")) return;
    try {
      await updateFn({ data: { id: u.id, status: next, full_name: u.full_name, phone: u.phone, department_id: u.department_id } });
      toast.success("Đã cập nhật"); refresh();
    } catch (e) { toast.error((e as Error).message); }
  };

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Người dùng đã đăng nhập ({rows.length})</CardTitle></CardHeader>
      <CardContent>
        <Table>
          <TableHeader><TableRow><TableHead>Email</TableHead><TableHead>Họ tên</TableHead><TableHead>Vai trò</TableHead><TableHead>Trạng thái</TableHead><TableHead className="w-[120px]"/></TableRow></TableHeader>
          <TableBody>
            {rows.map((u) => (
              <TableRow key={u.id} className={u.status === "inactive" ? "opacity-50" : ""}>
                <TableCell className="font-mono text-xs">{u.email ?? "-"}</TableCell>
                <TableCell>{u.full_name ?? "-"}</TableCell>
                <TableCell><div className="flex gap-1 flex-wrap">{u.roles.length ? u.roles.map(r => <Badge key={r} variant="outline" className={ROLES.find(x => x.v === r)?.c}>{ROLES.find(x => x.v === r)?.l ?? r}</Badge>) : <span className="text-xs text-muted-foreground">Chưa có quyền</span>}</div></TableCell>
                <TableCell>{u.status === "active" ? <Badge className="bg-success/15 text-success" variant="outline">Hoạt động</Badge> : <Badge variant="outline">Vô hiệu</Badge>}</TableCell>
                <TableCell>
                  <Button size="sm" variant={u.status === "active" ? "outline" : "default"} onClick={() => toggleStatus(u)}>
                    {u.status === "active" ? <><UserX className="w-3 h-3 mr-1"/>Vô hiệu</> : <><UserCheck className="w-3 h-3 mr-1"/>Kích hoạt</>}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {!rows.length && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-6">Chưa có người dùng nào đăng nhập</TableCell></TableRow>}
          </TableBody>
        </Table>
        {depts.length === 0 && null}
      </CardContent>
    </Card>
  );
}
