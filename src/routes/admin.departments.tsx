import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { listDepartments, upsertDepartment, deleteDepartment } from "@/lib/admin.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Trash2, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/departments")({ component: DeptPage });

type Dept = { id: string; code: string | null; name: string; active: boolean; sort_order: number };

function DeptPage() {
  const listFn = useServerFn(listDepartments);
  const upsertFn = useServerFn(upsertDepartment);
  const delFn = useServerFn(deleteDepartment);
  const [rows, setRows] = useState<Dept[]>([]);
  const empty = { id: undefined as string | undefined, code: "", name: "", active: true, sort_order: 0 };
  const [form, setForm] = useState(empty);

  const refresh = async () => {
    try { setRows(await listFn() as Dept[]); } catch (e) { toast.error((e as Error).message); }
  };
  useEffect(() => { refresh(); }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await upsertFn({ data: { ...form, code: form.code || null } });
      toast.success(form.id ? "Đã cập nhật" : "Đã thêm");
      setForm(empty); refresh();
    } catch (e) { toast.error((e as Error).message); }
  };
  const del = async (id: string) => {
    if (!confirm("Xóa phòng ban này?")) return;
    try { await delFn({ data: { id } }); toast.success("Đã xóa"); refresh(); } catch (e) { toast.error((e as Error).message); }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Quản lý Phòng ban</h1>
      <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
        <Card>
          <CardHeader><CardTitle className="text-base">{form.id ? "Cập nhật" : "Thêm phòng ban"}</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-3">
              <div><Label>Tên *</Label><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div><Label>Mã</Label><Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></div>
              <div><Label>Thứ tự</Label><Input type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: parseInt(e.target.value) || 0 })} /></div>
              <div className="flex items-center gap-2"><Switch checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} /><Label>Đang hoạt động</Label></div>
              <div className="flex gap-2">
                <Button type="submit" className="flex-1">{form.id ? <><Pencil className="w-4 h-4 mr-1"/>Cập nhật</> : <><Plus className="w-4 h-4 mr-1"/>Thêm</>}</Button>
                {form.id && <Button type="button" variant="outline" onClick={() => setForm(empty)}>Hủy</Button>}
              </div>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Danh sách ({rows.length})</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Mã</TableHead><TableHead>Tên</TableHead><TableHead>Thứ tự</TableHead><TableHead>Trạng thái</TableHead><TableHead className="w-[100px]"></TableHead></TableRow></TableHeader>
              <TableBody>
                {rows.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell className="font-mono text-xs">{d.code ?? "-"}</TableCell>
                    <TableCell className="font-medium">{d.name}</TableCell>
                    <TableCell>{d.sort_order}</TableCell>
                    <TableCell>{d.active ? <Badge variant="outline" className="bg-success/15 text-success">Hoạt động</Badge> : <Badge variant="outline">Tạm khóa</Badge>}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" onClick={() => setForm({ id: d.id, code: d.code ?? "", name: d.name, active: d.active, sort_order: d.sort_order })}><Pencil className="w-4 h-4"/></Button>
                        <Button size="icon" variant="ghost" onClick={() => del(d.id)}><Trash2 className="w-4 h-4 text-destructive"/></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
