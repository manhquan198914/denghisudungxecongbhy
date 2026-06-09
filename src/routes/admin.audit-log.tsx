import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { listAuditLogs } from "@/lib/admin.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/audit-log")({ component: Page });

type Log = { id: string; user_email: string | null; action: string; entity_type: string; entity_id: string | null; new_value: unknown; old_value: unknown; created_at: string };

function Page() {
  const fn = useServerFn(listAuditLogs);
  const [rows, setRows] = useState<Log[]>([]);
  useEffect(() => {
    fn().then(d => setRows(d as Log[])).catch(e => toast.error((e as Error).message));
  }, []);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Nhật ký hệ thống</h1>
      <Card>
        <CardHeader><CardTitle className="text-base">200 thao tác gần nhất</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Thời gian</TableHead><TableHead>Người thực hiện</TableHead><TableHead>Hành động</TableHead><TableHead>Đối tượng</TableHead><TableHead>Chi tiết</TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map(r => (
                <TableRow key={r.id}>
                  <TableCell className="text-xs whitespace-nowrap">{new Date(r.created_at).toLocaleString("vi-VN")}</TableCell>
                  <TableCell className="text-xs font-mono">{r.user_email ?? "-"}</TableCell>
                  <TableCell><Badge variant="outline">{r.action}</Badge></TableCell>
                  <TableCell className="text-xs">{r.entity_type}{r.entity_id ? ` · ${r.entity_id.slice(0, 8)}` : ""}</TableCell>
                  <TableCell className="text-xs text-muted-foreground max-w-md truncate">{r.new_value ? JSON.stringify(r.new_value) : (r.old_value ? JSON.stringify(r.old_value) : "-")}</TableCell>
                </TableRow>
              ))}
              {!rows.length && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-6">Chưa có log</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
