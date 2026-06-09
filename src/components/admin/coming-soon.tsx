import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function ComingSoon({ title, phase, description }: { title: string; phase: string; description?: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground space-y-2">
        <p>Module này sẽ được triển khai ở <strong className="text-foreground">{phase}</strong>.</p>
        {description && <p>{description}</p>}
      </CardContent>
    </Card>
  );
}
