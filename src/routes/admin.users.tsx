import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  listAllUsers, adminCreateUser, adminUpdateUser, adminChangeUserRole,
  adminResetPassword, listPasswordResetRequests, updatePasswordResetRequest,
} from "@/lib/users.functions";
import { listDepartments, listRoleAssignments, upsertRoleAssignment, deleteRoleAssignment } from "@/lib/admin.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Plus, Search, KeyRound, UserX, UserCheck, Copy, Trash2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/users")({ component: UsersPage });

const ROLES = [
  { v: "super_admin", l: "Super Admin", c: "bg-destructive text-destructive-foreground" },
  { v: "admin", l: "Admin", c: "bg-destructive/15 text-destructive border-destructive/40" },
  { v: "approver_level_1", l: "Phê duyệt cấp 1", c: "bg-primary/15 text-primary border-primary/40" },
  { v: "approver_level_2", l: "Phê duyệt cấp 2 (Lãnh đạo)", c: "bg-amber-100 text-amber-800 border-amber-300" },
  { v: "driver", l: "Lái xe", c: "bg-warning/15 text-warning-foreground" },
];

type UserRow = {
  id: string; email: string | null; full_name: string | null; phone: string | null;
  status: string; department_id: string | null; created_at: string;
  must_change_password: boolean; last_password_change: string | null; roles: string[];
};
type Dept = { id: string; name: string };
type RoleAssign = { id: string; email: string; role: string; full_name: string | null; phone: string | null; department: string | null; note: string | null };
type ResetReq = { id: string; email: string; status: string; notes: string | null; created_at: string; handled_at: string | null };

function UsersPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Quản lý Người dùng & Phân quyền</h1>
      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users">Người dùng</TabsTrigger>
          <TabsTrigger value="roles">Phân quyền theo email</TabsTrigger>
          <TabsTrigger value="resets">Yêu cầu reset mật khẩu</TabsTrigger>
        </TabsList>
        <TabsContent value="users" className="mt-4"><UsersTab/></TabsContent>
        <TabsContent value="roles" className="mt-4"><RolesTab/></TabsContent>
        <TabsContent value="resets" className="mt-4"><ResetsTab/></TabsContent>
      </Tabs>
    </div>
  );
}

