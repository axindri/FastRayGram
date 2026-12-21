import { Spinner } from "@/components/ui/spinner";

export function LoadingScreen() {
  return (
    <div className="grid min-h-screen place-items-center">
      <Spinner className="size-8 text-muted-foreground" />
    </div>
  );
}
