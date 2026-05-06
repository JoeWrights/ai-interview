import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  app.enableCors();
  const port = Number(process.env.SERVER_PORT ?? process.env.PORT) || 0;
  await app.listen(port);
  console.log(`Server running: ${await app.getUrl()}`);
}

bootstrap().catch((error) => {
  console.error("Nest bootstrap failed:", error);
  process.exitCode = 1;
});
