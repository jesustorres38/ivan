import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

// Página provisional (F0-04). Los textos pasarán a next-intl en F5-02.
export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>
            <h1>ivanbcn</h1>
          </CardTitle>
          <CardDescription>
            Sesiones y notas de tus clientes de boxeo en menos de 30 segundos.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Estamos construyendo la app. Muy pronto podrás iniciar sesión.
          </p>
        </CardContent>
        <CardFooter>
          <Button className="w-full" disabled>
            Iniciar sesión
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
}