function UsersTab() {
  const listFn = useServerFn(listAllUsers);
  const deptFn = useServerFn(listDepartments);
  const createFn = useServerFn(adminCreateUser);
  const updateFn = useServerFn(adminUpdateUser);
  const roleFn = useServerFn(adminChangeUserRole);
  const resetFn = useServerFn(adminResetPassword);

  const [rows, setRows] = useState<UserRow[]>([]);
  const [depts, setDepts] = useState<Dept[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<UserRow | null>(null);
  const [tempPwd, setTempPwd] = useState<{ email: string; password: string } | null>(null);

  const refresh = async () => {
    try {
      const [u, d] = await Promise.all([listFn(), deptFn()]);
      setRows(u as UserRow[]);
      setDepts(d as Dept[]);
    } catch (e) { toast.error((e as Error).message); }
  };
  useEffect(() => { refresh(); }, []);

  const filtered = useMemo(() => rows.filter((u) => {
    const s = search.trim().toLowerCase();
    if (s && !`${u.email ?? ""} ${u.full_name ?? ""} ${u.phone ?? ""}`.toLowerCase().includes(s)) return false;
    if (roleFilter !== "all" && !u.roles.includes(roleFilter)) return false;
    if (statusFilter !== "all" && u.status !== statusFilter) return false;
    return true;
  }), [rows, search, roleFilter, statusFilter]);

  const onToggleStatus = async (u: UserRow) => {
    const next = u.status === "active" ? "inactive" : "active";
    if (next === "inactive" && !confirm(`Vô hiệu hóa ${u.email}? Mọi quyền sẽ bị thu hồi.`)) return;
    try { await updateFn({ data: { id: u.id, status: next } }); toast.success("Đã cập nhật"); refresh(); }
    catch (e) { toast.error((e as Error).message); }
  };

  const onResetPwd = async (u: UserRow) => {
    if (!confirm(`Reset mật khẩu cho ${u.email}? Mật khẩu mới sẽ hiển thị 1 lần.`)) return;
    try {
      const r = await resetFn({ data: { user_id: u.id } }) as { temp_password: string };
      setTempPwd({ email: u.email ?? u.id, password: r.temp_password });
      refresh();
    } catch (e) { toast.error((e as Error).message); }
  };

  const onChangeRole = async (u: UserRow, role: string) => {
    try { await roleFn({ data: { user_id: u.id, role: role as never } }); toast.success("Đã đổi vai trò"); refresh(); }
    catch (e) { toast.error((e as Error).message); }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="pt-4">
          <div className="grid gap-2 md:grid-cols-[1fr_180px_180px_auto]">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-muted-foreground" />
              <Input placeholder="Tìm theo email, tên, SĐT" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-8" />
            </div>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger><SelectValue placeholder="Vai trò" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả vai trò</SelectItem>
                {ROLES.map(r => <SelectItem key={r.v} value={r.v}>{r.l}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger><SelectValue placeholder="Trạng thái" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả</SelectItem>
                <SelectItem value="active">Hoạt động</SelectItem>
                <SelectItem value="inactive">Vô hiệu</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={() => setCreateOpen(true)}><Plus className="w-4 h-4 mr-1" />Tạo người dùng</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Danh sách ({filtered.length})</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow>
              <TableHead>Email</TableHead><TableHead>Họ tên</TableHead>
              <TableHead>SĐT</TableHead><TableHead>Phòng ban</TableHead>
              <TableHead>Vai trò</TableHead><TableHead>Trạng thái</TableHead>
              <TableHead className="text-right">Thao tác</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {filtered.map((u) => (
                <TableRow key={u.id} className={u.status === "inactive" ? "opacity-50" : ""}>
                  <TableCell className="font-mono text-xs">
                    {u.email ?? "-"}
                    {u.must_change_password && <Badge variant="outline" className="ml-1 text-[10px]">cần đổi MK</Badge>}
                  </TableCell>
                  <TableCell>{u.full_name ?? "-"}</TableCell>
                  <TableCell className="text-xs">{u.phone ?? "-"}</TableCell>
                  <TableCell className="text-xs">{depts.find(d => d.id === u.department_id)?.name ?? "-"}</TableCell>
                  <TableCell>
                    <Select value={u.roles[0] ?? ""} onValueChange={(v) => onChangeRole(u, v)}>
                      <SelectTrigger className="h-8 w-[140px]"><SelectValue placeholder="Chưa có" /></SelectTrigger>
                      <SelectContent>{ROLES.map(r => <SelectItem key={r.v} value={r.v}>{r.l}</SelectItem>)}</SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    {u.status === "active"
                      ? <Badge variant="outline" className="bg-success/15 text-success">Hoạt động</Badge>
                      : <Badge variant="outline">Vô hiệu</Badge>}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="outline" onClick={() => setEditing(u)}>Sửa</Button>
                      <Button size="sm" variant="outline" onClick={() => onResetPwd(u)} title="Reset mật khẩu">
                        <KeyRound className="w-3 h-3" />
                      </Button>
                      <Button size="sm" variant={u.status === "active" ? "outline" : "default"} onClick={() => onToggleStatus(u)}>
                        {u.status === "active" ? <UserX className="w-3 h-3" /> : <UserCheck className="w-3 h-3" />}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {!filtered.length && <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-6">Không có người dùng phù hợp</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <CreateUserDialog
        open={createOpen} onOpenChange={setCreateOpen}
        depts={depts}
        onCreated={(t) => { setTempPwd(t); refresh(); }}
        createFn={createFn}
      />
      {editing && (
        <EditUserDialog
          user={editing} depts={depts}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); refresh(); }}
          updateFn={updateFn}
        />
      )}
      {tempPwd && <TempPwdDialog data={tempPwd} onClose={() => setTempPwd(null)} />}
    </div>
  );
}

function CreateUserDialog({ open, onOpenChange, depts, onCreated, createFn }: {
  open: boolean; onOpenChange: (v: boolean) => void; depts: Dept[];
  onCreated: (t: { email: string; password: string }) => void;
  createFn: (args: { data: unknown }) => Promise<unknown>;
}) {
  const [form, setForm] = useState({
    email: "", full_name: "", phone: "", department_id: "", role: "approver_level_1", force_change: true, password: "",
  });
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const r = await createFn({ data: {
        email: form.email, full_name: form.full_name, phone: form.phone || null,
        department_id: form.department_id || null, role: form.role,
        force_change: form.force_change,
        ...(form.password ? { password: form.password } : {}),
      }}) as { temp_password: string };
      toast.success("Đã tạo người dùng");
      onCreated({ email: form.email, password: r.temp_password });
      onOpenChange(false);
      setForm({ email: "", full_name: "", phone: "", department_id: "", role: "approver_level_1", force_change: true, password: "" });
    } catch (e) { toast.error((e as Error).message); }
    finally { setLoading(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Tạo người dùng mới</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div><Label>Email *</Label><Input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div><Label>Họ tên *</Label><Input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-2">
            <div><Label>SĐT</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            <div>
              <Label>Phòng ban</Label>
              <Select value={form.department_id} onValueChange={(v) => setForm({ ...form, department_id: v })}>
                <SelectTrigger><SelectValue placeholder="-- Chọn --" /></SelectTrigger>
                <SelectContent>{depts.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label>Vai trò *</Label>
            <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{ROLES.map(r => <SelectItem key={r.v} value={r.v}>{r.l}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <Label>Mật khẩu tạm (để trống = hệ thống tự sinh)</Label>
            <Input type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Tối thiểu 8 ký tự" />
          </div>
          <div className="flex items-center justify-between rounded border p-2">
            <div><Label className="text-sm">Bắt buộc đổi mật khẩu lần đầu</Label></div>
            <Switch checked={form.force_change} onCheckedChange={(v) => setForm({ ...form, force_change: v })} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Hủy</Button>
            <Button type="submit" disabled={loading}>{loading ? "Đang tạo..." : "Tạo"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditUserDialog({ user, depts, onClose, onSaved, updateFn }: {
  user: UserRow; depts: Dept[]; onClose: () => void; onSaved: () => void;
  updateFn: (args: { data: unknown }) => Promise<unknown>;
}) {
  const [form, setForm] = useState({
    full_name: user.full_name ?? "", phone: user.phone ?? "", department_id: user.department_id ?? "",
  });
  const [loading, setLoading] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await updateFn({ data: { id: user.id, full_name: form.full_name, phone: form.phone || null, department_id: form.department_id || null } });
      toast.success("Đã lưu"); onSaved();
    } catch (e) { toast.error((e as Error).message); }
    finally { setLoading(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Sửa thông tin: {user.email}</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div><Label>Họ tên</Label><Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></div>
          <div><Label>SĐT</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div>
            <Label>Phòng ban</Label>
            <Select value={form.department_id} onValueChange={(v) => setForm({ ...form, department_id: v })}>
              <SelectTrigger><SelectValue placeholder="-- Chọn --" /></SelectTrigger>
              <SelectContent>{depts.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Hủy</Button>
            <Button type="submit" disabled={loading}>{loading ? "Đang lưu..." : "Lưu"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function TempPwdDialog({ data, onClose }: { data: { email: string; password: string }; onClose: () => void }) {
  const copy = () => {
    navigator.clipboard.writeText(`Email: ${data.email}\nMật khẩu tạm: ${data.password}`);
    toast.success("Đã sao chép");
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Mật khẩu tạm thời</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <p className="text-sm text-warning-foreground bg-warning/15 p-2 rounded">
            ⚠ Mật khẩu này chỉ hiển thị 1 lần. Hãy sao chép và gửi cho người dùng ngay.
          </p>
          <div className="space-y-1">
            <Label className="text-xs">Email</Label>
            <div className="font-mono text-sm border rounded px-2 py-1 bg-muted">{data.email}</div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Mật khẩu tạm</Label>
            <div className="font-mono text-lg border rounded px-2 py-2 bg-muted">{data.password}</div>
          </div>
          <p className="text-xs text-muted-foreground">Người dùng sẽ được yêu cầu đổi mật khẩu ngay lần đăng nhập đầu tiên.</p>
        </div>
        <DialogFooter>
          <Button onClick={copy} variant="outline"><Copy className="w-4 h-4 mr-1" />Sao chép</Button>
          <Button onClick={onClose}>Đóng</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RolesTab() {
  const listFn = useServerFn(listRoleAssignments);
  const upsertFn = useServerFn(upsertRoleAssignment);
  const delFn = useServerFn(deleteRoleAssignment);
  const [rows, setRows] = useState<RoleAssign[]>([]);
  const [form, setForm] = useState({ email: "", role: "approver", full_name: "", phone: "", department: "", note: "" });

  const refresh = async () => { try { setRows(await listFn() as RoleAssign[]); } catch (e) { toast.error((e as Error).message); } };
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
    if (!confirm("Xóa phân quyền? Quyền sẽ bị thu hồi nếu user đã đăng nhập.")) return;
    try { await delFn({ data: { id } }); toast.success("Đã xóa"); refresh(); } catch (e) { toast.error((e as Error).message); }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
      <Card>
        <CardHeader><CardTitle className="text-base">Gán quyền theo email (Google login)</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-3">
            <div><Label>Email Gmail *</Label><Input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div>
              <Label>Vai trò *</Label>
              <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{ROLES.map(r => <SelectItem key={r.v} value={r.v}>{r.l}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Họ tên</Label><Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></div>
              <div><Label>SĐT</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            </div>
            <div><Label>Phòng ban</Label><Input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></div>
            <div><Label>Ghi chú</Label><Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
            <Button type="submit" className="w-full"><Plus className="w-4 h-4 mr-1" />Lưu</Button>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Danh sách ({rows.length})</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Email</TableHead><TableHead>Vai trò</TableHead><TableHead>Họ tên</TableHead><TableHead className="w-[60px]" /></TableRow></TableHeader>
            <TableBody>
              {rows.map((r) => {
                const role = ROLES.find(x => x.v === r.role);
                return (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono text-xs">{r.email}</TableCell>
                    <TableCell><Badge variant="outline" className={role?.c}>{role?.l ?? r.role}</Badge></TableCell>
                    <TableCell>{r.full_name ?? "-"}</TableCell>
                    <TableCell><Button size="icon" variant="ghost" onClick={() => del(r.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button></TableCell>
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

function ResetsTab() {
  const listFn = useServerFn(listPasswordResetRequests);
  const updFn = useServerFn(updatePasswordResetRequest);
  const [rows, setRows] = useState<ResetReq[]>([]);
  const refresh = async () => { try { setRows(await listFn() as ResetReq[]); } catch (e) { toast.error((e as Error).message); } };
  useEffect(() => { refresh(); }, []);

  const setStatus = async (id: string, status: "handled" | "dismissed") => {
    try { await updFn({ data: { id, status } }); toast.success("Đã cập nhật"); refresh(); }
    catch (e) { toast.error((e as Error).message); }
  };

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Yêu cầu reset mật khẩu ({rows.length})</CardTitle></CardHeader>
      <CardContent>
        <Table>
          <TableHeader><TableRow>
            <TableHead>Email</TableHead><TableHead>Ghi chú</TableHead>
            <TableHead>Trạng thái</TableHead><TableHead>Thời gian</TableHead>
            <TableHead className="text-right">Thao tác</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-mono text-xs">{r.email}</TableCell>
                <TableCell className="text-xs">{r.notes ?? "-"}</TableCell>
                <TableCell>
                  {r.status === "pending"
                    ? <Badge variant="outline" className="bg-warning/15 text-warning-foreground">Chờ xử lý</Badge>
                    : r.status === "handled"
                    ? <Badge variant="outline" className="bg-success/15 text-success">Đã xử lý</Badge>
                    : <Badge variant="outline">Đã bỏ qua</Badge>}
                </TableCell>
                <TableCell className="text-xs">{new Date(r.created_at).toLocaleString("vi-VN")}</TableCell>
                <TableCell className="text-right">
                  {r.status === "pending" && (
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="default" onClick={() => setStatus(r.id, "handled")}>Đã xử lý</Button>
                      <Button size="sm" variant="outline" onClick={() => setStatus(r.id, "dismissed")}>Bỏ qua</Button>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {!rows.length && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-6">Chưa có yêu cầu nào</TableCell></TableRow>}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
