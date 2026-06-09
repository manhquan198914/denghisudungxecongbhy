import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import {
  listRoleAssignments,
  upsertRoleAssignment,
  deleteRoleAssignment,
  listDrivers,
  upsertDriver,
  deleteDriver,
  listActiveUsers,
} from "@/lib/admin.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Trash2, Pencil, Plus, ShieldCheck, Car, Users } from "lucide-react";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Quản trị hệ thống - VietinBank BHY" }] }),
  component: AdminPage,
});

const ROLE_LABEL: Record<string, string> = {
  admin: "Admin",
  approver: "Phê duyệt",
  driver: "Lái xe",
  viewer: "Phó Giám đốc",
};

const ROLE_COLOR: Record<string, string> = {
  admin: "bg-destructive/15 text-destructive border-destructive/40",
  approver: "bg-primary/15 text-primary border-primary/40",
  driver: "bg-warning/15 text-warning-foreground border-warning/40",
  viewer: "bg-muted text-foreground border-border",
};

function AdminPage() {
  const { user, loading, isAdmin, signOut } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [loading, user, navigate]);

  if (loading) return <div className="p-8 text-center text-muted-foreground">Đang tải...</div>;
  if (!user) return null;

  if (!isAdmin) {
    return (
      <div className="container mx-auto max-w-md py-12">
        <Card>
          <CardHeader><CardTitle>Không có quyền truy cập</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="text-muted-foreground">
              Trang này chỉ dành cho Admin. Tài khoản <strong>{user.email}</strong> không có quyền Admin.
            </p>
            <Link to="/app" className="text-primary hover:underline">← Về bảng điều khiển</Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-sidebar text-sidebar-foreground">
        <div className="container mx-auto flex items-center justify-between px-4 py-3">
          <div className="font-semibold">VietinBank BHY — Quản trị hệ thống</div>
          <div className="flex items-center gap-3 text-sm">
            <Link to="/app" className="hover:underline">Bảng điều khiển</Link>
            <span>{user.email}</span>
            <Button size="sm" variant="secondary" onClick={signOut}>Đăng xuất</Button>
          </div>
        </div>
      </header>
      <main className="container mx-auto px-4 py-6">
        <Tabs defaultValue="roles">
          <TabsList>
            <TabsTrigger value="roles"><ShieldCheck className="w-4 h-4 mr-1" /> Phân quyền theo email</TabsTrigger>
            <TabsTrigger value="drivers"><Car className="w-4 h-4 mr-1" /> Hồ sơ lái xe</TabsTrigger>
            <TabsTrigger value="users"><Users className="w-4 h-4 mr-1" /> Người dùng đã đăng nhập</TabsTrigger>
          </TabsList>
          <TabsContent value="roles" className="mt-4"><RolesTab /></TabsContent>
          <TabsContent value="drivers" className="mt-4"><DriversTab /></TabsContent>
          <TabsContent value="users" className="mt-4"><UsersTab /></TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

// ================== ROLES TAB ==================
type RoleAssignment = {
  id: string;
  email: string;
  role: string;
  full_name: string | null;
  phone: string | null;
  department: string | null;
  note: string | null;
  created_at: string;
};

function RolesTab() {
  const listFn = useServerFn(listRoleAssignments);
  const upsertFn = useServerFn(upsertRoleAssignment);
  const deleteFn = useServerFn(deleteRoleAssignment);

  const [rows, setRows] = useState<RoleAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    email: "",
    role: "approver",
    full_name: "",
    phone: "",
    department: "",
    note: "",
  });

  const refresh = async () => {
    setLoading(true);
    try {
      const data = await listFn();
      setRows(data as RoleAssignment[]);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { refresh(); }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await upsertFn({ data: form });
      toast.success("Đã lưu phân quyền");
      setForm({ email: "", role: "approver", full_name: "", phone: "", department: "", note: "" });
      refresh();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const onDelete = async (id: string) => {
    if (!confirm("Xóa phân quyền này? Vai trò sẽ bị thu hồi nếu user đã đăng nhập.")) return;
    try {
      await deleteFn({ data: { id } });
      toast.success("Đã xóa");
      refresh();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
      <Card>
        <CardHeader><CardTitle className="text-base">Thêm / cập nhật phân quyền</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-3">
            <div>
              <Label>Email Gmail *</Label>
              <Input
                type="email"
                required
                placeholder="nguyenvana@gmail.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div>
              <Label>Vai trò *</Label>
              <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Admin (Toàn quyền)</SelectItem>
                  <SelectItem value="approver">Phê duyệt (TP Tổ chức)</SelectItem>
                  <SelectItem value="driver">Lái xe</SelectItem>
                  <SelectItem value="viewer">Phó Giám đốc (Xem)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Họ tên</Label>
                <Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
              </div>
              <div>
                <Label>SĐT</Label>
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
            </div>
            <div>
              <Label>Phòng ban</Label>
              <Input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
            </div>
            <div>
              <Label>Ghi chú</Label>
              <Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
            </div>
            <Button type="submit" className="w-full">
              <Plus className="w-4 h-4 mr-1" /> Lưu phân quyền
            </Button>
            <p className="text-xs text-muted-foreground">
              Khi người dùng đăng nhập Google bằng email này, vai trò sẽ được tự động gán.
              Nếu họ đã đăng nhập từ trước, vai trò được gán ngay lập tức.
            </p>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Danh sách phân quyền ({rows.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p className="text-sm text-muted-foreground">Đang tải...</p> : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Vai trò</TableHead>
                  <TableHead>Họ tên</TableHead>
                  <TableHead>Phòng ban</TableHead>
                  <TableHead className="w-[60px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono text-xs">{r.email}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={ROLE_COLOR[r.role]}>{ROLE_LABEL[r.role]}</Badge>
                    </TableCell>
                    <TableCell>{r.full_name ?? "-"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{r.department ?? "-"}</TableCell>
                    <TableCell>
                      <Button size="icon" variant="ghost" onClick={() => onDelete(r.id)}>
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {!rows.length && (
                  <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-6">Chưa có phân quyền</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ================== DRIVERS TAB ==================
type Driver = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  license_no: string | null;
  active: boolean;
  notes: string | null;
  user_id: string | null;
};

function DriversTab() {
  const listFn = useServerFn(listDrivers);
  const upsertFn = useServerFn(upsertDriver);
  const deleteFn = useServerFn(deleteDriver);

  const [rows, setRows] = useState<Driver[]>([]);
  const [loading, setLoading] = useState(true);
  const empty = {
    id: undefined as string | undefined,
    full_name: "",
    email: "",
    phone: "",
    license_no: "",
    active: true,
    notes: "",
  };
  const [form, setForm] = useState(empty);

  const refresh = async () => {
    setLoading(true);
    try {
      const data = await listFn();
      setRows(data as Driver[]);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { refresh(); }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await upsertFn({
        data: {
          ...form,
          email: form.email || null,
          phone: form.phone || null,
          license_no: form.license_no || null,
          notes: form.notes || null,
        },
      });
      toast.success(form.id ? "Đã cập nhật lái xe" : "Đã thêm lái xe");
      setForm(empty);
      refresh();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const onEdit = (d: Driver) => {
    setForm({
      id: d.id,
      full_name: d.full_name,
      email: d.email ?? "",
      phone: d.phone ?? "",
      license_no: d.license_no ?? "",
      active: d.active,
      notes: d.notes ?? "",
    });
  };

  const onDelete = async (id: string) => {
    if (!confirm("Xóa lái xe này?")) return;
    try {
      await deleteFn({ data: { id } });
      toast.success("Đã xóa");
      refresh();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{form.id ? "Cập nhật lái xe" : "Thêm lái xe mới"}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-3">
            <div>
              <Label>Họ tên *</Label>
              <Input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
            </div>
            <div>
              <Label>Email (để liên kết tài khoản đăng nhập)</Label>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>SĐT</Label>
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div>
                <Label>Số GPLX</Label>
                <Input value={form.license_no} onChange={(e) => setForm({ ...form, license_no: e.target.value })} />
              </div>
            </div>
            <div>
              <Label>Ghi chú</Label>
              <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} />
              <Label className="cursor-pointer">Đang hoạt động</Label>
            </div>
            <div className="flex gap-2">
              <Button type="submit" className="flex-1">
                {form.id ? <><Pencil className="w-4 h-4 mr-1" /> Cập nhật</> : <><Plus className="w-4 h-4 mr-1" /> Thêm mới</>}
              </Button>
              {form.id && (
                <Button type="button" variant="outline" onClick={() => setForm(empty)}>Hủy</Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Danh sách lái xe ({rows.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p className="text-sm text-muted-foreground">Đang tải...</p> : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Họ tên</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>SĐT</TableHead>
                  <TableHead>GPLX</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="w-[100px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell className="font-medium">{d.full_name}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {d.email ?? "-"}
                      {d.user_id && <Badge variant="outline" className="ml-1 text-xs">đã liên kết</Badge>}
                    </TableCell>
                    <TableCell>{d.phone ?? "-"}</TableCell>
                    <TableCell>{d.license_no ?? "-"}</TableCell>
                    <TableCell>
                      {d.active
                        ? <Badge className="bg-success/15 text-success border-success/40" variant="outline">Hoạt động</Badge>
                        : <Badge variant="outline">Tạm khóa</Badge>}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" onClick={() => onEdit(d)}><Pencil className="w-4 h-4" /></Button>
                        <Button size="icon" variant="ghost" onClick={() => onDelete(d.id)}>
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {!rows.length && (
                  <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-6">Chưa có lái xe</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ================== USERS TAB ==================
type ActiveUser = {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
  roles: string[];
};

function UsersTab() {
  const listFn = useServerFn(listActiveUsers);
  const [rows, setRows] = useState<ActiveUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const data = await listFn();
        setRows(data as ActiveUser[]);
      } catch (e) {
        toast.error((e as Error).message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Người dùng đã đăng nhập ({rows.length})</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? <p className="text-sm text-muted-foreground">Đang tải...</p> : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Họ tên</TableHead>
                <TableHead>Vai trò hiện tại</TableHead>
                <TableHead>Đăng nhập lần đầu</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-mono text-xs">{u.email}</TableCell>
                  <TableCell>{u.full_name ?? "-"}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {u.roles.length
                        ? u.roles.map((r) => (
                            <Badge key={r} variant="outline" className={ROLE_COLOR[r]}>{ROLE_LABEL[r]}</Badge>
                          ))
                        : <span className="text-xs text-muted-foreground">Chưa có quyền</span>}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {new Date(u.created_at).toLocaleString("vi-VN")}
                  </TableCell>
                </TableRow>
              ))}
              {!rows.length && (
                <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-6">Chưa có ai đăng nhập</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
