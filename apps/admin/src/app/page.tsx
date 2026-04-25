import { Button } from "@repo/ui/components/button";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8">
      <h1 className="text-3xl font-semibold">Admin Panel</h1>
      <p className="text-muted-foreground">
        Monorepo iskeleti hazır. Ürün modülü eklenecek.
      </p>
      <Button>Test Butonu</Button>
    </main>
  );
}