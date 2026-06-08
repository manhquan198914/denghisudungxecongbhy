import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/tra-cuu/")({
  head: () => ({ meta: [{ title: "Tra cứu yêu cầu - VietinBank BHY" }] }),
  component: Lookup,
});

function Lookup() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  return (
    <div className="container mx-auto max-w-md px-4 py-12">
      <Card>
        <CardHeader>
          <CardTitle>Tra cứu yêu cầu đặt xe</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            placeholder="Nhập mã tra cứu"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="font-mono uppercase"
          />
          <Button
            className="w-full"
            disabled={code.length < 4}
            onClick={() => navigate({ to: "/tra-cuu/$code", params: { code } })}
          >
            Tra cứu
          </Button>
          <Link to="/" className="block text-center text-sm text-muted-foreground hover:underline">
            ← Về trang chủ
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
