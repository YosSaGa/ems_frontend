import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card.tsx";

export function ModuleCard({
  icon: Icon,
  name,
  description,
  path,
}: {
  icon: LucideIcon;
  name: string;
  description: string;
  path: string;
}) {
  return (
    <Link to={path} className="block">
      <Card className="h-full transition hover:shadow-md hover:border-border">
        <CardHeader>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted">
            <Icon className="h-5 w-5 text-foreground" strokeWidth={2.25} />
          </div>
          <CardTitle className="mt-3 text-base">{name}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
      </Card>
    </Link>
  );
}
